const Order = require('../models/Order');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const Admin = require('../models/Admin');
const Seller = require('../models/Seller');
const Coupon = require('../models/Coupon');
const paginate = require('../utils/paginate');
const { geocodeAddress } = require('../utils/geocoder');
const filterService = require('../services/filterService');
const { estimateEtaMinutesFromDistance } = require('../utils/deliveryEta');
const { generateOrderNumber } = require('../utils/documentSequence');

// Set deliveryTimeline.outForDeliveryAt/expectedDeliveryTime on an order the moment it goes
// "Out for Delivery", using the seller/shipping coordinates already geocoded at order creation.
// Deterministic (distanceKm * 6 min/km, then padded via deliveryEta's buffer policy) — same
// math trackingService.js uses when the AI estimator is unavailable — so every order gets a
// real, buffered ETA instantly, no AI call needed here.
const applyOutForDeliveryEta = (order) => {
  // Mongoose leaves an un-set nested path as a truthy {} (lat/lng undefined) rather than
  // undefined, so a plain `order.sellerCoordinates ? ... : null` guard doesn't actually catch
  // missing coordinates — it must check the numeric fields themselves, or calculateDistance
  // silently computes NaN, which then produces an Invalid Date and fails order.save().
  const hasCoords = (c) => c && typeof c.latitude === 'number' && typeof c.longitude === 'number';
  const distanceKm = filterService.calculateDistance(
    hasCoords(order.sellerCoordinates) ? [order.sellerCoordinates.longitude, order.sellerCoordinates.latitude] : null,
    hasCoords(order.shippingCoordinates) ? [order.shippingCoordinates.longitude, order.shippingCoordinates.latitude] : null
  );
  // Larger/bulk orders (more items to load, carry up, and unpack) get extra buffer too.
  const itemCount = Array.isArray(order.orderItems)
    ? order.orderItems.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0)
    : 1;
  const etaMinutes = estimateEtaMinutesFromDistance(distanceKm, itemCount);
  const now = new Date();
  order.deliveryTimeline = order.deliveryTimeline || {};
  order.deliveryTimeline.outForDeliveryAt = now;
  order.deliveryTimeline.expectedDeliveryTime = new Date(now.getTime() + etaMinutes * 60000);
};

