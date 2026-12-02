const Offer = require('../models/Offer');
const Product = require('../models/Product');
const OFFER_TYPES = require('../constants/offerTypes');
const paginate = require('../utils/paginate');

// A date-only end date ("2026-12-01") parses as 00:00 of that day, which made offers expire the moment
// their last day began (a one-day offer never showed). Treat date-only values as end of that day.
const endOfDay = (value) => {
  const d = new Date(value);
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) d.setUTCHours(23, 59, 59, 999);
  return d;
};

// Who made the offer, and each product's category and seller (shown in the offers screens)
const OFFER_DETAILS = [
  {
    path: 'products',
    select: 'name price images category seller sellerType',
    populate: [
      { path: 'category', select: 'name' },
      { path: 'seller', select: 'fullName shopName email phone' }
    ]
  },
  { path: 'createdBy', select: 'fullName shopName email phone' }
];

exports.createOffer = async (req, res, next) => {
  try {
    const { type, title, description, products, startDate, endDate, discountType, discountValue, minQuantity, couponCode, usageLimit, comboPrice } = req.body;
    const userId = req.user._id || req.user.id;
    const userRole = req.user.role;

    // Basic validation
    if (!OFFER_TYPES.includes(type)) {
      return res.status(400).json({ error: 'Invalid offer type' });
    }

    if (!Array.isArray(products) || products.length === 0) {
      return res.status(400).json({ error: 'At least one product must be selected' });
    }

    // Type-specific validation
    if (type === 'Combo Offers' && products.length < 2) {
      return res.status(400).json({ error: 'Combo Offers require at least 2 products' });
    }

    if (type === 'Coupon') {
      if (!couponCode) return res.status(400).json({ error: 'Coupon code is required' });
      if (discountType === 'fixedPrice') return res.status(400).json({ error: 'Coupon cannot use fixedPrice discount type' });
      const existingCoupon = await Offer.findOne({ couponCode });
      if (existingCoupon) return res.status(400).json({ error: 'Coupon code already exists' });
    }

    if (type === 'Clearance Sale' && discountType !== 'fixedPrice') {
      return res.status(400).json({ error: 'Clearance Sale must use fixedPrice discount type' });
    }

    if (type === 'Bulk Purchase Discount') {
      if (!minQuantity || minQuantity <= 0) {
        return res.status(400).json({ error: 'Bulk Purchase Discount requires minQuantity > 0' });
      }
      if (discountType === 'fixedPrice') {
        return res.status(400).json({ error: 'Bulk Purchase Discount cannot use fixedPrice discount type' });
      }
    }

    // Verify products exist and ownership for sellers
    const foundProducts = await Product.find({ _id: { $in: products } });
    if (foundProducts.length !== products.length) {
      return res.status(400).json({ error: 'One or more products not found' });
    }

    // Seller ownership validation
    if (userRole === 'seller') {
      const unauthorized = foundProducts.some(p => p.seller.toString() !== userId.toString());
      if (unauthorized) {
        return res.status(403).json({ error: 'You can only create offers for your own products' });
      }
    }

    const offerData = {
      type,
      title,
      description,
      products,
      createdBy: userId,
      creatorType: userRole === 'seller' ? 'Seller' : 'Admin',
      approvalStatus: userRole === 'seller' ? 'pending' : 'approved',
      isActive: true,
      startDate: new Date(startDate),
      endDate: endOfDay(endDate)
    };

    // Add pricing fields based on type
    if (type === 'Combo Offers') {
      if (!comboPrice || comboPrice <= 0) {
        return res.status(400).json({ error: 'Combo price is required and must be positive' });
      }
      offerData.discountType = 'flat';
      offerData.discountValue = 0; // Placeholder
      offerData.comboPrice = Number(comboPrice);
    } else {
      if (!discountType || discountValue === undefined || discountValue === null) {
        return res.status(400).json({ error: 'Discount type and value are required' });
      }
      offerData.discountType = discountType;
      offerData.discountValue = Number(discountValue);
      if (type === 'Bulk Purchase Discount') {
        offerData.minQuantity = Number(minQuantity);
      }
      if (type === 'Coupon') {
        offerData.couponCode = couponCode.toUpperCase();
        offerData.usageLimit = usageLimit ? Number(usageLimit) : null;
      }
    }

    const offer = await Offer.create(offerData);
    await offer.populate('products', 'name price images');

    if (offerData.approvalStatus === 'pending') {
      try {
        require('../socket').notifyAdminRequest({
          kind: 'offer',
          title: 'New Offer Awaiting Approval',
          message: `${req.user.shopName || req.user.fullName || 'A seller'} submitted the offer "${title}" (${type}) for approval.`,
          actionUrl: '/admin/offers',
          metadata: { offerId: String(offer._id) }
        });
      } catch (_) { /* never break the request */ }
    }

    res.status(201).json({
      success: true,
      data: offer
    });
  } catch (err) {
    next(err);
  }
};

