const Return = require('../models/Return');
const Order = require('../models/Order');
const Product = require('../models/Product');
const { processRefund } = require('../utils/paymentGateway');
const paginate = require('../utils/paginate');

// @desc    Request a return
// @route   POST /api/returns
// @access  Private (User)
exports.requestReturn = async (req, res, next) => {
  try {
    const { orderId, orderItemId, reason, description, images } = req.body;

    // Validate order
    const order = await Order.findOne({ _id: orderId, user: req.user.id });
    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }

    if (order.status !== 'Delivered') {
      return res.status(400).json({ success: false, error: 'Only delivered orders can be returned' });
    }

    // Find the specific item in the order
    const itemIndex = order.orderItems.findIndex(item => item._id.toString() === orderItemId);
    if (itemIndex === -1) {
      return res.status(404).json({ success: false, error: 'Item not found in order' });
    }

    const item = order.orderItems[itemIndex];

    if (item.returnStatus !== 'None' && item.returnStatus !== 'Rejected') {
      return res.status(400).json({ success: false, error: 'A return request already exists for this item' });
    }

    // Determine B2B vs B2C customer type and applicable return delivery charge from SystemSettings
    const SystemSettings = require('../models/SystemSettings');
    const settings = await SystemSettings.findOne().lean();
    const userTypeNorm = String(req.user?.userType || '').toLowerCase().trim();
    const customerType = (userTypeNorm === 'enterpriser' || userTypeNorm === 'enterprise') ? 'B2B' : 'B2C';
    const rs = settings?.returnSettings || {};
    const isDamagedOrWrong = ['Damaged Product', 'Wrong Product', 'Defective or Damaged', 'Wrong Item Delivered'].includes(reason);
    const chargeMode = rs.chargeMode === 'paid' && !(rs.freeForDamagedOrWrong && isDamagedOrWrong) ? 'paid' : 'free';
    const returnDeliveryCharge = chargeMode === 'paid'
      ? Number(customerType === 'B2B' ? (rs.b2bCharge || 0) : (rs.b2cCharge || 0))
      : 0;

    // Create Return request
    const returnRequest = await Return.create({
      order: orderId,
      orderItem: orderItemId,
      product: item.product,
      user: req.user.id,
      seller: item.seller,
      customerType,
      reason,
      description,
      images: images || [],
      refundAmount: item.price * item.quantity,
      chargeMode,
      returnDeliveryCharge
    });

    // Update order item status
    order.orderItems[itemIndex].returnStatus = 'Requested';
    order.orderItems[itemIndex].returnRequest = returnRequest._id;
    await order.save();

    try {
      const cacheService = require('../services/cacheService');
      cacheService.del('analytics:admin:dashboard');
    } catch (_) {}

    try {
      const socketSvc = require('../socket');
      socketSvc.notifyAdminRequest({
        kind: 'return',
        title: 'New Return Request',
        message: `A customer requested a return (${reason || 'no reason given'}).`,
        actionUrl: '/admin/returns',
        metadata: { returnId: String(returnRequest._id), orderId: String(orderId) }
      });
      if (item.seller) {
        socketSvc.notifySellerReturnRequest(item.seller, {
          returnId: String(returnRequest._id),
          orderId: String(orderId),
          reason: reason || '',
          message: `Return requested for ${item.name || 'an item'} (${reason || 'no reason given'}).`
        });
      }
    } catch (_) { /* notification failure must never break the request */ }

    res.status(201).json({
      success: true,
      data: returnRequest
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ success: false, error: 'A return request already exists for this item' });
    }
    next(err);
  }
};