// Builds the customer-facing status notification, including the ETA when the order just went
// "Out for Delivery" so the customer knows when to expect it rather than just that it shipped.
const buildOrderStatusMessage = (order) => {
  const shortId = order.orderNumber || order._id.toString().slice(-8).toUpperCase();
  // deliveryStatus defaults to the literal string 'None' rather than being unset, so it can't
  // just be checked for truthiness — that produced "is now None" instead of the real status.
  const label = (order.deliveryStatus && order.deliveryStatus !== 'None') ? order.deliveryStatus : order.status;
  if (label === 'Out for Delivery' && order.deliveryTimeline?.expectedDeliveryTime) {
    const etaLabel = new Date(order.deliveryTimeline.expectedDeliveryTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    return `Your order #${shortId} is out for delivery. Estimated arrival: ${etaLabel}.`;
  }
  return `Your order #${shortId} is now ${label}.`;
};

// Builds the payload sent to sellers/admin when a new order lands — centralized so the
// 3 call sites (COD, verifyPayment, Razorpay webhook) below can't drift from each other.
const buildSellerOrderNotifyPayload = (order, customerName) => ({
  orderId: String(order._id),
  orderNumber: order.orderNumber,
  totalPrice: order.totalPrice,
  itemsCount: order.orderItems.reduce((sum, i) => sum + i.quantity, 0),
  status: order.status,
  sellerResponse: order.sellerResponse || 'Pending',
  createdAt: order.createdAt,
  customerName: customerName || 'Customer',
  shippingAddress: {
    fullName: order.shippingAddress?.fullName,
    mobileNumber: order.shippingAddress?.mobileNumber,
    pincode: order.shippingAddress?.pincode,
    city: order.shippingAddress?.city,
    fullAddress: order.shippingAddress?.fullAddress,
    landmark: order.shippingAddress?.landmark
  },
  orderItems: (order.orderItems || []).map(item => ({
    name: item.name,
    quantity: item.quantity,
    image: item.image,
    price: item.price
  }))
});

const {
  notifySellerNewOrder,
  notifyAdminNewOrder,
  notifyDeliveryAssignment,
  notifySellerDeliveryResponse,
  notifyAdminDeliveryResponse,
  notifySellerOrderResponseEcho,
  notifyAdminOrderResponse,
  notifyUserOrderStatus,
  notifyLowStock
} = require('../socket');
const { processInvoiceAsync } = require('../utils/invoiceService');
const pricingService = require('../services/pricingService');

// @desc    Create new order(s) handling multi-seller cart
// @route   POST /api/orders
// @access  Private
exports.addOrderItems = async (req, res) => {
  const {
    orderItems,
    shippingAddress,
    paymentMethod,
    businessDetails,
    couponCode
  } = req.body;

  if (!orderItems || orderItems.length === 0) {
    return res.status(400).json({ success: false, message: 'No order items' });
  }

  // Pre-validate Coupon early if supplied to save database locking resources
  let coupon = null;
  if (couponCode) {
    coupon = await Coupon.findOne({
      code: couponCode.toUpperCase().trim(),
      isActive: true,
      expiryDate: { $gte: new Date() }
    });
    if (!coupon) {
      return res.status(400).json({ success: false, message: 'Invalid or expired coupon code.' });
    }
    if (coupon.usedCount >= coupon.usageLimit) {
      return res.status(400).json({ success: false, message: 'This coupon has reached its redemption limit.' });
    }
  }

  // 1. COD Eligibility Validation (Fast, read-only pre-checks before transaction)
  if (paymentMethod === 'COD') {
    try {
      const eligibility = await getCodEligibility(orderItems, shippingAddress ? shippingAddress.pincode : null);
      if (!eligibility.eligible) {
        return res.status(400).json({ success: false, message: eligibility.reason });
      }
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  // 1.5 Enforce per-product B2C max order quantity (enterprise/B2B buyers are exempt —
  // they use the RFQ/B2B pricing flow instead, not the per-order retail cap).
  if (req.user.userType !== 'enterpriser') {
    const productIds = orderItems.map(i => i.product);
    const cappedProducts = await Product.find({ _id: { $in: productIds }, maxB2CQty: { $ne: null } })
      .select('name maxB2CQty')
      .lean();
    const capMap = new Map(cappedProducts.map(p => [String(p._id), p]));
    for (const item of orderItems) {
      const capped = capMap.get(String(item.product));
      if (capped && item.quantity > capped.maxB2CQty) {
        return res.status(400).json({
          success: false,
          message: `"${capped.name}" has a maximum order quantity of ${capped.maxB2CQty} for regular purchases. Please submit a Bulk Order Request for larger quantities.`
        });
      }
    }
  }

  const mongoose = require('mongoose');
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    // 2. Reserve Stock atomically inside the Mongoose session
    const inventoryService = require('../services/inventoryService');
    const reservationsList = [];

    try {
      for (const item of orderItems) {
        // Reserve stock hold for 15 minutes inside the session
        const reservation = await inventoryService.reserveStock(
          req.user.id,
          item.product,
          item.quantity,
          15,
          session,
          item.variantId || null
        );
        reservationsList.push(reservation);
      }
    } catch (reserveError) {
      throw new Error(`Checkout failed: ${reserveError.message}`);
    }

    // 3. Secure backend calculation of all items
    const checkoutPricing = await pricingService.calculateCartPricing(orderItems, req.user.userType);

    const Wallet = require('../models/Wallet');
    let userWallet = null;
    if (paymentMethod === 'Wallet') {
      userWallet = await Wallet.findOne({ user: req.user.id }).session(session);
      if (!userWallet || userWallet.balance < checkoutPricing.totalPrice) {
        throw new Error(`Insufficient wallet balance. You have ₹${userWallet?.balance || 0}, but order total is ₹${checkoutPricing.totalPrice}`);
      }
    }

    // 4. Group items by Seller
    const groupedItems = {};
    for (const item of checkoutPricing.enrichedItems) {
      const sId = item.seller.toString();
      const sType = item.sellerType || 'Seller';
      
      if (!groupedItems[sId]) {
        groupedItems[sId] = {
          seller: sId,
          sellerType: sType,
          items: []
        };
      }
      
      groupedItems[sId].items.push(item);
    }

    // If a coupon code was supplied, verify if the seller of the coupon actually has products in this order.
    if (coupon) {
      const couponSellerId = coupon.seller.toString();
      if (!groupedItems[couponSellerId]) {
        throw new Error('This coupon is not applicable to any products in your cart.');
      }
    }

    // 5. Create Orders and Commit Stock Reservations
    const createdOrders = [];
    const lowStockAlerts = [];

    for (const sellerId in groupedItems) {
      const group = groupedItems[sellerId];
      
      // Calculate exact pricing details for this seller order group
      const groupPricing = await pricingService.calculateCartPricing(
        group.items.map(i => ({ product: i.product, variantId: i.variantId, quantity: i.quantity })),
        req.user.userType
      );

      // Perform secure inter-state vs intra-state tax breakdown
      const taxService = require('../services/taxService');
      const taxCalculation = await taxService.calculateTaxes(groupPricing.enrichedItems, shippingAddress);

      let couponDiscount = 0;
      if (coupon && coupon.seller.toString() === sellerId) {
        // Load, validate, and atomically increment the coupon usedCount within the transaction
        const couponInSession = await Coupon.findOneAndUpdate(
          {
            _id: coupon._id,
            usedCount: { $lt: coupon.usageLimit },
            isActive: true,
            expiryDate: { $gte: new Date() }
          },
          { $inc: { usedCount: 1 } },
          { new: true, session }
        );

        if (!couponInSession) {
          throw new Error('This coupon code is invalid, expired, or has reached its redemption limit.');
        }

        const groupSellingTotal = groupPricing.subtotal - groupPricing.discountAmount;
        if (groupSellingTotal < couponInSession.minPurchaseAmount) {
          throw new Error(`Minimum purchase amount of ₹${couponInSession.minPurchaseAmount} is required to use this coupon.`);
        }

        if (couponInSession.discountType === 'percentage') {
          couponDiscount = (groupSellingTotal * couponInSession.discountValue) / 100;
          if (couponInSession.maxDiscountAmount && couponDiscount > couponInSession.maxDiscountAmount) {
            couponDiscount = couponInSession.maxDiscountAmount;
          }
        } else if (couponInSession.discountType === 'flat') {
          couponDiscount = couponInSession.discountValue;
        }

        if (couponDiscount > groupSellingTotal) {
          couponDiscount = groupSellingTotal;
        }

        couponDiscount = Number(couponDiscount.toFixed(2));

        // Adjust prices proportionally across items in this group
        const ratio = groupSellingTotal > 0 ? (groupSellingTotal - couponDiscount) / groupSellingTotal : 0;
        
        // Adjust the tax calculation values as well
        taxCalculation.totalTax = Number((taxCalculation.totalTax * ratio).toFixed(2));
        taxCalculation.cgst = Number((taxCalculation.cgst * ratio).toFixed(2));
        taxCalculation.sgst = Number((taxCalculation.sgst * ratio).toFixed(2));
        taxCalculation.igst = Number((taxCalculation.igst * ratio).toFixed(2));
        taxCalculation.taxableAmount = Number((taxCalculation.taxableAmount * ratio).toFixed(2));

        // Adjust items in this group so saved orderItems have corrected post-discount prices
        group.items.forEach(item => {
          item.price = Number((item.price * ratio).toFixed(2));
        });
      }
      
      const isCod = paymentMethod === 'COD';
      const isWallet = paymentMethod === 'Wallet';
      
      // Resolve Shipping Coordinates (prefer pinned coordinates from address, else geocode text)
      const shippingAddressText = `${shippingAddress.fullAddress}, ${shippingAddress.city}, ${shippingAddress.pincode}`;
      const hasPinnedShippingCoords =
        Number.isFinite(Number(shippingAddress.latitude)) &&
        Number.isFinite(Number(shippingAddress.longitude)) &&
        (Number(shippingAddress.latitude) !== 0 || Number(shippingAddress.longitude) !== 0);
      const shippingCoords = hasPinnedShippingCoords
        ? { latitude: Number(shippingAddress.latitude), longitude: Number(shippingAddress.longitude) }
        : await geocodeAddress(shippingAddressText);
      
      // Resolve Seller Coordinates (prefer seller.location.coordinates, else geocode shopAddress)
      let sellerCoords = null;
      let sellerOriginAddress = process.env.DEFAULT_ORIGIN_ADDRESS || '';
      if (group.sellerType === 'Seller') {
        const sellerObj = await Seller.findById(group.seller).select('shopAddress location').session(session);
        if (sellerObj) {
          sellerOriginAddress = sellerObj.shopAddress || sellerOriginAddress;
          const locCoords = Array.isArray(sellerObj.location?.coordinates?.coordinates)
            ? sellerObj.location.coordinates.coordinates
            : sellerObj.location?.coordinates;
          const isUntouchedKolkataDefault =
            Array.isArray(locCoords) &&
            locCoords.length === 2 &&
            Math.abs(Number(locCoords[0]) - 88.3639) < 0.0001 &&
            Math.abs(Number(locCoords[1]) - 22.5726) < 0.0001 &&
            Boolean(sellerObj.shopAddress || sellerObj.location?.city) &&
            !/kolkata/i.test(`${sellerObj.shopAddress || ''} ${sellerObj.location?.city || ''}`);
          if (!isUntouchedKolkataDefault && Array.isArray(locCoords) && locCoords.length === 2 && (Number(locCoords[0]) !== 0 || Number(locCoords[1]) !== 0)) {
            sellerCoords = { latitude: Number(locCoords[1]), longitude: Number(locCoords[0]) };
          } else if (sellerObj.shopAddress) {
            sellerCoords = await geocodeAddress(sellerObj.shopAddress);
          }
        }
      } else {
        const defLat = Number(process.env.DEFAULT_ORIGIN_LAT);
        const defLng = Number(process.env.DEFAULT_ORIGIN_LNG);
        if (Number.isFinite(defLat) && Number.isFinite(defLng) && (defLat !== 0 || defLng !== 0)) {
          sellerCoords = { latitude: defLat, longitude: defLng };
        }
      }
      
      // Fallback coordinate checks to ensure coordinates are always defined
      const resolvedShippingCoords = shippingCoords || { latitude: 26.9124, longitude: 75.7873 };
      const resolvedSellerCoords = sellerCoords || { latitude: 26.9230, longitude: 75.7950 };
      
      const itemsPriceAfterCoupon = Number((groupPricing.subtotal - groupPricing.discountAmount - couponDiscount).toFixed(2));

      // Porter-like dynamic logistics calculation (non-blocking fallback to groupPricing.shippingPrice if disabled)
      let effectiveShippingPrice = groupPricing.shippingPrice;
      let orderLogisticsData = undefined;
      try {
        const { calculateOrderLogistics } = require('../services/logisticsPricingService');
        const productIds = group.items.map((i) => i.product).filter(Boolean);
        const prodDocs = await Product.find({ _id: { $in: productIds } })
          .select('weight shippingDimensions dimensions specifications')
          .session(session)
          .lean();
        const prodDocMap = new Map(prodDocs.map((p) => [String(p._id), p]));
        const logisticsItems = group.items.map((i) => ({
          product: prodDocMap.get(String(i.product)) || { weight: 1.5 },
          quantity: i.quantity
        }));

        const logisticsResult = await calculateOrderLogistics({
          items: logisticsItems,
          originCoords: resolvedSellerCoords,
          destinationCoords: resolvedShippingCoords,
          originAddress: sellerOriginAddress,
          destinationAddress: shippingAddressText,
          deliveryAddOns: req.body.deliveryAddOns || {},
          orderSubtotal: itemsPriceAfterCoupon
        });

        if (logisticsResult.isDynamicPricingEnabled) {
          effectiveShippingPrice = logisticsResult.requiresManualQuote
            ? 0
            : logisticsResult.breakdown.totalDeliveryCharge;
        }

        orderLogisticsData = {
          vehicleTypeId: logisticsResult.vehicleTypeId,
          selectedVehicle: logisticsResult.selectedVehicle || { name: '', code: '', maxWeightKg: 0, maxVolumeCbm: 0 },
          totalWeightKg: logisticsResult.totalWeightKg,
          totalVolumeCbm: logisticsResult.totalVolumeCbm,
          distanceKm: logisticsResult.distanceKm,
          distanceSource: logisticsResult.distanceSource,
          breakdown: logisticsResult.breakdown,
          deliveryAddOns: logisticsResult.deliveryAddOns,
          requiresManualQuote: logisticsResult.requiresManualQuote,
          manualQuoteStatus: logisticsResult.requiresManualQuote ? 'pending' : 'none'
        };
      } catch (logErr) {
        console.warn('[createOrder] Dynamic logistics calculation skipped:', logErr.message);
      }

      const finalOrderTotal = Number((itemsPriceAfterCoupon + taxCalculation.totalTax + effectiveShippingPrice).toFixed(2));
      const orderNumber = await generateOrderNumber();

      const order = new Order({
        orderNumber,
        orderItems: group.items,
        user: req.user.id,
        seller: group.seller,
        sellerType: group.sellerType,
        shippingAddress,
        paymentMethod,
        itemsPrice: itemsPriceAfterCoupon,
        shippingPrice: effectiveShippingPrice,
        taxAmount: taxCalculation.totalTax,
        cgst: taxCalculation.cgst,
        sgst: taxCalculation.sgst,
        igst: taxCalculation.igst,
        taxType: taxCalculation.items[0] ? taxCalculation.items[0].taxType : 'intra-state',
        discountAmount: groupPricing.discountAmount + couponDiscount,
        pricingBreakdown: {
          subtotal: groupPricing.subtotal,
          taxAmount: taxCalculation.totalTax,
          cgst: taxCalculation.cgst,
          sgst: taxCalculation.sgst,
          igst: taxCalculation.igst,
          shippingPrice: effectiveShippingPrice,
          discountAmount: groupPricing.discountAmount + couponDiscount,
          totalPrice: finalOrderTotal
        },
        totalPrice: finalOrderTotal,
        isPaid: isWallet ? true : false,
        paidAt: isWallet ? new Date() : undefined,
        paymentStatus: isWallet ? 'paid' : 'pending',
        status: (isCod || isWallet) ? 'Processing' : 'Pending',
        businessDetails,
        shippingCoordinates: resolvedShippingCoords,
        sellerCoordinates: resolvedSellerCoords,
        ...(orderLogisticsData ? { logistics: orderLogisticsData } : {})
      });

      // Save order inside database transaction session
      const savedOrder = await order.save({ session });
      createdOrders.push(savedOrder);

      // Commit reservations (Atomic and Concurrency-Safe inside session)
      const InventoryReservation = require('../models/InventoryReservation');
      for (const item of group.items) {
        const matchedRes = reservationsList.find(res => res.product.toString() === item.product.toString() && String(res.variantId || '') === String(item.variantId || ''));
        if (!matchedRes) {
          throw new Error(`Active stock hold reservation not found for ${item.name}`);
        }

        // Link the reservation hold directly to this newly created order!
        await InventoryReservation.updateOne(
          { _id: matchedRes._id },
          { $set: { order: savedOrder._id } },
          { session }
        );

        if (isCod || isWallet) {
          await inventoryService.commitReservation(matchedRes._id, session);

          // Fetch updated product for low stock alerts check
          const updatedProduct = await Product.findById(item.product).session(session);
          if (updatedProduct && inventoryService.getRemainingStock(updatedProduct, matchedRes.variantId) <= 5) {
            lowStockAlerts.push({
              seller: updatedProduct.seller,
              data: {
                productId: updatedProduct._id,
                name: updatedProduct.name,
                sku: updatedProduct.sku,
                remainingStock: inventoryService.getRemainingStock(updatedProduct, matchedRes.variantId)
              }
            });
          }
        }
      }
    }

    // Deduct user wallet balance inside transaction if paid via Wallet
    if (paymentMethod === 'Wallet' && userWallet) {
      const totalDebited = createdOrders.reduce((sum, o) => sum + o.totalPrice, 0);
      userWallet.balance = Math.max(0, Number((userWallet.balance - totalDebited).toFixed(2)));
      for (const ord of createdOrders) {
        userWallet.transactions.push({
          amount: ord.totalPrice,
          type: 'purchase_debit',
          description: `Payment for Order #${ord._id.toString().slice(-8).toUpperCase()}`,
          status: 'active',
          referenceId: ord._id,
          createdAt: new Date()
        });
      }
      await userWallet.save({ session });
    }

    // 6. Clear user cart inside transaction
    await Cart.findOneAndUpdate({ user: req.user.id }, { items: [] }, { session });

    // Commit transaction atomically
    await session.commitTransaction();
    session.endSession();

    // Auto-save shipping address to user's profile address book if not already saved
    try {
      const Address = require('../models/Address');
      const cleanPhone = (shippingAddress.mobileNumber || req.user.phone || '').replace(/\D/g, '').slice(-10);
      const cleanPin = (shippingAddress.pincode || '').replace(/\D/g, '').slice(0, 6);
      if (cleanPhone.length === 10 && cleanPin.length === 6 && shippingAddress.fullAddress && shippingAddress.city) {
        const existing = await Address.findOne({
          user: req.user.id,
          fullAddress: shippingAddress.fullAddress,
          pincode: cleanPin
        });
        if (!existing) {
          const hasDefault = await Address.exists({ user: req.user.id, isDefault: true });
          await Address.create({
            user: req.user.id,
            fullName: shippingAddress.fullName || req.user.fullName || 'Customer',
            mobileNumber: cleanPhone,
            pincode: cleanPin,
            city: shippingAddress.city,
            fullAddress: shippingAddress.fullAddress,
            landmark: shippingAddress.landmark || '',
            addressType: 'Home',
            isDefault: !hasDefault
          });
        }
      }
    } catch (saveAddrErr) {
      console.warn('Could not auto-save order shipping address to profile addresses:', saveAddrErr.message);
    }

    // 7. Post-Commit Actions (Low stock alerts, invoice processing, socket notifications)
    for (const alert of lowStockAlerts) {
      notifyLowStock(alert.seller, alert.data);
    }

    for (const savedOrder of createdOrders) {
      // Create Tax Audit Log for taxation system records
      try {
        const taxService = require('../services/taxService');
        const taxCalculation = {
          totalTax: savedOrder.taxAmount,
          cgst: savedOrder.cgst,
          sgst: savedOrder.sgst,
          igst: savedOrder.igst,
          taxableAmount: Number((savedOrder.itemsPrice ?? (savedOrder.totalPrice - savedOrder.taxAmount - (savedOrder.shippingPrice || 0))).toFixed(2)),
          items: savedOrder.orderItems.map(item => {
            const isIntraState = savedOrder.taxType === 'intra-state';
            const rate = item.gstRate ?? 18;
            const lineTax = (item.price * item.quantity * rate) / 100;
            return {
              product: item.product,
              name: item.name,
              gstRate: item.gstRate || 18,
              taxAmount: Number(lineTax.toFixed(2)),
              cgst: isIntraState ? Number((lineTax / 2).toFixed(2)) : 0,
              sgst: isIntraState ? Number((lineTax / 2).toFixed(2)) : 0,
              igst: isIntraState ? 0 : Number(lineTax.toFixed(2)),
              sellerState: isIntraState ? (savedOrder.shippingAddress.state || 'Delhi') : 'Gujarat',
              shippingState: savedOrder.shippingAddress.state || 'Delhi',
              taxType: savedOrder.taxType
            };
          })
        };
        await taxService.createAuditLog(savedOrder, req.user.id, savedOrder.seller, taxCalculation, 'sale');
      } catch (logErr) {
        console.error('Audit logging error:', logErr.message);
      }

      // Post-commit actions for COD or Wallet orders (Online actions happen in verifyPayment)
      if (paymentMethod === 'COD' || paymentMethod === 'Wallet') {
        // Fire notifications
        try {
          const payload = buildSellerOrderNotifyPayload(savedOrder, req.user?.fullName);

          const group = groupedItems[savedOrder.seller.toString()];
          if (group && group.sellerType === 'Admin') {
            notifyAdminNewOrder(null, payload);
          } else {
            notifySellerNewOrder(savedOrder.seller, payload);
            notifyAdminNewOrder(null, payload); // Also notify admin for seller orders
          }
          if (savedOrder.user) {
            notifyUserOrderStatus(savedOrder.user, {
              orderId: String(savedOrder._id),
              status: savedOrder.status,
              message: `Order #${savedOrder.orderNumber || savedOrder.orderId || String(savedOrder._id).slice(-8).toUpperCase()} placed successfully!`
            });
          }
        } catch (e) {
          console.error('Socket notify failed:', e.message);
        }

        // Credit pending earnings to Seller Wallet
        try {
          const walletService = require('../services/walletService');
          await walletService.recordPendingSale(savedOrder);
        } catch (walletErr) {
          console.error('Failed to log pending earnings:', walletErr.message);
        }

        // Fire and forget invoice generation (Asynchronous)
        processInvoiceAsync(savedOrder._id, req.user.id);

        // Queue Order Confirmation Email
        try {
          const User = require('../models/User');
          const customer = await User.findById(req.user.id);
          if (customer && customer.email) {
            const emailService = require('../services/emailService');
            await emailService.queueEmail(customer.email, `Order Confirmation - #${savedOrder._id.toString().slice(-8).toUpperCase()}`, 'order_confirmation', { order: savedOrder });
          }
        } catch (emailErr) {
          console.error('Failed to queue order confirmation email:', emailErr.message);
        }
      }
    }

    // Process Referral First Order reward for referrer (COD only)
    if (paymentMethod === 'COD') {
      try {
        const referralService = require('../services/referralService');
        await referralService.processFirstOrderReward(req.user.id, createdOrders[0]._id);
      } catch (refOrderRewardErr) {
        console.error('Referral order reward processing failed:', refOrderRewardErr.message);
      }
    }

    let razorpayOrder = null;
    if (paymentMethod !== 'COD' && paymentMethod !== 'Wallet') {
      const { createRazorpayOrder } = require('../utils/paymentGateway');
      const totalAmount = createdOrders.reduce((sum, order) => sum + order.totalPrice, 0);
      try {
        razorpayOrder = await createRazorpayOrder(totalAmount, `receipt_${createdOrders[0]._id}`);
        // Store razorpay_order_id in all orders
        for (const order of createdOrders) {
          order.paymentResult = {
            id: razorpayOrder.id,
            status: 'created'
          };
          await order.save();
        }
      } catch (rpErr) {
        console.error('Razorpay Order Creation Failed:', rpErr.message);
      }
    }

    res.status(201).json({
      success: true,
      data: createdOrders,
      razorpayOrder
    });

  } catch (error) {
    // Abort Mongoose transaction if it was active
    if (session.inTransaction()) {
      await session.abortTransaction();
    }
    session.endSession();
    console.error('Order creation transaction aborted, executing saga rollback:', error.message);

    // Saga Manual Rollback: Revert any mutations if transaction support was missing (local standalone fallback)
    try {
      const inventoryService = require('../services/inventoryService');
      const Coupon = require('../models/Coupon');
      
      for (const res of reservationsList) {
        if (res && res._id) {
          await inventoryService.releaseReservation(res._id).catch(e => 
            console.error(`[SAGA ROLLBACK ERROR] Failed to release reservation ${res._id}:`, e.message)
          );
        }
      }

      for (const savedOrder of createdOrders) {
        if (savedOrder && savedOrder._id) {
          await Order.deleteOne({ _id: savedOrder._id }).catch(e =>
            console.error(`[SAGA ROLLBACK ERROR] Failed to delete order ${savedOrder._id}:`, e.message)
          );
        }
      }

      if (coupon && coupon.seller) {
        await Coupon.updateOne({ _id: coupon._id }, { $inc: { usedCount: -1 } }).catch(e =>
          console.error(`[SAGA ROLLBACK ERROR] Failed to restore coupon ${coupon._id}:`, e.message)
        );
      }
      console.log('[SAGA SUCCESS] Manual rollback completed successfully.');
    } catch (rollbackErr) {
      console.error('[SAGA CRITICAL] Saga manual rollback encountered failures:', rollbackErr.message);
    }

    const isNotFound = error.message.includes('Product not found');
    res.status(isNotFound ? 404 : 400).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get order by ID
// @route   GET /api/orders/:id
// @access  Private
exports.getOrderById = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('user', 'fullName email phone')
      .populate('seller', 'fullName shopName email phone shopAddress isVerified status')
      .populate('orderItems.seller', 'fullName shopName email phone shopAddress isVerified status')
      .populate('deliveryBoy', 'fullName email phone avatar vehicleType vehicleNumber')
      .populate('assignedStaff', 'name phone vehicleNumber');

    if (order) {
      res.status(200).json({
        success: true,
        data: order
      });
    } else {
      res.status(404).json({ success: false, message: 'Order not found' });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get logged in user orders
// @route   GET /api/orders/my-orders
// @access  Private
exports.getMyOrders = async (req, res) => {
  try {
    const query = { user: req.user.id };
    // Supports a single status ("Delivered") or a comma-separated group for tab filters like
    // "Pending" (Pending,Processing,Packed) or "Shipped" (Shipped,Out for Delivery) on /orders.
    if (req.query.status) {
      const statuses = req.query.status.split(',').map((s) => s.trim()).filter(Boolean);
      query.status = statuses.length > 1 ? { $in: statuses } : statuses[0];
    }
    const result = await paginate(Order, query, req, {
      path: 'orderItems.product',
      select: 'category subcategory name',
      populate: { path: 'category', select: 'name' }
    });
    res.status(200).json({
      success: true,
      count: result.data.length,
      totalResults: result.totalResults,
      totalPages: result.totalPages,
      page: result.page,
      limit: result.limit,
      data: result.data
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get all orders (Admin/Seller)
// @route   GET /api/orders
// @access  Private
exports.getOrders = async (req, res) => {
  try {
    const query = {};
    const userRole = req.user.role ? req.user.role.toLowerCase() : '';
    const isAdmin = userRole === 'admin';
    const isSeller = userRole === 'seller';
    const isDelivery = userRole === 'delivery';

    // Apply optional date range filters
    if (req.query.startDate || req.query.endDate) {
      query.createdAt = {};
      if (req.query.startDate) query.createdAt.$gte = new Date(req.query.startDate);
      if (req.query.endDate) {
        const end = new Date(req.query.endDate);
        end.setHours(23, 59, 59, 999);
        query.createdAt.$lte = end;
      }
    }

    // Apply status filters if passed
    if (req.query.deliveryStatus) {
      query.deliveryStatus = req.query.deliveryStatus;
    }
    if (req.query.status) {
      query.status = req.query.status;
    }

    // Scope to a specific customer's orders when requested (e.g. the admin "Fulfillment
    // Purchases Log" panel) — this was previously silently ignored, so every customer's detail
    // view showed the same unfiltered, role-scoped order list instead of just their own orders.
    // Always additive to whatever role-based scoping already applies below, never expands it.
    if (req.query.user) {
      query.user = req.query.user;
    }


    // If user is seller, only show orders belonging to them or containing their products
    if (isSeller) {
      query.$or = [
        { seller: req.user.id },
        { 'orderItems.seller': req.user.id }
      ];
    }

    // Filter out unpaid online orders for Sellers and Admins so they don't fulfill abandoned checkouts
    if (isSeller || isAdmin) {
      query.$and = [
        { 
          $or: [
            { paymentMethod: 'COD' },
            { isPaid: true }
          ]
        }
      ];
    }

    // If user is delivery partner, show orders assigned to them or available in pool
    if (isDelivery) {
      const servicePincodes = req.user.servicePincodes || [];
      const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

      query.$or = [
        {
          deliveryBoy: req.user.id,
          status: { $ne: 'Cancelled' }
        },
        {
          deliveryStatus: { $in: ['None', 'Rejected'] },
          status: { $in: ['Processing', 'Shipped', 'Delivered'] },
          'shippingAddress.pincode': { $in: servicePincodes },
          $or: [
            { paymentMethod: 'COD' },
            { isPaid: true }
          ],
          rejectedBy: {
            $not: {
              $elemMatch: {
                deliveryBoy: req.user.id,
                rejectedAt: { $gte: twentyFourHoursAgo }
              }
            }
          }
        }
      ];
    }

    const populateOptions = [
      { path: 'user', select: 'fullName email' },
      { 
        path: 'seller', 
        select: 'shopName fullName email',
        transform: (doc, id) => {
          if (!doc && id) return { _id: id, shopName: 'Riddha Mart (Admin)', fullName: 'Riddha Mart' };
          if (doc && !doc.shopName) return { ...doc, shopName: 'Riddha Mart (Official)' };
          return doc;
        }
      },
      { path: 'deliveryBoy', select: 'fullName email phone' },
      { path: 'assignedStaff', select: 'name phone vehicleNumber' },
      { path: 'orderItems.product', select: 'category subCategory' }
    ];

    const result = await paginate(Order, query, req, populateOptions);

    res.status(200).json({
      success: true,
      count: result.data.length,
      totalResults: result.totalResults,
      totalPages: result.totalPages,
      page: result.page,
      limit: result.limit,
      data: result.data
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
// @desc    Update order status
// @route   PUT /api/orders/:id/status
// @access  Private/Admin
exports.updateOrderStatus = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);

    if (order) {
      // BOLA/IDOR Authorization Checks
      if (req.user.role === 'seller' && order.seller.toString() !== req.user.id) {
        return res.status(403).json({ success: false, error: 'Not authorized: You do not own this order.' });
      }

      if (req.user.role === 'delivery' && (!order.deliveryBoy || order.deliveryBoy.toString() !== req.user.id)) {
        return res.status(403).json({ success: false, error: 'Not authorized: You are not assigned to this order.' });
      }

      const newStatus = req.body.status;

      // Restrict delivery partner status transitions to Picked and Out for Delivery only
      if (req.user.role === 'delivery') {
        const permittedStates = ['Picked', 'Out for Delivery'];
        if (!permittedStates.includes(newStatus)) {
          return res.status(403).json({ 
            success: false, 
            error: `Security Guard: Delivery partners cannot transition order status to "${newStatus}" directly. Use verify-otp to complete deliveries.` 
          });
        }
      }
      
      // Early exit if status is identical to avoid double-processing
      if (order.status === newStatus) {
        return res.status(200).json({ success: true, data: order });
      }

      // 1. Guard against modifications to already Cancelled orders
      if (order.status === 'Cancelled') {
        return res.status(400).json({ success: false, error: 'Cancelled orders cannot be modified.' });
      }

      // 2. Guard against invalid transitions on Delivered orders
      if (order.status === 'Delivered' && newStatus === 'Cancelled') {
        return res.status(400).json({ success: false, error: 'Delivered orders cannot be cancelled.' });
      }

      // 3. Require a delivery method to be assigned before the order can be packed
      // (seller only — admin keeps override power for support cases).
      if (newStatus === 'Packed' && req.user.role === 'seller' && order.deliveryStatus === 'None') {
        return res.status(400).json({ success: false, error: 'Please assign a delivery method before marking this order as packed.' });
      }

      // 4. "Delivered" must always go through a verified path — OTP + proof via
      // seller-delivery-status (self-managed) or verify-otp (in-app delivery partner).
      // A seller can never set it directly through this generic endpoint.
      if (newStatus === 'Delivered' && req.user.role === 'seller') {
        if (order.deliveryType === 'seller-managed') {
          return res.status(400).json({ success: false, error: 'Use the Self Delivery Updates flow to mark this order Delivered (OTP + proof required).' });
        }
        return res.status(400).json({ success: false, error: 'Only the assigned delivery partner can mark this order as Delivered.' });
      }

      // Handle Proofs
      if (newStatus === 'Picked') {
        if (req.body.pickupProofImages) {
          order.pickupProofImages = req.body.pickupProofImages;
        }
        if (req.body.pickupProofVideo) {
          order.pickupProofVideo = req.body.pickupProofVideo;
        }
        if (order.deliveryType === 'in-app' && (!order.pickupProofImages || order.pickupProofImages.length === 0)) {
          return res.status(400).json({ success: false, error: 'Pickup proof images are required.' });
        }
      }

      if (newStatus === 'Delivered') {
        const providedOtp = String(req.body.otp || '').trim();
        const isStaticBypass =
          (process.env.useMockOtpForDelivery === 'true' || process.env.USE_MOCK_OTP_FOR_DELIVERY === 'true') &&
          providedOtp === '1234';
        if (!isStaticBypass) {
          if (!order.deliveryOtp) {
            return res.status(400).json({
              success: false,
              error: 'Delivery OTP has not been generated yet. Mark the order Out for Delivery first.'
            });
          }
          if (!providedOtp || order.deliveryOtp !== providedOtp) {
            return res.status(400).json({
              success: false,
              error: 'Invalid delivery OTP provided.'
            });
          }
        }
        if (req.body.deliveryProofImages) {
          order.deliveryProofImages = req.body.deliveryProofImages;
        }
      }
      
      // Define valid overall statuses for the Order model
      const validOverallStatuses = ['Pending', 'Processing', 'Packed', 'Shipped', 'Delivered', 'Cancelled', 'Returned'];
      
      // If the new status is a valid overall status, update it
      if (validOverallStatuses.includes(newStatus)) {
        order.status = newStatus;
        if (newStatus === 'Processing' && !order.processingAt) order.processingAt = Date.now();
        if (newStatus === 'Packed' && !order.packedAt) order.packedAt = Date.now();
        if (newStatus === 'Shipped' && !order.shippedAt) order.shippedAt = Date.now();
      }
      
      // Always handle delivery status tracking
      const deliveryTrackingStatuses = ['Accepted', 'Picked', 'Out for Delivery', 'Delivered', 'Rejected'];
      if (deliveryTrackingStatuses.includes(newStatus)) {
        order.deliveryStatus = newStatus;
        
        // Logical mapping: if picked or out for delivery, overall status is 'Shipped'
        if (newStatus === 'Picked' || newStatus === 'Out for Delivery') {
          order.status = 'Shipped';
          if (!order.shippedAt) order.shippedAt = Date.now();
        }

        // Generate and Send OTP
        if (newStatus === 'Out for Delivery' && !order.deliveryOtp) {
          applyOutForDeliveryEta(order);

          const otp = Math.floor(1000 + Math.random() * 9000).toString(); // 4 digit OTP
          order.deliveryOtp = otp;

          // Log OTP to console to help with local testing!
          console.log(`\n========================================`);
          console.log(`[TESTING OTP] Delivery OTP for Order #${order._id.toString().slice(-8).toUpperCase()} is: ${otp}`);
          console.log(`========================================\n`);

          try {
            const User = require('../models/User');
            const customer = await User.findById(order.user);
            if (customer && customer.email) {
              const emailService = require('../services/emailService');
              // We queue it with standard structure
              await emailService.queueEmail(
                customer.email, 
                `Delivery OTP for Order #${order._id.toString().slice(-8).toUpperCase()}`, 
                'delivery_otp', 
                { order, otp }
              );
            }
          } catch(e) {
            console.error('Failed to queue OTP email', e);
          }
        }
      }

      if (newStatus === 'Delivered') {
        order.isDelivered = true;
        order.deliveredAt = Date.now();
        order.status = 'Delivered';
        order.deliveryStatus = 'Delivered';
        
        // COD Payment Cash Collection transition
        if (order.paymentMethod === 'COD') {
          order.isPaid = true;
          order.paidAt = Date.now();
          order.paymentStatus = 'paid';
        }
      }

      if (newStatus === 'Cancelled') {
        // Restore stock atomically
        const inventoryService = require('../services/inventoryService');
        for (const item of order.orderItems) {
          await inventoryService.returnStock(item.product, item.quantity, null, item.variantId);
        }

        // Refund the customer's own wallet if they already paid online, and reverse
        // the seller's pending earnings for this sale — neither happened automatically
        // before, so a cancelled online order silently kept the customer's money and
        // left a phantom pending payout sitting in the seller's wallet.
        try {
          const walletService = require('../services/walletService');
          if (order.isPaid) {
            await walletService.creditUserWallet(
              order.user,
              order.totalPrice,
              'refund_credit',
              `Refund for cancelled Order #${order._id.toString().slice(-8).toUpperCase()}`,
              order._id,
              `order_refund_${order._id}`
            );
          }
          await walletService.reversePendingSale(order._id);
        } catch (refundErr) {
          console.error('Failed to process cancellation refund/reversal:', refundErr.message);
        }
      }

      const updatedOrder = await order.save();

      // Credit delivery partner wallet and set deliveredAt
      if (newStatus === 'Delivered') {
        try {
          order.deliveredAt = Date.now();

          const walletService = require('../services/walletService');
          // Note: walletService.clearPendingSale is now handled asynchronously by the background escrow service after 7 days
          // Defensive re-attempt: recordPendingSale is idempotent (keyed on the order id), so
          // this is a safe no-op if it already succeeded at order placement, and a real fix if
          // that earlier call silently failed (it's wrapped in a swallowing try/catch there).
          await walletService.recordPendingSale(updatedOrder);

          if (updatedOrder.deliveryBoy) {
            await walletService.recordDeliveryEarning(
              updatedOrder.deliveryBoy,
              updatedOrder._id,
              updatedOrder.paymentMethod === 'COD',
              updatedOrder.totalPrice
            );
          }
        } catch (walletErr) {
          console.error('Failed to update delivery wallets upon delivery:', walletErr.message);
        }
      }
      
      // Notify user about order status update
      notifyUserOrderStatus(order.user, {
        orderId: order._id,
        status: order.status,
        deliveryStatus: order.deliveryStatus,
        expectedDeliveryTime: order.deliveryTimeline?.expectedDeliveryTime,
        message: buildOrderStatusMessage(order)
      });

      res.status(200).json({
        success: true,
        data: updatedOrder
      });
    } else {
      res.status(404).json({ success: false, message: 'Order not found' });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Assign order to delivery boy
// @route   PUT /api/orders/:id/assign-delivery
// @access  Private/Seller
exports.assignOrderToDeliveryBoy = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    // BOLA/IDOR Authorization Check
    if (req.user.role === 'seller' && order.seller.toString() !== req.user.id) {
      return res.status(403).json({ success: false, error: 'Not authorized: You do not own this order.' });
    }

    const { deliveryBoyId, deliveryType, staffId } = req.body;

    if (deliveryType === 'seller-managed') {
      order.deliveryType = 'seller-managed';
      order.deliveryBoy = undefined;
      order.assignedStaff = staffId || null;
      order.deliveryStatus = 'Accepted'; // Seller implicitly accepts
      order.deliveryAssignmentTime = Date.now();

      if (staffId) {
        const SellerStaff = require('../models/SellerStaff');
        const VehicleType = require('../models/VehicleType');
        const { calculateOrderLogistics } = require('../services/logisticsPricingService');
        const staff = await SellerStaff.findById(staffId).lean();
        if (staff) {
          order.deliveryPartnerDetails = {
            partnerId: staff._id,
            name: staff.name,
            phone: staff.phone,
            photo: staff.photo || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
            rating: 4.9,
            vehicle: staff.vehicleTypeName || 'Delivery Van',
            vehicleNo: staff.vehicleNumber || ''
          };

          // Apply logistics fare calculation using the assigned staff's vehicle & rate card
          if (staff.vehicleTypeId || staff.baseFare !== null || staff.maxWeightKg > 0) {
            try {
              const linkedVt = staff.vehicleTypeId
                ? await VehicleType.findById(staff.vehicleTypeId).lean()
                : null;
              const preferredVehicle = {
                _id: linkedVt?._id || staff._id,
                name: staff.vehicleTypeName || linkedVt?.name || 'Seller Vehicle',
                code: staff.vehicleCode || linkedVt?.code || 'SELLER_STAFF',
                maxWeightKg: staff.maxWeightKg > 0 ? staff.maxWeightKg : (linkedVt?.maxWeightKg || 1000),
                maxVolumeCbm: staff.maxVolumeCbm > 0 ? staff.maxVolumeCbm : (linkedVt?.maxVolumeCbm || 0),
                loadingDimensions: staff.loadingDimensions?.lengthCm > 0
                  ? staff.loadingDimensions
                  : (linkedVt?.loadingDimensions || { lengthCm: 0, widthCm: 0, heightCm: 0 }),
                baseFare: staff.baseFare !== null && staff.baseFare !== undefined ? staff.baseFare : (linkedVt?.baseFare || 0),
                baseDistanceKm: staff.baseDistanceKm !== null && staff.baseDistanceKm !== undefined ? staff.baseDistanceKm : (linkedVt?.baseDistanceKm || 2),
                perKmRate: staff.perKmRate !== null && staff.perKmRate !== undefined ? staff.perKmRate : (linkedVt?.perKmRate || 0),
                minimumFare: staff.minimumFare !== null && staff.minimumFare !== undefined ? staff.minimumFare : (linkedVt?.minimumFare || 0),
                driverPayoutType: linkedVt?.driverPayoutType || 'percentage',
                driverPayoutValue: linkedVt?.driverPayoutValue ?? 100
              };

              const itemProductIds = (order.orderItems || [])
                .map((i) => i.product?._id || i.product)
                .filter(Boolean);
              const prodDocs = itemProductIds.length > 0
                ? await Product.find({ _id: { $in: itemProductIds } })
                    .select('weight shippingDimensions dimensions specifications')
                    .lean()
                : [];
              const prodDocMap = new Map(prodDocs.map((p) => [String(p._id), p]));

              const hydratedItems = (order.orderItems || []).map((item) => {
                const pid = String(item.product?._id || item.product || '');
                return {
                  product: prodDocMap.get(pid) || item.product || item,
                  quantity: Number(item.qty || item.quantity || 1)
                };
              });

              const destAddr = [
                order.shippingAddress?.fullAddress,
                order.shippingAddress?.city,
                order.shippingAddress?.pincode
              ].filter(Boolean).join(', ');

              const existingLogistics = order.logistics?.toObject
                ? order.logistics.toObject()
                : (order.logistics || {});
              const existingAddOns = existingLogistics.deliveryAddOns || {};

              const estimate = await calculateOrderLogistics({
                items: hydratedItems,
                originCoords: order.sellerCoordinates,
                destinationCoords: order.shippingCoordinates,
                destinationAddress: destAddr,
                deliveryAddOns: existingAddOns,
                orderSubtotal: Number(order.itemsPrice || order.totalPrice || 0),
                preferredVehicle
              });

              order.logistics = {
                ...existingLogistics,
                vehicleTypeId: estimate.vehicleTypeId,
                selectedVehicle: estimate.selectedVehicle,
                totalWeightKg: estimate.totalWeightKg,
                totalVolumeCbm: estimate.totalVolumeCbm,
                distanceKm: estimate.distanceKm,
                distanceSource: estimate.distanceSource,
                googleMapsUrl: estimate.googleMapsUrl,
                deliveryAddOns: estimate.deliveryAddOns || existingAddOns,
                breakdown: estimate.breakdown,
                driverPayout: estimate.driverPayout
              };
            } catch (logErr) {
              console.warn('[AssignStaff] Failed to compute staff vehicle logistics:', logErr.message);
            }
          }
        }
      }

      await order.save();
      return res.status(200).json({ success: true, data: order });
    } else if (deliveryType === 'shiprocket') {
      order.deliveryType = 'shiprocket';
      order.deliveryBoy = undefined;
      order.deliveryStatus = 'Pending';
      await order.save();
      return res.status(200).json({ success: true, data: order });
    } else {
      // In-app delivery default
      if (!deliveryBoyId) {
        return res.status(400).json({ success: false, message: 'Delivery boy ID is required for in-app delivery' });
      }
      order.deliveryType = 'in-app';
      order.deliveryBoy = deliveryBoyId;
      order.deliveryStatus = 'Pending';
      order.deliveryAssignmentTime = Date.now();

      const Delivery = require('../models/Delivery');
      const dBoy = await Delivery.findById(deliveryBoyId);
      if (dBoy) {
        order.deliveryPartnerDetails = {
          partnerId: dBoy._id,
          name: dBoy.fullName || dBoy.name,
          phone: dBoy.phone,
          photo: dBoy.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
          rating: dBoy.rating || 4.9,
          vehicle: dBoy.vehicleType || 'Electric Van',
          vehicleNo: dBoy.vehicleNumber || ''
        };
      }

      await order.save();

      // Notify delivery boy
      notifyDeliveryAssignment(deliveryBoyId, {
        orderId: order._id,
        totalPrice: order.totalPrice,
        shippingAddress: order.shippingAddress,
        customerName: order.shippingAddress?.fullName || 'Customer'
      });

      res.status(200).json({ success: true, data: order });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Attach general order-related photos (not delivery proof)
// @route   PUT /api/orders/:id/images
// @access  Private/Admin, Seller
exports.addOrderImages = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    // BOLA/IDOR Authorization Check
    if (req.user.role === 'seller' && order.seller.toString() !== req.user.id) {
      return res.status(403).json({ success: false, error: 'Not authorized: You do not own this order.' });
    }

    const { images } = req.body;
    if (!Array.isArray(images) || images.length === 0) {
      return res.status(400).json({ success: false, error: 'At least one image URL is required.' });
    }

    order.orderImages = [...(order.orderImages || []), ...images].slice(0, 10);
    await order.save();

    res.status(200).json({ success: true, data: order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update seller managed delivery status
// @route   PUT /api/orders/:id/seller-delivery-status
// @access  Private/Seller
exports.updateSellerManagedDeliveryStatus = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    if (req.user.role === 'seller' && order.seller.toString() !== req.user.id) {
      return res.status(403).json({ success: false, error: 'Not authorized: You do not own this order.' });
    }

    if (order.deliveryType !== 'seller-managed') {
      return res.status(400).json({ success: false, error: 'This order is not managed by seller.' });
    }

    const { status, pickupProofImages, pickupProofVideo, deliveryProofImages, otp } = req.body;

    const permittedStates = ['Picked', 'Out for Delivery', 'Delivered'];
    if (!permittedStates.includes(status)) {
      return res.status(400).json({ success: false, error: 'Invalid status update for seller-managed delivery.' });
    }

    if (status === 'Picked') {
      if (pickupProofImages) order.pickupProofImages = pickupProofImages;
      if (pickupProofVideo) order.pickupProofVideo = pickupProofVideo;
      if (!order.pickupProofImages || order.pickupProofImages.length === 0) {
        return res.status(400).json({ success: false, error: 'Pickup proof images are required.' });
      }
    }

    // Generate & email the customer a delivery OTP the moment the seller heads out —
    // same mechanism the in-app delivery-partner flow already uses.
    if (status === 'Out for Delivery' && !order.deliveryOtp) {
      applyOutForDeliveryEta(order);

      const generatedOtp = Math.floor(1000 + Math.random() * 9000).toString();
      order.deliveryOtp = generatedOtp;

      console.log(`\n========================================`);
      console.log(`[TESTING OTP] Delivery OTP for Order #${order._id.toString().slice(-8).toUpperCase()} is: ${generatedOtp}`);
      console.log(`========================================\n`);

      try {
        const User = require('../models/User');
        const customer = await User.findById(order.user);
        if (customer && customer.email) {
          const emailService = require('../services/emailService');
          await emailService.queueEmail(
            customer.email,
            `Delivery OTP for Order #${order._id.toString().slice(-8).toUpperCase()}`,
            'delivery_otp',
            { order, otp: generatedOtp }
          );
        }
      } catch (e) {
        console.error('Failed to queue OTP email', e);
      }
    }

    // Self-managed deliveries are completed the same way as in-app ones: the customer's
    // OTP must be entered before the order can be marked Delivered.
    if (status === 'Delivered') {
      const isStaticBypass = (process.env.useMockOtpForDelivery === 'true' || process.env.USE_MOCK_OTP_FOR_DELIVERY === 'true') && otp === '1234';
      if (!isStaticBypass) {
        if (!order.deliveryOtp) {
          return res.status(400).json({ success: false, error: 'Delivery OTP has not been generated yet. Mark the order Out for Delivery first.' });
        }
        if (order.deliveryOtp !== otp) {
          return res.status(400).json({ success: false, error: 'Invalid delivery OTP provided.' });
        }
      }
      if (deliveryProofImages) order.deliveryProofImages = deliveryProofImages;
    }

    order.deliveryStatus = status;

    if (status === 'Picked' || status === 'Out for Delivery') {
      order.status = 'Shipped';
      if (!order.shippedAt) order.shippedAt = Date.now();
    } else if (status === 'Delivered') {
      order.status = 'Delivered';
      order.isDelivered = true;
      order.deliveredAt = Date.now();
      if (order.paymentMethod === 'COD') {
        order.isPaid = true;
        order.paidAt = Date.now();
        order.paymentStatus = 'paid';
      }
    }

    const updatedOrder = await order.save();

    // Seller-managed deliveries have no delivery-partner wallet to credit, but the seller's own
    // pending-sale credit still needs to exist — it's normally recorded at order placement, but
    // that call is wrapped in a swallowing try/catch there, so re-attempt it here defensively
    // (idempotent, keyed on the order id — a safe no-op if it already succeeded).
    if (status === 'Delivered') {
      try {
        const walletService = require('../services/walletService');
        await walletService.recordPendingSale(updatedOrder);
      } catch (walletErr) {
        console.error('Failed to update seller wallet upon self-managed delivery:', walletErr.message);
      }
    }

    notifyUserOrderStatus(order.user, {
      orderId: order._id,
      status: order.status,
      deliveryStatus: order.deliveryStatus,
      expectedDeliveryTime: order.deliveryTimeline?.expectedDeliveryTime,
      message: buildOrderStatusMessage(order)
    });

    res.status(200).json({ success: true, data: updatedOrder });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Respond to delivery assignment
// @route   PUT /api/orders/:id/delivery-response
// @access  Private/Delivery
exports.respondToDeliveryAssignment = async (req, res) => {
  try {
    const { status } = req.body; // 'Accepted' or 'Rejected'
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    // Verify assignment: if order.deliveryBoy is set, only that delivery partner can respond to it
    if (order.deliveryBoy && order.deliveryBoy.toString() !== req.user.id) {
      return res.status(403).json({ success: false, error: 'Not authorized: This order is assigned to another delivery partner.' });
    }

    order.deliveryStatus = status;
    if (status === 'Accepted') {
      order.status = 'Shipped';
      order.deliveryBoy = req.user.id; // Ensure the delivery boy who accepted it is recorded
    } else {
      // If rejected, clear deliveryBoy so someone else can be assigned or it goes back to pool
      order.deliveryBoy = undefined;
      
      if (!order.rejectedBy) {
        order.rejectedBy = [];
      }
      // Push to rejection blacklist to avoid showing it for 24 hours
      if (!order.rejectedBy.some(r => r.deliveryBoy.toString() === req.user.id.toString())) {
        order.rejectedBy.push({ deliveryBoy: req.user.id, rejectedAt: Date.now() });
      }
    }

    await order.save();
    
    // Notify corresponding owner (Seller or Admin)
    const notificationPayload = {
      orderId: order._id,
      status: status,
      deliveryBoyName: req.user.fullName
    };

    if (order.sellerType === 'Admin') {
      notifyAdminDeliveryResponse(null, notificationPayload);
    } else {
      notifySellerDeliveryResponse(order.seller, notificationPayload);
    }

    res.status(200).json({ success: true, data: order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Seller accepts or rejects a newly received order notification
// @route   PUT /api/orders/:id/seller-response
// @access  Private/Seller
exports.respondToNewOrder = async (req, res) => {
  try {
    const { action } = req.body; // 'Accepted' | 'Rejected'
    if (!['Accepted', 'Rejected'].includes(action)) {
      return res.status(400).json({ success: false, error: 'action must be "Accepted" or "Rejected".' });
    }

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    if (order.seller.toString() !== req.user.id) {
      return res.status(403).json({ success: false, error: 'Not authorized: You do not own this order.' });
    }

    // Already responded (e.g. from another tab/device) — don't double-apply side effects.
    // alreadyResolved tells the caller the requested action was NOT what actually happened,
    // so the UI can show the true outcome instead of just assuming its own click won.
    if (order.sellerResponse !== 'Pending') {
      return res.status(200).json({ success: true, data: order, alreadyResolved: true, message: `Already ${order.sellerResponse}.` });
    }

    order.sellerResponse = action;
    order.sellerRespondedAt = Date.now();

    if (action === 'Accepted') {
      // Matches the existing OrderDetail.jsx "Accept Order" transition — no-op if the
      // order already moved on some other way in the meantime.
      if (order.status === 'Pending') {
        order.status = 'Processing';
        order.processingAt = order.processingAt || Date.now();
      }
    } else if (order.status !== 'Cancelled' && order.status !== 'Delivered') {
      // Reject -> auto-cancel + restore stock, same as the existing Cancelled branch above.
      order.status = 'Cancelled';
      const inventoryService = require('../services/inventoryService');
      for (const item of order.orderItems) {
        await inventoryService.returnStock(item.product, item.quantity, null, item.variantId);
      }

      // Refund the customer's own wallet if they already paid online, and reverse the
      // seller's pending earnings — same as the generic /status Cancelled branch, so a
      // seller-rejected order refunds and reverses exactly like an admin-cancelled one.
      try {
        const walletService = require('../services/walletService');
        if (order.isPaid) {
          await walletService.creditUserWallet(
            order.user,
            order.totalPrice,
            'refund_credit',
            `Refund for cancelled Order #${order._id.toString().slice(-8).toUpperCase()}`,
            order._id,
            `order_refund_${order._id}`
          );
        }
        await walletService.reversePendingSale(order._id);
      } catch (refundErr) {
        console.error('Failed to process rejection refund/reversal:', refundErr.message);
      }
    }

    const updatedOrder = await order.save();

    try {
      const responsePayload = {
        orderId: String(updatedOrder._id),
        sellerResponse: updatedOrder.sellerResponse,
        status: updatedOrder.status,
        customerName: order.shippingAddress?.fullName,
        totalPrice: updatedOrder.totalPrice
      };
      notifyAdminOrderResponse(null, responsePayload);
      notifySellerOrderResponseEcho(updatedOrder.seller, responsePayload);
      if (updatedOrder.user) {
        notifyUserOrderStatus(updatedOrder.user, {
          orderId: String(updatedOrder._id),
          status: updatedOrder.status,
          message: updatedOrder.sellerResponse === 'Accepted'
            ? `Your order #${updatedOrder.orderNumber || updatedOrder.orderId || String(updatedOrder._id).slice(-8).toUpperCase()} has been accepted by the seller.`
            : `Your order #${updatedOrder.orderNumber || updatedOrder.orderId || String(updatedOrder._id).slice(-8).toUpperCase()} was declined by the seller.`
        });
      }
    } catch (e) {
      console.error('Socket notify failed in respondToNewOrder:', e.message);
    }

    res.status(200).json({ success: true, data: updatedOrder });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const RESTRICTED_COD_PINCODES = ['110001', '400001', '700001'];

const getCodEligibility = async (orderItems, pincode) => {
  // 1. Check pincode restriction
  if (pincode && RESTRICTED_COD_PINCODES.includes(pincode.trim())) {
    return {
      eligible: false,
      reason: `Cash On Delivery (COD) is not available for pincode ${pincode}.`
    };
  }

  // 2. Check product restriction
  if (orderItems && orderItems.length > 0) {
    for (const item of orderItems) {
      const productId = item.product || item._id || item.id;
      const product = await Product.findById(productId);
      if (!product) {
        return {
          eligible: false,
          reason: `Product not found: ${item.name || 'Unknown Item'}.`
        };
      }
      if (product.isCodAllowed === false) {
        return {
          eligible: false,
          reason: `The product "${product.name}" is restricted from Cash On Delivery (COD) payments.`
        };
      }
    }
  }

  return { eligible: true };
};

// @desc    Check Cash On Delivery (COD) eligibility
// @route   POST /api/orders/cod-eligibility
// @access  Private
exports.checkCodEligibility = async (req, res) => {
  const { orderItems, pincode } = req.body;

  if (!orderItems || orderItems.length === 0) {
    return res.status(400).json({ success: false, message: 'No order items provided' });
  }
  if (!pincode) {
    return res.status(400).json({ success: false, message: 'Shipping pincode is required' });
  }

  try {
    const eligibility = await getCodEligibility(orderItems, pincode);
    return res.status(200).json({
      success: true,
      eligible: eligibility.eligible,
      reason: eligibility.reason || ''
    });
  } catch (error) {
    console.error('COD eligibility check error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Calculate complete pricing breakdown for a cart
// @route   POST /api/orders/calculate-pricing
// @access  Private
exports.calculateOrderPricing = async (req, res, next) => {
  const { orderItems, userType } = req.body;
  if (!orderItems || orderItems.length === 0) {
    return res.status(400).json({ success: false, message: 'No cart items provided for pricing calculation' });
  }

  try {
    const resolvedUserType = req.user?.userType || userType;
    const pricing = await pricingService.calculateCartPricing(orderItems, resolvedUserType);
    return res.status(200).json({
      success: true,
      data: pricing
    });
  } catch (error) {
    console.error('Pricing calculation error:', error.message);
    const statusCode = error.message.includes('not found') || error.message.includes('Invalid') ? 400 : 500;
    return res.status(statusCode).json({ success: false, message: error.message });
  }
};

// @desc    Verify Razorpay Payment
// @route   POST /api/orders/verify-payment
// @access  Private
exports.verifyPayment = async (req, res) => {
  const mongoose = require('mongoose');
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    const { verifyRazorpayPayment } = require('../utils/paymentGateway');
    
    const isValid = verifyRazorpayPayment(razorpay_order_id, razorpay_payment_id, razorpay_signature);
    if (!isValid) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ success: false, message: 'Invalid payment signature' });
    }

    // 1. Fetch unpaid orders matching the razorpay_order_id under the session (distributed lock)
    const orders = await Order.find({ 'paymentResult.id': razorpay_order_id, isPaid: false }).session(session);
    if (orders.length === 0) {
      // Either orders do not exist or they were already marked as paid by a webhook or concurrent request
      await session.commitTransaction();
      session.endSession();
      return res.status(200).json({ success: true, message: 'Payment already verified and processed (idempotent)' });
    }

    const InventoryReservation = require('../models/InventoryReservation');
    const inventoryService = require('../services/inventoryService');
    const walletService = require('../services/walletService');
    const referralService = require('../services/referralService');
    
    const lowStockAlerts = [];

    for (const order of orders) {
      // Commit the active stock hold reservations for this order
      const reservations = await InventoryReservation.find({
        order: order._id,
        status: 'reserved'
      }).session(session);

      for (const reservation of reservations) {
        await inventoryService.commitReservation(reservation._id, session);

        // Fetch updated product for low stock alerts check
        const updatedProduct = await Product.findById(reservation.product).session(session);
        if (updatedProduct && inventoryService.getRemainingStock(updatedProduct, reservation.variantId) <= 5) {
          lowStockAlerts.push({
            seller: updatedProduct.seller,
            data: {
              productId: updatedProduct._id,
              name: updatedProduct.name,
              sku: updatedProduct.sku,
              remainingStock: inventoryService.getRemainingStock(updatedProduct, reservation.variantId)
            }
          });
        }
      }

      // Update order payment status atomically
      order.isPaid = true;
      order.paidAt = Date.now();
      order.paymentStatus = 'paid';
      order.status = 'Processing'; // Move status to Processing
      order.paymentResult = {
        id: razorpay_payment_id,
        status: 'captured',
        update_time: new Date().toISOString(),
        email_address: req.user.email
      };
      await order.save({ session });

      // Escrow pending sales credit to Seller Wallet
      await walletService.recordPendingSale(order, null, session);

      // Process Referral First Order reward for referrer
      await referralService.processFirstOrderReward(order.user, order._id, session);
    }

    await session.commitTransaction();
    session.endSession();

    // --- Post-Commit Side Effects (Executed asynchronously after successful transaction commit) ---
    // Fire low stock alerts if any
    for (const alert of lowStockAlerts) {
      notifyLowStock(alert.seller, alert.data);
    }

    for (const order of orders) {
      try {
        const payload = buildSellerOrderNotifyPayload(order, req.user?.fullName);

        if (order.sellerType === 'Admin') {
          notifyAdminNewOrder(null, payload);
        } else {
          notifySellerNewOrder(order.seller, payload);
          notifyAdminNewOrder(null, payload); // Also notify admin for seller orders
        }
        if (order.user) {
          notifyUserOrderStatus(order.user, {
            orderId: String(order._id),
            status: order.status,
            message: `Payment confirmed! Order #${order.orderNumber || order.orderId || String(order._id).slice(-8).toUpperCase()} is now being processed.`
          });
        }
      } catch (e) {
        console.error('Socket notify failed in verifyPayment:', e.message);
      }

      const { processInvoiceAsync } = require('../utils/invoiceService');
      processInvoiceAsync(order._id, req.user.id);

      try {
        const User = require('../models/User');
        const customer = await User.findById(req.user.id);
        if (customer && customer.email) {
          const emailService = require('../services/emailService');
          await emailService.queueEmail(customer.email, `Order Confirmation - #${order._id.toString().slice(-8).toUpperCase()}`, 'order_confirmation', { order });
        }
      } catch (emailErr) {
        console.error('Failed to queue email in verifyPayment:', emailErr.message);
      }
    }

    res.status(200).json({ success: true, message: 'Payment verified successfully' });
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    console.error('[FINTECH ERROR] verifyPayment transaction failed, rolled back:', error.message);
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Razorpay Webhook Callback Reconciler
// @route   POST /api/orders/webhook/razorpay
// @access  Public
exports.handleRazorpayWebhook = async (req, res) => {
  const crypto = require('crypto');
  const mongoose = require('mongoose');
  const { validateWebhookSignature } = require('../utils/paymentGateway');

  const signature = req.headers['x-razorpay-signature'];
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || 'your_webhook_secret_here';

  // 1. Verify Webhook Signature using raw body buffer
  if (!req.rawBody) {
    return res.status(400).json({ success: false, message: 'Raw body is missing for verification' });
  }

  const isValid = validateWebhookSignature(req.rawBody, signature, webhookSecret);
  if (!isValid) {
    console.error('[WEBHOOK ERROR] Razorpay signature mismatch!');
    return res.status(400).json({ success: false, message: 'Invalid webhook signature' });
  }

  const event = req.body;
  console.log(`[WEBHOOK] Received event: ${event.event}`);

  // We are only interested in successful payment events
  if (event.event !== 'payment.captured' && event.event !== 'order.paid') {
    return res.status(200).json({ success: true, message: 'Unhandled event type ignored' });
  }

  const payload = event.payload;
  const razorpay_order_id = payload.payment?.entity?.order_id || payload.order?.entity?.id;
  const razorpay_payment_id = payload.payment?.entity?.id;
  const email_address = payload.payment?.entity?.email;

  if (!razorpay_order_id) {
    return res.status(400).json({ success: false, message: 'Razorpay order ID not found in payload' });
  }

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    // 2. Fetch unpaid orders matching the razorpay_order_id under the session (distributed lock)
    const orders = await Order.find({ 'paymentResult.id': razorpay_order_id, isPaid: false }).session(session);
    if (orders.length === 0) {
      // Already marked as paid by verifyPayment or a previous webhook trigger
      await session.commitTransaction();
      session.endSession();
      console.log(`[WEBHOOK] Orders matching ${razorpay_order_id} are already paid. Idempotent success.`);
      return res.status(200).json({ success: true, message: 'Already processed (idempotent)' });
    }

    const InventoryReservation = require('../models/InventoryReservation');
    const inventoryService = require('../services/inventoryService');
    const walletService = require('../services/walletService');
    const referralService = require('../services/referralService');
    
    const lowStockAlerts = [];

    for (const order of orders) {
      // Commit the active stock hold reservations for this order
      const reservations = await InventoryReservation.find({
        order: order._id,
        status: 'reserved'
      }).session(session);

      for (const reservation of reservations) {
        await inventoryService.commitReservation(reservation._id, session);

        // Fetch updated product for low stock alerts check
        const updatedProduct = await Product.findById(reservation.product).session(session);
        if (updatedProduct && inventoryService.getRemainingStock(updatedProduct, reservation.variantId) <= 5) {
          lowStockAlerts.push({
            seller: updatedProduct.seller,
            data: {
              productId: updatedProduct._id,
              name: updatedProduct.name,
              sku: updatedProduct.sku,
              remainingStock: inventoryService.getRemainingStock(updatedProduct, reservation.variantId)
            }
          });
        }
      }

      // Reconcile order payment status atomically
      order.isPaid = true;
      order.paidAt = Date.now();
      order.paymentStatus = 'paid';
      order.status = 'Processing';
      order.paymentResult = {
        id: razorpay_payment_id,
        status: 'captured',
        update_time: new Date().toISOString(),
        email_address: email_address || 'webhook@razorpay.com'
      };
      await order.save({ session });

      // Escrow pending sales credit to Seller Wallet
      await walletService.recordPendingSale(order, null, session);

      // Process Referral First Order reward for referrer
      await referralService.processFirstOrderReward(order.user, order._id, session);
    }

    await session.commitTransaction();
    session.endSession();

    // --- Post-Commit Side Effects (Executed asynchronously after successful transaction commit) ---
    // Fire low stock alerts if any
    for (const alert of lowStockAlerts) {
      notifyLowStock(alert.seller, alert.data);
    }

    for (const order of orders) {
      try {
        // Webhooks lack active req.user context, so customerName falls back inside the helper.
        const socketPayload = buildSellerOrderNotifyPayload(order, 'Customer');

        if (order.sellerType === 'Admin') {
          notifyAdminNewOrder(null, socketPayload);
        } else {
          notifySellerNewOrder(order.seller, socketPayload);
          notifyAdminNewOrder(null, socketPayload);
        }
      } catch (e) {
        console.error('Socket notify failed in Webhook:', e.message);
      }

      const { processInvoiceAsync } = require('../utils/invoiceService');
      processInvoiceAsync(order._id, order.user);

      try {
        const User = require('../models/User');
        const customer = await User.findById(order.user);
        if (customer && customer.email) {
          const emailService = require('../services/emailService');
          await emailService.queueEmail(customer.email, `Order Reconciled Confirmation - #${order._id.toString().slice(-8).toUpperCase()}`, 'order_confirmation', { order });
        }
      } catch (emailErr) {
        console.error('Failed to queue email in Webhook:', emailErr.message);
      }
    }

    return res.status(200).json({ success: true, message: 'Webhook payment reconciled successfully' });
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    console.error('[WEBHOOK ERROR] Reconcile transaction failed, rolled back:', error.message);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Verify Delivery OTP
// @route   POST /api/orders/:id/verify-otp
// @access  Private/Delivery
exports.verifyDeliveryOtp = async (req, res) => {
  try {
    const { otp, deliveryProofImages } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    // Verify assignment: only the assigned delivery partner can verify OTP
    if (!order.deliveryBoy || order.deliveryBoy.toString() !== req.user.id) {
      return res.status(403).json({ success: false, error: 'Not authorized: You are not the assigned delivery partner for this order.' });
    }

    // STATIC OTP BYPASS: allow 1234 if useMockOtpForDelivery environment variable is true
    const isStaticBypass = (process.env.useMockOtpForDelivery === 'true' || process.env.USE_MOCK_OTP_FOR_DELIVERY === 'true') && otp === '1234';

    if (!isStaticBypass && order.deliveryOtp !== otp) {
      return res.status(400).json({ success: false, error: 'Invalid delivery OTP provided.' });
    }

    // Matches the seller-managed delivery path's behavior: proof images are accepted and saved
    // when provided, with the "at least one required" rule enforced client-side (ProofUploadModal),
    // not as a hard backend requirement here.
    if (Array.isArray(deliveryProofImages) && deliveryProofImages.length > 0) {
      order.deliveryProofImages = deliveryProofImages;
    }

    // OTP matches, mark as delivered
    order.isDelivered = true;
    order.deliveredAt = Date.now();
    order.status = 'Delivered';
    order.deliveryStatus = 'Delivered';

    if (order.paymentMethod === 'COD') {
      order.isPaid = true;
      order.paidAt = Date.now();
      order.paymentStatus = 'paid';
    }
    
    const updatedOrder = await order.save();
    
    try {
      const walletService = require('../services/walletService');
      // Note: walletService.clearPendingSale is now handled asynchronously by the background escrow service after 7 days
      // Defensive re-attempt (idempotent, safe if it already succeeded at order placement).
      await walletService.recordPendingSale(updatedOrder);

      if (updatedOrder.deliveryBoy) {
        await walletService.recordDeliveryEarning(
          updatedOrder.deliveryBoy,
          updatedOrder._id,
          updatedOrder.paymentMethod === 'COD',
          updatedOrder.totalPrice
        );
      }
    } catch (walletErr) {
      console.error('Failed to update wallets upon delivery:', walletErr.message);
    }
    
    // Notify User
    notifyUserOrderStatus(order.user, {
      orderId: order._id,
      status: order.status,
      deliveryStatus: order.deliveryStatus,
      message: `Your order #${order._id.toString().slice(-8).toUpperCase()} has been successfully delivered.`
    });

    // Notify Seller / Admin
    const notificationPayload = {
      orderId: order._id,
      status: 'Delivered',
      deliveryBoyName: req.user.fullName
    };
    if (order.sellerType === 'Admin') {
      notifyAdminDeliveryResponse(null, notificationPayload);
    } else {
      notifySellerDeliveryResponse(order.seller, notificationPayload);
    }
    
    res.status(200).json({ success: true, data: updatedOrder, message: 'OTP verified successfully. Order Delivered.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Resend Delivery OTP
// @route   POST /api/orders/:id/resend-otp
// @access  Private/Delivery
exports.resendDeliveryOtp = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    // Verify assignment: only the assigned delivery partner can resend OTP
    if (!order.deliveryBoy || order.deliveryBoy.toString() !== req.user.id) {
      return res.status(403).json({ success: false, error: 'Not authorized: You are not the assigned delivery partner for this order.' });
    }

    // Ensure state is appropriate (Out for Delivery)
    if (order.deliveryStatus !== 'Out for Delivery') {
      return res.status(400).json({ success: false, error: 'Cannot resend OTP: Order is not out for delivery yet.' });
    }

    const otp = Math.floor(1000 + Math.random() * 9000).toString(); // Generate fresh 4 digit OTP
    order.deliveryOtp = otp;
    await order.save();

    // Log OTP to console to help with local testing!
    console.log(`\n========================================`);
    console.log(`[RESEND OTP] New Delivery OTP for Order #${order._id.toString().slice(-8).toUpperCase()} is: ${otp}`);
    console.log(`========================================\n`);

    try {
      const User = require('../models/User');
      const customer = await User.findById(order.user);
      if (customer && customer.email) {
        const emailService = require('../services/emailService');
        await emailService.queueEmail(
          customer.email, 
          `New Delivery OTP for Order #${order._id.toString().slice(-8).toUpperCase()}`, 
          'delivery_otp', 
          { order, otp }
        );
      }
    } catch (e) {
      console.error('Failed to queue OTP email', e);
    }

    res.status(200).json({ success: true, message: 'New OTP generated and sent to customer.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Validate coupon code for customer checkout review
// @route   POST /api/orders/validate-coupon
// @access  Private
exports.validateCoupon = async (req, res, next) => {
  const { couponCode, orderItems } = req.body;
  if (!couponCode) {
    return res.status(400).json({ success: false, message: 'Coupon code is required.' });
  }
  if (!orderItems || orderItems.length === 0) {
    return res.status(400).json({ success: false, message: 'Cart items are required to validate coupon.' });
  }

  try {
    const coupon = await Coupon.findOne({
      code: couponCode.toUpperCase().trim(),
      isActive: true,
      expiryDate: { $gte: new Date() }
    });

    if (!coupon) {
      return res.status(400).json({ success: false, message: 'Invalid or expired coupon code.' });
    }

    if (coupon.usedCount >= coupon.usageLimit) {
      return res.status(400).json({ success: false, message: 'This coupon has reached its redemption limit.' });
    }

    // Secure backend calculation of all items
    const checkoutPricing = await pricingService.calculateCartPricing(orderItems, req.user?.userType);

    // Group items by Seller
    const groupedItems = {};
    for (const item of checkoutPricing.enrichedItems) {
      const sId = item.seller.toString();
      const sType = item.sellerType || 'Seller';
      
      if (!groupedItems[sId]) {
        groupedItems[sId] = {
          seller: sId,
          sellerType: sType,
          items: []
        };
      }
      groupedItems[sId].items.push(item);
    }

    const couponSellerId = coupon.seller.toString();
    if (!groupedItems[couponSellerId]) {
      return res.status(400).json({ success: false, message: 'This coupon is not applicable to any products in your cart.' });
    }

    // Calculate exact pricing details for this seller order group
    const group = groupedItems[couponSellerId];
    const groupPricing = await pricingService.calculateCartPricing(
      group.items.map(i => ({ product: i.product, variantId: i.variantId, quantity: i.quantity })),
      req.user?.userType
    );

    const groupSellingTotal = groupPricing.subtotal - groupPricing.discountAmount;
    if (groupSellingTotal < coupon.minPurchaseAmount) {
      return res.status(400).json({ 
        success: false, 
        message: `Minimum purchase amount of ₹${coupon.minPurchaseAmount} is required for this coupon.` 
      });
    }

    let discountAmount = 0;
    if (coupon.discountType === 'percentage') {
      discountAmount = (groupSellingTotal * coupon.discountValue) / 100;
      if (coupon.maxDiscountAmount && discountAmount > coupon.maxDiscountAmount) {
        discountAmount = coupon.maxDiscountAmount;
      }
    } else {
      discountAmount = coupon.discountValue;
    }

    // Make sure discount is not more than group total
    if (discountAmount > groupSellingTotal) {
      discountAmount = groupSellingTotal;
    }

    return res.status(200).json({
      success: true,
      message: 'Coupon is valid!',
      data: {
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        discountAmount: Number(discountAmount.toFixed(2)),
        seller: coupon.seller
      }
    });
  } catch (error) {
    console.error('Coupon validation error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.getCodEligibility = getCodEligibility;



exports.regenerateInvoice = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }
    if (req.user.role === 'seller' && order.seller.toString() !== req.user.id) {
       return res.status(403).json({ success: false, message: 'Not authorized' });
    }
    
    // Clear any old/broken invoiceUrl first so a fresh one is always generated
    order.invoiceUrl = undefined;
    await order.save();
    
    const invoiceUrl = await processInvoiceAsync(order._id, order.user);
    
    if (!invoiceUrl) {
      return res.status(500).json({ success: false, message: 'Invoice URL was not generated. Check server logs.' });
    }

    res.status(200).json({ success: true, message: 'Invoice generated successfully', invoiceUrl });
  } catch (error) {
    console.error('Invoice regeneration error:', error);
    res.status(500).json({ success: false, message: `Failed to regenerate invoice: ${error.message}` });
  }
};

// @desc    Download invoice PDF (generated on-demand, streamed directly)
// @route   GET /api/orders/:id/download-invoice
// @access  Private
exports.downloadInvoice = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }
    if (req.user.role === 'seller' && order.seller.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const { buildPdfBuffer } = require('../utils/pdfGenerator');
    const User = require('../models/User');
    
    // Fetch user for invoice (optional — invoice still generates without it)
    const user = order.user ? await User.findById(order.user).catch(() => null) : null;

    console.log(`[DOWNLOAD_INVOICE] Generating PDF for order ${order._id}`);
    
    // Generate PDF buffer in-memory — no Cloudinary needed for download
    const pdfBuffer = await buildPdfBuffer(order, user);

    const filename = `invoice_${order._id.toString().slice(-8).toUpperCase()}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.setHeader('Cache-Control', 'no-cache');
    res.send(pdfBuffer);

    console.log(`[DOWNLOAD_INVOICE] Sent ${pdfBuffer.length} bytes for order ${order._id}`);
  } catch (error) {
    console.error('downloadInvoice error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};