exports.getOffers = async (req, res, next) => {
  try {
    const userId = req.user._id || req.user.id;
    const userRole = req.user.role;

    const filter = {};

    // Role-based scoping
    if (userRole === 'seller') {
      filter.createdBy = userId;
      filter.creatorType = 'Seller';
    }

    // Type filter
    if (req.query.type && req.query.type !== 'any') {
      filter.type = req.query.type;
    }

    // Status filter
    if (req.query.approvalStatus) {
      filter.approvalStatus = req.query.approvalStatus;
    }

    // Active filter
    if (req.query.isActive !== undefined) {
      filter.isActive = req.query.isActive === 'true';
    }

    const result = await paginate(Offer, filter, req, OFFER_DETAILS);

    res.json({
      success: true,
      data: result.data,
      pagination: result.pagination
    });
  } catch (err) {
    next(err);
  }
};

exports.getOffer = async (req, res, next) => {
  try {
    const userId = req.user._id || req.user.id;
    const userRole = req.user.role;

    const offer = await Offer.findById(req.params.id);

    if (!offer) {
      return res.status(404).json({ error: 'Offer not found' });
    }

    // Seller can only view their own offers
    if (userRole === 'seller' && offer.createdBy.toString() !== userId.toString()) {
      return res.status(403).json({ error: 'Not authorized to view this offer' });
    }

    await offer.populate(OFFER_DETAILS);

    res.json({
      success: true,
      data: offer
    });
  } catch (err) {
    next(err);
  }
};

exports.updateOffer = async (req, res, next) => {
  try {
    const userId = req.user._id || req.user.id;
    const userRole = req.user.role;
    const { type, title, description, products, startDate, endDate, discountType, discountValue, minQuantity, couponCode, usageLimit, comboPrice, isActive } = req.body;

    const offer = await Offer.findById(req.params.id);

    if (!offer) {
      return res.status(404).json({ error: 'Offer not found' });
    }

    // Ownership check
    if (userRole === 'seller' && offer.createdBy.toString() !== userId.toString()) {
      return res.status(403).json({ error: 'Not authorized to update this offer' });
    }

    // What a shopper would see — used to decide whether this save really changes the offer
    const snapshot = () => JSON.stringify({
      title: offer.title,
      description: offer.description || '',
      start: offer.startDate ? new Date(offer.startDate).toISOString().slice(0, 10) : '',
      end: offer.endDate ? new Date(offer.endDate).toISOString().slice(0, 10) : '',
      products: (offer.products || []).map(String).sort(),
      discountType: offer.discountType,
      discountValue: offer.discountValue,
      comboPrice: offer.comboPrice,
      minQuantity: offer.minQuantity,
      usageLimit: offer.usageLimit ?? null
    });
    const before = snapshot();

    // If products array changes, re-validate ownership for sellers
    if (products && Array.isArray(products) && products.length > 0) {
      const foundProducts = await Product.find({ _id: { $in: products } });
      if (foundProducts.length !== products.length) {
        return res.status(400).json({ error: 'One or more products not found' });
      }
      if (userRole === 'seller') {
        const unauthorized = foundProducts.some(p => p.seller.toString() !== userId.toString());
        if (unauthorized) {
          return res.status(403).json({ error: 'You can only add your own products to offers' });
        }
      }
      offer.products = products;
    }

    // Update fields
    if (title !== undefined) offer.title = title;
    if (description !== undefined) offer.description = description;
    if (startDate !== undefined) offer.startDate = new Date(startDate);
    if (endDate !== undefined) offer.endDate = endOfDay(endDate);
    if (isActive !== undefined) offer.isActive = isActive;

    // Update pricing fields based on type
    if (offer.type === 'Combo Offers') {
      if (comboPrice !== undefined && comboPrice > 0) {
        offer.comboPrice = Number(comboPrice);
      }
    } else {
      if (discountType !== undefined) offer.discountType = discountType;
      if (discountValue !== undefined) offer.discountValue = Number(discountValue);
      if (offer.type === 'Bulk Purchase Discount' && minQuantity !== undefined) {
        offer.minQuantity = Number(minQuantity);
      }
      if (offer.type === 'Coupon' && usageLimit !== undefined) {
        offer.usageLimit = usageLimit ? Number(usageLimit) : null;
      }
    }

    // A seller's real change (title, dates, products, discount...) needs approval again.
    // Saving without changing anything, or just toggling active, keeps the current status.
    if (userRole === 'seller' && snapshot() !== before) {
      offer.approvalStatus = 'pending';
      offer.rejectionReason = undefined;
    }

    await offer.save();
    await offer.populate('products', 'name price images');
    try { const cs = require('../services/cacheService'); cs.delPattern('products:list:*'); cs.delPattern('products:single:*'); } catch (_) { /* optional */ }

    // A seller edit sends the offer back for approval -> tell admin
    if (userRole === 'seller' && offer.approvalStatus === 'pending') {
      try {
        require('../socket').notifyAdminRequest({
          kind: 'offer',
          title: 'Offer Updated — Needs Re-approval',
          message: `${req.user.shopName || req.user.fullName || 'A seller'} updated the offer "${offer.title}" and it needs approval again.`,
          actionUrl: '/admin/offers',
          metadata: { offerId: String(offer._id) }
        });
      } catch (_) { /* never break the update */ }
    }

    res.json({
      success: true,
      data: offer
    });
  } catch (err) {
    next(err);
  }
};