// @desc    Get logged in user's returns
// @route   GET /api/returns/my-returns
// @access  Private (User)
exports.getMyReturns = async (req, res, next) => {
  try {
    const populateOptions = [
      { path: 'product', select: 'name images' },
      { path: 'order', select: 'totalPrice createdAt' }
    ];
    
    const result = await paginate(Return, { user: req.user.id }, req, populateOptions);

    res.status(200).json({
      success: true,
      ...result
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get seller's returns
// @route   GET /api/returns/seller
// @access  Private (Seller)
exports.getSellerReturns = async (req, res, next) => {
  try {
    const populateOptions = [
      { path: 'product', select: 'name images sku price category' },
      { path: 'user', select: 'fullName email phone userType' },
      { path: 'order', select: 'orderNumber shippingAddress orderItems createdAt' },
      { path: 'deliveryBoy', select: 'fullName phone email vehicleType vehicleNumber' }
    ];
    
    const result = await paginate(Return, { seller: req.user.id }, req, populateOptions);

    res.status(200).json({
      success: true,
      ...result
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get delivery boy's assigned returns
// @route   GET /api/returns/delivery
// @access  Private (Delivery)
exports.getDeliveryReturns = async (req, res, next) => {
  try {
    const populateOptions = [
      { path: 'product', select: 'name images' },
      { path: 'user', select: 'fullName email phone' },
      { path: 'seller', select: 'shopName fullName email phone shopAddress' },
      { path: 'order', select: 'shippingAddress createdAt' }
    ];
    
    const result = await paginate(Return, { deliveryBoy: req.user.id }, req, populateOptions);

    res.status(200).json({
      success: true,
      ...result
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get all returns
// @route   GET /api/returns
// @access  Private (Admin)
exports.getAllReturns = async (req, res, next) => {
  try {
    const populateOptions = [
      { path: 'product', select: 'name images' },
      { path: 'user', select: 'fullName email phone mobileNumber' },
      { path: 'seller', select: 'shopName fullName email phone' },
      { path: 'deliveryBoy', select: 'fullName phone email' }
    ];
    
    const result = await paginate(Return, {}, req, populateOptions);

    res.status(200).json({
      success: true,
      ...result
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update return status
// @route   PUT /api/returns/:id/status
// @access  Private (Seller/Admin)
exports.updateReturnStatus = async (req, res, next) => {
  try {
    const { status, comment, dropoffProofImages, inspectionResult } = req.body;
    
    const returnReq = await Return.findById(req.params.id);
    if (!returnReq) {
      return res.status(404).json({ success: false, error: 'Return request not found' });
    }

    // Authorization check
    if (req.user.role === 'seller' && returnReq.seller.toString() !== req.user.id) {
      return res.status(403).json({ success: false, error: 'Not authorized to update this return' });
    }

    if (req.user.role === 'admin') {
      returnReq.adminComment = comment || returnReq.adminComment;
    } else if (req.user.role === 'seller') {
      returnReq.sellerComment = comment || returnReq.sellerComment;
    }

    const previousStatus = returnReq.status;

    // Enforce proper reverse-logistics flow: a return cannot be marked Received/Under Inspection/Completed
    // until it has been Approved AND a delivery partner has completed the return pickup & dropoff.
    if (status === 'Received' || status === 'Under Inspection' || status === 'Completed') {
      if (!['Approved', 'Received', 'Under Inspection', 'Completed'].includes(previousStatus)) {
        return res.status(400).json({
          success: false,
          error: 'Return request must be Approved before it can be inspected or completed.'
        });
      }
      const returnedByPartner = returnReq.deliveryStatus === 'Returned' || ['Received', 'Under Inspection', 'Completed'].includes(previousStatus);
      if (!returnedByPartner) {
        const msg = !returnReq.deliveryBoy || ['None', 'Pending', 'Rejected'].includes(returnReq.deliveryStatus)
          ? 'Cannot process return: waiting for a delivery partner to be assigned and complete pickup.'
          : `Cannot process return yet: delivery partner status is "${returnReq.deliveryStatus}". Wait until the item is returned.`;
        return res.status(400).json({ success: false, error: msg });
      }
    }

    returnReq.status = status;

    if (status === 'Approved' && previousStatus !== 'Approved') {
      returnReq.approvedByRole = req.user.role === 'admin' ? 'admin' : 'seller';
      returnReq.approvedAt = new Date();
    }

    if (status === 'Under Inspection') {
      returnReq.inspection = {
        ...(returnReq.inspection?.toObject ? returnReq.inspection.toObject() : (returnReq.inspection || {})),
        status: 'Pending',
        notes: comment || returnReq.inspection?.notes || '',
        sentAt: returnReq.inspection?.sentAt || new Date()
      };
    }

    if (status === 'Completed') {
      if (dropoffProofImages) {
        returnReq.dropoffProofImages = dropoffProofImages;
      }
      if (previousStatus === 'Under Inspection' || inspectionResult) {
        returnReq.inspection = {
          ...(returnReq.inspection?.toObject ? returnReq.inspection.toObject() : (returnReq.inspection || {})),
          status: inspectionResult === 'Failed' ? 'Failed' : 'Passed',
          notes: comment || returnReq.inspection?.notes || '',
          images: dropoffProofImages || returnReq.inspection?.images || [],
          completedAt: new Date()
        };
      }
    }

    if (status === 'Rejected' && previousStatus === 'Under Inspection') {
      returnReq.inspection = {
        ...(returnReq.inspection?.toObject ? returnReq.inspection.toObject() : (returnReq.inspection || {})),
        status: 'Failed',
        notes: comment || returnReq.inspection?.notes || 'Failed seller inspection',
        images: dropoffProofImages || returnReq.inspection?.images || [],
        completedAt: new Date()
      };
    }

    // Retrieve original order
    const order = await Order.findById(returnReq.order);
    const itemIndex = order.orderItems.findIndex(item => item._id.toString() === returnReq.orderItem.toString());
    
    if (itemIndex !== -1) {
      order.orderItems[itemIndex].returnStatus = status;
      await order.save();
    }

    // Process Refund & Stock Restore ONLY once when transitioning into Received or Completed
    if ((status === 'Received' || status === 'Completed') && previousStatus !== 'Received' && previousStatus !== 'Completed') {
      // 1. Process Refund
      if (returnReq.refundStatus === 'Pending') {
        if (order.paymentMethod === 'COD' || order.paymentMethod === 'Wallet' || !order.paymentResult?.id) {
          // COD or Wallet payments do not go through Razorpay.
          // Refund is processed by crediting their Wallet directly (logged below).
          returnReq.refundStatus = 'Processed';
          console.log(`[FINTECH] COD/Wallet order return - skipping Razorpay API, marked refund processed directly.`);
        } else {
          try {
            const refundRes = await processRefund(
              order.paymentResult.id, 
              returnReq.refundAmount, 
              returnReq._id
            );
            returnReq.refundStatus = 'Processed';
          } catch (error) {
            console.error('Refund processing error:', error);
            returnReq.refundStatus = 'Failed';
          }
        }
      }

      // 2. Restore Stock
      if (itemIndex !== -1) {
        const inventoryService = require('../services/inventoryService');
        await inventoryService.returnStock(returnReq.product, order.orderItems[itemIndex].quantity, null, order.orderItems[itemIndex].variantId);
      }

      // 3. Process Wallet Refund Deduction, Customer Wallet Credit & Tax Rollback Log
      try {
        const walletService = require('../services/walletService');
        await walletService.recordRefundDeduction(order, returnReq.refundAmount);

        const refundIdempotencyKey = `refund_credit_${returnReq._id}`;
        await walletService.creditUserWallet(
          returnReq.user,
          returnReq.refundAmount,
          'refund_credit',
          `Refund for returned items in Order ${order._id}`,
          returnReq._id,
          refundIdempotencyKey
        );

        if (itemIndex !== -1) {
          const taxService = require('../services/taxService');
          await taxService.processRefundTax(order, [{
            product: returnReq.product,
            quantity: order.orderItems[itemIndex].quantity
          }]);
        }

        // Update overall order status & refund indicators
        const allReturned = order.orderItems.every(
          i => i.returnStatus === 'Received' || i.returnStatus === 'Completed' || i._id.toString() === returnReq.orderItem.toString()
        );
        if (allReturned) {
          order.status = 'Returned';
        }
        order.paymentStatus = 'refunded';
        order.refundStatus = (order.paymentMethod === 'COD' || order.paymentMethod === 'Wallet' || !order.paymentResult?.id)
          ? 'Refunded to Wallet'
          : 'Refunded to Source';
        order.refundAmount = (order.refundAmount || 0) + returnReq.refundAmount;
        await order.save();

        try {
          const isWalletRefund = order.paymentMethod === 'COD' || order.paymentMethod === 'Wallet' || !order.paymentResult?.id;
          const formattedAmount = Number(returnReq.refundAmount || 0).toLocaleString('en-IN');
          require('../socket').notifyUserOrderStatus(returnReq.user, {
            orderId: String(order._id),
            status: order.status,
            refundAmount: returnReq.refundAmount,
            message: `Refund of ₹${formattedAmount} has been credited to your ${isWalletRefund ? 'Riddha Wallet' : 'original payment method'} for Order #${String(order._id).slice(-8).toUpperCase()}.`
          });
        } catch (notifyErr) {
          console.error('Failed to send refund notification:', notifyErr.message);
        }
      } catch (refundErr) {
        console.error('Failed to log wallet refund operations:', refundErr.message);
      }
    }

    await returnReq.save();

    // Trigger reverse logistics dispatch when Approved
    if (status === 'Approved' && returnReq.deliveryStatus === 'None') {
      try {
        const { broadcastNewReturn } = require('./dispatchController');
        await broadcastNewReturn(returnReq._id);
      } catch (dispatchErr) {
        console.error('Failed to dispatch return:', dispatchErr.message);
      }
    }

    // Queue Refund Confirmation Email (only on initial transition into Received/Completed)
    if ((status === 'Received' || status === 'Completed') && previousStatus !== 'Received' && previousStatus !== 'Completed') {
      try {
        const User = require('../models/User');
        const customer = await User.findById(returnReq.user);
        if (customer && customer.email) {
          const emailService = require('../services/emailService');
          await emailService.queueEmail(customer.email, 'Refund Processed - Riddha Mart', 'refund', {
            order,
            refundAmount: returnReq.refundAmount
          });
        }
      } catch (emailErr) {
        console.error('Failed to queue refund email:', emailErr.message);
      }
    }

    try {
      const cacheService = require('../services/cacheService');
      cacheService.del('analytics:admin:dashboard');
    } catch (_) {}

    res.status(200).json({
      success: true,
      data: returnReq
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Trigger auto-assignment for a return
// @route   POST /api/returns/:id/auto-assign
// @access  Private (Admin)
exports.autoAssignReturn = async (req, res, next) => {
  try {
    const returnReq = await Return.findById(req.params.id);
    if (!returnReq) {
      return res.status(404).json({ success: false, error: 'Return request not found' });
    }

    if (returnReq.deliveryBoy) {
      return res.status(400).json({ success: false, error: 'A delivery partner is already assigned to this return.' });
    }

    if (returnReq.status !== 'Approved') {
      return res.status(400).json({ success: false, error: 'Return must be approved before assigning a delivery partner.' });
    }

    const { broadcastNewReturn } = require('./dispatchController');
    await broadcastNewReturn(returnReq._id);

    res.status(200).json({ success: true, message: 'Auto-assignment triggered successfully. Searching for nearby partners...' });
  } catch (err) {
    next(err);
  }
};
