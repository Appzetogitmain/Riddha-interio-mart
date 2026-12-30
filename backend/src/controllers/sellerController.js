const Seller = require('../models/Seller');
const sendTokenResponse = require('../utils/sendTokenResponse');
const checkEmailExists = require('../utils/checkEmailExists');
const { notifyAdminNewSeller } = require('../socket');
const sellerNotificationService = require('../services/sellerNotificationService');

// @desc    Register Seller
// @route   POST /api/auth/seller/register
// @access  Public
exports.registerSeller = async (req, res, next) => {
  try {
    const { fullName, email, phone, shopName, shopAddress, password, gstNumber, panNumber, hsnNumber, referralCode, termsSignature, termsVersion, sopSignature, sopVersion } = req.body;

    // Sent as JSON strings (multipart form fields are always strings).
    let sellingCategories = [];
    if (req.body.sellingCategories) {
      try {
        const parsed = JSON.parse(req.body.sellingCategories);
        if (Array.isArray(parsed)) sellingCategories = parsed;
      } catch (e) {
        console.error('Failed to parse sellingCategories on seller registration:', e.message);
      }
    }

    let onboarding = undefined;
    if (req.body.onboarding) {
      try {
        onboarding = JSON.parse(req.body.onboarding);
      } catch (e) {
        console.error('Failed to parse onboarding details on seller registration:', e.message);
      }
    }

    let bankDetails = undefined;
    if (req.body.bankDetails) {
      try {
        bankDetails = JSON.parse(req.body.bankDetails);
      } catch (e) {
        console.error('Failed to parse bankDetails on seller registration:', e.message);
      }
    }

    // Handle uploaded documents
    const gstDoc = req.files && req.files.gstDoc ? req.files.gstDoc[0].path : undefined;
    const panDoc = req.files && req.files.panDoc ? req.files.panDoc[0].path : undefined;
    const shopDoc = req.files && req.files.shopDoc ? req.files.shopDoc[0].path : undefined;

    const sellerExists = await Seller.findOne({ email });
    if (sellerExists) {
      return res.status(400).json({ success: false, error: 'Seller already exists' });
    }

    let referredBy = null;
    if (referralCode && String(referralCode).trim()) {
      const User = require('../models/User');
      const referrer = await User.findOne({ referralCode: String(referralCode).trim() });
      if (!referrer) {
        return res.status(400).json({ success: false, error: 'Invalid referral code' });
      }
      referredBy = referrer._id;
    }

    const seller = await Seller.create({
      fullName,
      email,
      phone,
      shopName,
      shopAddress,
      password,
      gstNumber,
      panNumber,
      hsnNumber,
      gstDoc,
      panDoc,
      shopDoc,
      sellingCategories,
      bankDetails,
      onboarding,
      status: 'pending',
      termsSignature: termsSignature || '',
      termsAgreedAt: termsSignature ? new Date() : undefined,
      termsVersion: termsVersion || '',
      sopSignature: sopSignature || '',
      sopAgreedAt: sopSignature ? new Date() : undefined,
      sopVersion: sopVersion || ''
    });

    const otp = seller.getVerificationOtp();
    await seller.save({ validateBeforeSave: false });

    // Notify Admin about new seller registration
    try {
      notifyAdminNewSeller({
        id: seller._id,
        fullName: seller.fullName,
        email: seller.email,
        phone: seller.phone,
        shopName: seller.shopName
      });
    } catch (e) {
      console.error('Failed to send admin notification for new seller registration:', e);
    }

    // 1. Send OTP Verification Email ONLY (Agreement PDF & Welcome will be sent after OTP verification)
    try {
      const emailService = require('../services/emailService');
      await emailService.queueEmail(seller.email, 'Riddha Mart - Verify Your Registration', 'otp', { otp });
    } catch (e) {
      console.error('Failed to queue seller verification email:', e);
    }

    res.status(201).json({
      success: true,
      message: 'Registration successful! Please verify using the OTP sent to your email.'
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Verify Seller OTP
// @route   POST /api/auth/seller/verify-otp
// @access  Public
exports.verifySellerOtp = async (req, res, next) => {
  try {
    const { phone, email, otp } = req.body;
    
    if ((!phone && !email) || !otp) {
      return res.status(400).json({ success: false, error: 'Please provide email/phone and verification OTP' });
    }

    const query = email ? { email: email.trim().toLowerCase() } : { phone };
    const seller = await Seller.findOne(query);
    if (!seller) {
      return res.status(404).json({ success: false, error: 'Seller account not found' });
    }

    const crypto = require('crypto');
    const hashedOtp = crypto.createHash('sha256').update(otp).digest('hex');

    // STATIC OTP BYPASS: allow 123456 for testing
    const isStaticBypass = otp === '123456';

    if (!isStaticBypass && (seller.phoneVerificationOtp !== hashedOtp || !seller.phoneVerificationOtpExpire || seller.phoneVerificationOtpExpire < Date.now())) {
      return res.status(400).json({ success: false, error: 'Invalid or expired OTP' });
    }

    seller.isVerified = true;
    seller.phoneVerificationOtp = undefined;
    seller.phoneVerificationOtpExpire = undefined;
    await seller.save();

    // 1. Send Full Onboarding & SOP Agreement PDF (with embedded canvas signature) AFTER OTP verification
    const emailService = require('../services/emailService');
    emailService.sendSellerFullAgreementEmail(seller).catch(err => {
      console.error('Error sending seller onboarding agreement PDF after OTP verification:', err);
    });

    // 2. Trigger Official Seller Welcome Notification Flow AFTER OTP verification
    // (Email with Userwellcome.png + WhatsApp Cloud API)
    sellerNotificationService.triggerSellerWelcomeNotifications(seller).catch(err => {
      console.error('[SellerController] Welcome notification trigger error on OTP verification:', err.message);
    });

    res.status(200).json({
      success: true,
      message: 'Account verified successfully! Your application is pending admin approval.'
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Resend Seller Verification OTP
// @route   POST /api/auth/seller/resend-otp
// @access  Public
exports.resendSellerOtp = async (req, res, next) => {
  try {
    const { email, phone } = req.body;
    if (!email && !phone) {
      return res.status(400).json({ success: false, error: 'Please provide email or phone number' });
    }

    const query = email ? { email: email.trim().toLowerCase() } : { phone };
    const seller = await Seller.findOne(query);
    if (!seller) {
      return res.status(200).json({ success: true, message: 'If registered, a new verification code has been dispatched.' });
    }

    if (seller.isVerified) {
      return res.status(400).json({ success: false, error: 'Seller account is already verified. Please proceed to login.' });
    }

    // Cooldown check (60 seconds)
    if (seller.otpLastSentAt && (Date.now() - new Date(seller.otpLastSentAt).getTime()) < 60000) {
      const secondsLeft = Math.ceil((60000 - (Date.now() - new Date(seller.otpLastSentAt).getTime())) / 1000);
      return res.status(429).json({
        success: false,
        error: `Please wait ${secondsLeft} second(s) before requesting another OTP.`
      });
    }

    const otp = seller.getVerificationOtp();
    seller.otpLastSentAt = Date.now();
    await seller.save({ validateBeforeSave: false });

    console.log(`\n==========================================`);
    console.log(`🔑 [DEV OTP] Resend Seller OTP for ${seller.email}: ${otp}`);
    console.log(`==========================================\n`);

    try {
      const emailService = require('../services/emailService');
      await emailService.queueEmail(seller.email, 'Riddha Mart - Verify Your Registration', 'otp', { otp });
      res.status(200).json({ success: true, message: 'Verification OTP sent to your registered email.' });
    } catch (err) {
      console.error('Failed to enqueue seller resend OTP email:', err.message);
      res.status(200).json({ success: true, message: 'OTP requested. Please check your inbox shortly.' });
    }
  } catch (err) {
    next(err);
  }
};

// @desc    Login Seller
// @route   POST /api/auth/seller/login
// @access  Public
exports.loginSeller = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ success: false, error: 'Please provide email and password' });

    const cleanEmail = String(email).trim().toLowerCase();
    const seller = await Seller.findOne({
      $or: [
        { email: cleanEmail },
        { email: new RegExp(`^${cleanEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
      ]
    }).select('+password');

    if (!seller || !(await seller.matchPassword(password))) {
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }

    // Check Verification Status
    if (!seller.isVerified) {
      return res.status(403).json({ 
        success: false, 
        error: 'Please verify your phone/email OTP before logging in.',
        isUnverified: true,
        phone: seller.phone,
        email: seller.email
      });
    }

    // Check Seller Status
    if (seller.status === 'pending') {
      return res.status(403).json({ 
        success: false, 
        error: 'Your seller account is pending admin approval. Please check back later.' 
      });
    }
    if (seller.status === 'rejected') {
      return res.status(403).json({ 
        success: false, 
        error: 'Your seller registration was rejected. Please contact support if you believe this is an error.' 
      });
    }
    if (seller.status === 'suspended') {
      return res.status(403).json({ 
        success: false, 
        error: 'Your seller account has been suspended for policy violations. Access denied.' 
      });
    }

    sendTokenResponse(seller, 200, res);
  } catch (err) {
    next(err);
  }
};

// @desc    Get current logged in Seller
exports.getSellerMe = async (req, res, next) => {
  try {
    const seller = await Seller.findById(req.user.id);
    res.status(200).json({ success: true, data: seller });
  } catch (err) {
    next(err);
  }
};

// @desc    Update Seller Profile
exports.updateSellerProfile = async (req, res, next) => {
  try {
    const {
      fullName,
      email,
      phone,
      shopName,
      shopAddress,
      location,
      avatar,
      gstNumber,
      panNumber,
      hsnNumber,
      gstDoc,
      panDoc,
      shopDoc,
      bankDetails,
      signatureImage,
      sellingCategories
    } = req.body;

    const seller = await Seller.findById(req.user.id);
    if (!seller) return res.status(404).json({ success: false, error: 'Seller not found' });

    // Check if email is being changed and if new email is already taken
    if (email && email !== seller.email) {
      const emailExists = await checkEmailExists(email);
      if (emailExists) {
        return res.status(400).json({ success: false, error: 'Email already in use by another account' });
      }
    }

    const existingLoc = seller.location || {};
    const nextAddressLine = location?.address !== undefined ? location.address : (shopAddress !== undefined ? shopAddress : existingLoc.address || '');
    const nextCity = location?.city !== undefined ? location.city : (existingLoc.city || '');
    const nextState = location?.state !== undefined ? location.state : (existingLoc.state || '');
    const nextZip = location?.zipCode !== undefined ? location.zipCode : (existingLoc.zipCode || '');
    const combinedShopAddress = shopAddress !== undefined
      ? shopAddress
      : [nextAddressLine, nextCity, nextState, nextZip].filter(Boolean).join(', ') || seller.shopAddress;

    const fieldsToUpdate = {
      fullName: fullName || seller.fullName,
      email: email || seller.email,
      phone: phone || seller.phone,
      shopName: shopName || seller.shopName,
      shopAddress: combinedShopAddress,
      avatar: avatar || seller.avatar,
      gstNumber: gstNumber !== undefined ? gstNumber : seller.gstNumber,
      panNumber: panNumber !== undefined ? panNumber : seller.panNumber,
      hsnNumber: hsnNumber !== undefined ? hsnNumber : seller.hsnNumber,
      gstDoc: gstDoc !== undefined ? gstDoc : seller.gstDoc,
      panDoc: panDoc !== undefined ? panDoc : seller.panDoc,
      shopDoc: shopDoc !== undefined ? shopDoc : seller.shopDoc,
      signatureImage: signatureImage !== undefined ? signatureImage : seller.signatureImage
    };

    // Update structured location & coordinates (prefer explicit coordinates, else geocode address)
    if (location !== undefined || shopAddress !== undefined) {
      const lat = Number(location?.latitude);
      const lng = Number(location?.longitude);
      let resolvedCoords = existingLoc.coordinates?.coordinates || [88.3639, 22.5726];

      if (Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) {
        resolvedCoords = [lng, lat];
      } else {
        const textToGeocode = [nextAddressLine, nextCity, nextState, nextZip].filter(Boolean).join(', ') || combinedShopAddress;
        if (textToGeocode) {
          const { geocodeAddress } = require('../utils/geocoder');
          const geo = await geocodeAddress(textToGeocode);
          if (geo && Number.isFinite(geo.latitude) && Number.isFinite(geo.longitude)) {
            resolvedCoords = [geo.longitude, geo.latitude];
          }
        }
      }

      fieldsToUpdate.location = {
        address: nextAddressLine,
        city: nextCity,
        state: nextState,
        zipCode: nextZip,
        country: location?.country || existingLoc.country || 'India',
        coordinates: {
          type: 'Point',
          coordinates: resolvedCoords
        }
      };
    }

    if (Array.isArray(sellingCategories)) {
      fieldsToUpdate.sellingCategories = sellingCategories;
    }

    // Merge bankDetails fields individually to allow partial updates
    if (bankDetails) {
      fieldsToUpdate.bankDetails = {
        accountHolderName: bankDetails.accountHolderName !== undefined ? bankDetails.accountHolderName : (seller.bankDetails && seller.bankDetails.accountHolderName) || '',
        accountNumber: bankDetails.accountNumber !== undefined ? bankDetails.accountNumber : (seller.bankDetails && seller.bankDetails.accountNumber) || '',
        ifscCode: bankDetails.ifscCode !== undefined ? bankDetails.ifscCode : (seller.bankDetails && seller.bankDetails.ifscCode) || '',
        bankName: bankDetails.bankName !== undefined ? bankDetails.bankName : (seller.bankDetails && seller.bankDetails.bankName) || ''
      };
    }

    const updatedSeller = await Seller.findByIdAndUpdate(req.user.id, fieldsToUpdate, {
      new: true,
      runValidators: true
    });

    res.status(200).json({ success: true, data: updatedSeller });
  } catch (err) {
    next(err);
  }
};


// @desc    Get seller's stock management report (with order count, units sold & sales revenue)
// @route   GET /api/auth/seller/stock-status
// @access  Private/Seller
exports.getSellerStockStatus = async (req, res, next) => {
  try {
    const Product = require('../models/Product');
    const Order = require('../models/Order');

    const [products, orders] = await Promise.all([
      Product.find({ seller: req.user.id })
        .populate('brand', 'name')
        .sort({ createdAt: -1 })
        .lean(),
      Order.find({ seller: req.user.id, status: { $ne: 'Cancelled' } })
        .select('orderItems')
        .lean()
    ]);

    const productStats = new Map();
    orders.forEach((o) => {
      const seenInOrder = new Set();
      (o.orderItems || []).forEach((item) => {
        const pid = String(item.product || item.productId || '');
        if (!pid) return;
        const curr = productStats.get(pid) || { orderCount: 0, unitsSold: 0, salesRevenue: 0 };
        if (!seenInOrder.has(pid)) {
          curr.orderCount += 1;
          seenInOrder.add(pid);
        }
        const qty = Number(item.quantity || 1);
        curr.unitsSold += qty;
        curr.salesRevenue += Number(item.price || 0) * qty;
        productStats.set(pid, curr);
      });
    });

    const enriched = products.map((p) => {
      const st = productStats.get(String(p._id)) || { orderCount: 0, unitsSold: 0, salesRevenue: 0 };
      return {
        ...p,
        orderCount: st.orderCount,
        unitsSold: st.unitsSold,
        salesRevenue: Math.round(st.salesRevenue * 100) / 100
      };
    });

    res.status(200).json({
      success: true,
      count: enriched.length,
      data: enriched
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get logged-in seller's own account & Profit/Loss summary
// @route   GET /api/auth/seller/account-summary
// @access  Private/Seller
exports.getMyAccountSummary = async (req, res, next) => {
  try {
    const sellerId = req.user.id;
    const { period = 'all', month, year, fromDate, toDate } = req.query;

    const Order = require('../models/Order');
    const Return = require('../models/Return');
    const SellerPayout = require('../models/SellerPayout');
    const SellerWallet = require('../models/SellerWallet');

    const now = new Date();
    const targetYear = parseInt(year, 10) || now.getFullYear();
    const targetMonth = parseInt(month, 10) || (now.getMonth() + 1);
    let dateRange = null;

    if (period === 'monthly') {
      dateRange = {
        $gte: new Date(targetYear, targetMonth - 1, 1, 0, 0, 0, 0),
        $lte: new Date(targetYear, targetMonth, 0, 23, 59, 59, 999)
      };
    } else if (period === 'yearly') {
      dateRange = {
        $gte: new Date(targetYear, 0, 1, 0, 0, 0, 0),
        $lte: new Date(targetYear, 11, 31, 23, 59, 59, 999)
      };
    } else if (period === 'custom' && (fromDate || toDate)) {
      const range = {};
      if (fromDate) range.$gte = new Date(`${fromDate}T00:00:00.000Z`);
      if (toDate) range.$lte = new Date(`${toDate}T23:59:59.999Z`);
      if (Object.keys(range).length > 0) dateRange = range;
    }

    const createdFilter = dateRange ? { createdAt: dateRange } : {};

    const [wallet, orders, returns, payouts] = await Promise.all([
      SellerWallet.findOne({ seller: sellerId }).lean(),
      Order.find({ seller: sellerId, ...createdFilter }).populate('user', 'fullName').sort('-createdAt').lean(),
      Return.find({ seller: sellerId, ...createdFilter }).populate('order', 'orderNumber').populate('product', 'name').sort('-createdAt').lean(),
      SellerPayout.find({ seller: sellerId, ...createdFilter }).sort('-createdAt').lean()
    ]);

    const nonCancelled = orders.filter((o) => o.status !== 'Cancelled');
    let grossSales = 0;
    let adminCommission = 0;
    let netEarnings = 0;

    nonCancelled.forEach((o) => {
      const total = Number(o.totalPrice || 0);
      const base = Number(o.itemsPrice || o.totalPrice || 0);
      const comm = o.adminCommission != null ? Number(o.adminCommission) : Math.round(base * 0.1 * 100) / 100;
      const net = o.sellerNetEarnings != null ? Number(o.sellerNetEarnings) : Math.max(0, base - comm);
      grossSales += total;
      adminCommission += comm;
      netEarnings += net;
    });

    const totalRefunds = returns.reduce((s, r) => s + Number(r.refundAmount || 0), 0);
    const netProfit = Math.round((netEarnings - totalRefunds) * 100) / 100;
    const paidByAdmin = payouts.filter((p) => p.status === 'completed').reduce((s, p) => s + Number(p.amount || 0), 0);
    const pendingPayout = payouts.filter((p) => ['requested', 'processing'].includes(p.status)).reduce((s, p) => s + Number(p.amount || 0), 0);

    const transactions = (wallet?.transactions || [])
      .filter((t) => {
        if (!dateRange) return true;
        const d = new Date(t.createdAt);
        if (dateRange.$gte && d < dateRange.$gte) return false;
        if (dateRange.$lte && d > dateRange.$lte) return false;
        return true;
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const chartData = monthNames.map((label) => ({ label, sales: 0, profit: 0, refunds: 0 }));
    nonCancelled.forEach((o) => {
      const d = new Date(o.createdAt);
      if (period === 'all' || d.getFullYear() === targetYear) {
        const idx = d.getMonth();
        const base = Number(o.itemsPrice || o.totalPrice || 0);
        const comm = o.adminCommission != null ? Number(o.adminCommission) : base * 0.1;
        chartData[idx].sales += Number(o.totalPrice || 0);
        chartData[idx].profit += Math.max(0, base - comm);
      }
    });
    returns.forEach((r) => {
      const d = new Date(r.createdAt);
      if (period === 'all' || d.getFullYear() === targetYear) {
        const idx = d.getMonth();
        chartData[idx].refunds += Number(r.refundAmount || 0);
        chartData[idx].profit -= Number(r.refundAmount || 0);
      }
    });

    res.status(200).json({
      success: true,
      data: {
        wallet: {
          withdrawableBalance: Number(wallet?.withdrawableBalance || 0),
          pendingBalance: Number(wallet?.pendingBalance || 0),
          totalEarnings: Number(wallet?.totalEarnings || 0),
          transactions
        },
        summary: {
          totalOrders: orders.length,
          deliveredOrders: orders.filter((o) => o.status === 'Delivered').length,
          cancelledOrders: orders.filter((o) => o.status === 'Cancelled').length,
          returnOrders: returns.length,
          grossSales: Math.round(grossSales * 100) / 100,
          adminCommission: Math.round(adminCommission * 100) / 100,
          totalRefunds: Math.round(totalRefunds * 100) / 100,
          netProfit,
          isLoss: netProfit < 0,
          paidByAdmin: Math.round(paidByAdmin * 100) / 100,
          pendingPayout: Math.round(pendingPayout * 100) / 100
        },
        orders,
        returns,
        payouts,
        chartData
      }
    });
  } catch (err) {
    next(err);
  }
};
// @desc    Get seller's customers (Unique users who placed orders)
// @route   GET /api/auth/seller/customers
// @access  Private/Seller
exports.getSellerCustomers = async (req, res, next) => {
  try {
    const mongoose = require('mongoose');
    const Order = require('../models/Order');

    const sellerId = new mongoose.Types.ObjectId(req.user.id);
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 50; // Prevent memory overload with safe pagination limit
    const skip = (page - 1) * limit;

    const pipeline = [
      { $match: { seller: sellerId } },
      {
        $group: {
          _id: '$user',
          totalOrders: { $sum: 1 },
          totalSpent: { $sum: '$totalPrice' },
          lastOrderDate: { $max: '$createdAt' }
        }
      },
      // Exclude null/undefined users (e.g. deleted accounts)
      { $match: { _id: { $ne: null } } },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'userDetails'
        }
      },
      { $unwind: '$userDetails' },
      {
        $project: {
          _id: 1,
          totalOrders: 1,
          totalSpent: 1,
          lastOrderDate: 1,
          fullName: '$userDetails.fullName',
          email: '$userDetails.email',
          phone: '$userDetails.phone',
          avatar: '$userDetails.avatar',
          memberSince: '$userDetails.createdAt'
        }
      },
      { $sort: { totalOrders: -1 } },
      { $skip: skip },
      { $limit: limit }
    ];

    const customers = await Order.aggregate(pipeline);

    res.status(200).json({
      success: true,
      count: customers.length,
      data: customers
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Retry pending or failed seller welcome notifications
// @route   POST /api/auth/seller/welcome-notifications/retry
// @access  Private (Seller/Admin)
exports.retrySellerWelcomeNotifications = async (req, res, next) => {
  try {
    const targetSellerId = req.body.sellerId || req.user?.id;
    if (!targetSellerId) {
      return res.status(400).json({ success: false, error: 'Seller ID is required' });
    }

    const result = await sellerNotificationService.retryPendingNotifications(targetSellerId);
    res.status(200).json({
      success: true,
      data: result
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get seller welcome notification status
// @route   GET /api/auth/seller/welcome-notifications/status/:sellerId?
// @access  Private (Seller/Admin)
exports.getSellerNotificationStatus = async (req, res, next) => {
  try {
    const targetSellerId = req.params.sellerId || req.user?.id;
    if (!targetSellerId) {
      return res.status(400).json({ success: false, error: 'Seller ID is required' });
    }

    const status = await sellerNotificationService.getNotificationStatus(targetSellerId);
    res.status(200).json({
      success: true,
      data: status
    });
  } catch (err) {
    next(err);
  }
};