exports.updateApprovalStatus = async (req, res, next) => {
  try {
    const { approvalStatus, rejectionReason } = req.body;

    if (!['pending', 'approved', 'rejected'].includes(approvalStatus)) {
      return res.status(400).json({ error: 'Invalid approval status' });
    }

    const offer = await Offer.findByIdAndUpdate(
      req.params.id,
      {
        approvalStatus,
        rejectionReason: approvalStatus === 'rejected' ? rejectionReason : undefined
      },
      { new: true }
    ).populate('products', 'name price images');

    if (!offer) {
      return res.status(404).json({ error: 'Offer not found' });
    }

    // Tell the seller the decision (with a link to their offers page)
    if (offer.creatorType === 'Seller' && ['approved', 'rejected'].includes(approvalStatus)) {
      try {
        require('../socket').notifySellerOfferReview(offer.createdBy, {
          offerId: String(offer._id),
          status: approvalStatus,
          message: approvalStatus === 'approved'
            ? `Your offer "${offer.title}" was approved and is now live for shoppers.`
            : `Your offer "${offer.title}" was rejected.${rejectionReason ? ` Reason: ${rejectionReason}` : ''}`
        });
      } catch (_) { /* never break the approval */ }
    }

    try { const cs = require('../services/cacheService'); cs.delPattern('products:list:*'); cs.delPattern('products:single:*'); } catch (_) { /* optional */ }

    res.json({
      success: true,
      data: offer
    });
  } catch (err) {
    next(err);
  }
};

exports.deleteOffer = async (req, res, next) => {
  try {
    const userId = req.user._id || req.user.id;
    const userRole = req.user.role;

    const offer = await Offer.findById(req.params.id);

    if (!offer) {
      return res.status(404).json({ error: 'Offer not found' });
    }

    // Ownership check
    if (userRole === 'seller' && offer.createdBy.toString() !== userId.toString()) {
      return res.status(403).json({ error: 'Not authorized to delete this offer' });
    }

    await Offer.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Offer deleted successfully'
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Live offers for the storefront banner (public): approved, active and inside their date range.
//          Covers offers created by sellers AND admin; pending/rejected/expired offers never appear.
// @route   GET /api/offers/public
exports.getPublicOffers = async (req, res, next) => {
  try {
    const now = new Date();
    const offers = await Offer.find({
      isActive: true,
      approvalStatus: 'approved',
      startDate: { $lte: now },
      endDate: { $gte: now }
    })
      .sort({ createdAt: -1 })
      .limit(12)
      .populate({ path: 'products', select: 'images isActive approvalStatus', options: { limit: 6 } })
      .lean();

    const data = offers
      .map((o) => {
        const live = (o.products || []).filter((p) => p && p.isActive !== false && (!p.approvalStatus || String(p.approvalStatus).toLowerCase() === 'approved'));
        if (!live.length) return null; // nothing for a shopper to open
        return {
          _id: o._id,
          type: o.type,
          title: o.title,
          description: o.description || '',
          discountType: o.discountType,
          discountValue: o.discountValue,
          comboPrice: o.comboPrice,
          minQuantity: o.minQuantity,
          couponCode: o.type === 'Coupon' ? o.couponCode : undefined,
          endDate: o.endDate,
          creatorType: o.creatorType,
          image: live.map((p) => (p.images || [])[0]).find(Boolean) || ''
        };
      })
      .filter(Boolean);

    res.status(200).json({ success: true, count: data.length, data });
  } catch (err) {
    next(err);
  }
};
