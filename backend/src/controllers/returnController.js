const Return = require('../models/Return');
const Order = require('../models/Order');
const Product = require('../models/Product');
const { processRefund } = require('../utils/paymentGateway');
const paginate = require('../utils/paginate');
const {
  generateReturnNumber,
  generateInspectionCaseNumber,
  generateReplacementNumber,
  generateReplacementOrderNumber,
  generateDisputeNumber,
  generateChargeReceiptNumber
} = require('../utils/documentSequence');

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

    const returnNumber = await generateReturnNumber();

    // Create Return request
    const returnRequest = await Return.create({
      returnNumber,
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
      returnDeliveryCharge,
      charges: {
        shipping: returnDeliveryCharge,
        inspection: 0,
        restocking: 0,
        other: 0,
        total: returnDeliveryCharge,
        status: 'Pending'
      }
    });

    // Update order item status
    order.orderItems[itemIndex].returnStatus = 'Requested';
    order.orderItems[itemIndex].returnRequest = returnRequest._id;
    await order.save();

    try {
      const socketSvc = require('../socket');
      const retLabel = returnReq.returnNumber || `RET-${String(returnReq._id).slice(-4).toUpperCase()}`;
      const insp = returnReq.inspection || {};
      const hasScheduleUpdate =
        inspectionMode !== undefined || inspectionDate !== undefined || inspectionTime !== undefined;
      const statusChanged = status && status !== previousStatus;

      if (statusChanged || hasScheduleUpdate) {
        let userMsg = `Your return request ${retLabel} status is now ${returnReq.status}.`;
        if (returnReq.status === 'Under Inspection' && (insp.mode || insp.scheduledDate)) {
          const modeTxt = insp.mode ? `${insp.mode} ` : '';
          const dateTxt = insp.scheduledDate ? ` on ${insp.scheduledDate}` : '';
          const timeTxt = insp.scheduledTime ? ` at ${insp.scheduledTime}` : '';
          const personTxt = insp.assignedTo ? ` (Inspector: ${insp.assignedTo})` : '';
          userMsg = `${modeTxt}inspection for return ${retLabel} is scheduled${dateTxt}${timeTxt}${personTxt}.`;
        }
        socketSvc.notifyUserOrderStatus(returnReq.user, {
          orderId: String(returnReq.order),
          returnId: String(returnReq._id),
          returnStatus: returnReq.status,
          inspectionMode: insp.mode || '',
          inspectionDate: insp.scheduledDate || '',
          inspectionTime: insp.scheduledTime || '',
          message: userMsg,
        });
      }

      if (req.user.role === 'seller' && (returnReq.status === 'Under Inspection' || hasScheduleUpdate)) {
        const modeTxt = insp.mode || 'Inspection';
        const dateTxt = insp.scheduledDate ? ` on ${insp.scheduledDate}` : '';
        const timeTxt = insp.scheduledTime ? ` at ${insp.scheduledTime}` : '';
        const personTxt = insp.assignedTo ? ` • Inspector: ${insp.assignedTo}` : '';
        socketSvc.notifyAdminRequest({
          kind: 'return',
          title: 'Return Inspection Updated',
          message: `Seller scheduled ${modeTxt} for ${retLabel}${dateTxt}${timeTxt}${personTxt}.`,
          actionUrl: '/admin/returns/inspection',
          metadata: {
            returnId: String(returnReq._id),
            orderId: String(returnReq.order),
            inspectionMode: insp.mode || '',
            inspectionDate: insp.scheduledDate || '',
            inspectionTime: insp.scheduledTime || '',
            assignedTo: insp.assignedTo || '',
          },
        });
      }
    } catch (notifyErr) {
      console.error('Failed to send return status/inspection notification:', notifyErr.message);
    }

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
      { path: 'product', select: 'name images sku price' },
      { path: 'replacement.product', select: 'name images sku price' },
      { path: 'order', select: 'totalPrice createdAt orderNumber' }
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
      { path: 'replacement.product', select: 'name images sku price' },
      { path: 'user', select: 'fullName email phone userType' },
      { path: 'order', select: 'orderNumber paymentMethod shippingAddress orderItems createdAt' },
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
      { path: 'product', select: 'name images sku price sellerType' },
      { path: 'replacement.product', select: 'name images sku price' },
      { path: 'order', select: 'orderNumber sellerType shippingAddress createdAt' },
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
    const {
      status,
      comment,
      dropoffProofImages,
      inspectionResult,
      inspectionStatus,
      inspectionImages,
      inspectionVideo,
      assignedTo,
      condition,
      decision,
      inspectionMode,
      inspectionDate,
      inspectionTime,
    } = req.body;
    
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

    // Enforce proper reverse-logistics flow for post-delivery actions:
    // - Pre-approval inspection (Pending -> Under Inspection) is allowed before approval/pickup.
    // - Marking as Received by Seller/Admin (when partner is assigned or by Admin) confirms arrival and syncs deliveryStatus -> 'Returned'.
    // - Completed / post-delivery Under Inspection require Approved + Returned deliveryStatus (or already Received/Under Inspection).
    const isPreApprovalInspection = status === 'Under Inspection' && previousStatus === 'Pending';
    const isConfirmingReceipt =
      status === 'Received' &&
      previousStatus === 'Approved' &&
      (Boolean(returnReq.deliveryBoy) || req.user.role === 'admin');

    if (!isPreApprovalInspection && !isConfirmingReceipt && (status === 'Received' || status === 'Under Inspection' || status === 'Completed')) {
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

    if (isConfirmingReceipt) {
      if (returnReq.deliveryStatus !== 'Returned') {
        returnReq.deliveryStatus = 'Returned';
      }
      if (!returnReq.receivedAt) {
        returnReq.receivedAt = new Date();
      }
    }

    returnReq.status = status;

    if (status === 'Approved' && previousStatus !== 'Approved') {
      returnReq.approvedByRole = req.user.role === 'admin' ? 'admin' : 'seller';
      returnReq.approvedAt = new Date();
      if (previousStatus === 'Under Inspection') {
        const existingInsp = returnReq.inspection?.toObject
          ? returnReq.inspection.toObject()
          : (returnReq.inspection || {});
        returnReq.inspection = {
          ...existingInsp,
          status: 'Passed',
          notes: comment || existingInsp.notes || 'Approved after team inspection',
          images: inspectionImages || existingInsp.images || [],
          video: inspectionVideo !== undefined ? inspectionVideo : (existingInsp.video || null),
          assignedTo: assignedTo !== undefined ? assignedTo : (existingInsp.assignedTo || ''),
          mode: inspectionMode !== undefined ? inspectionMode : (existingInsp.mode || ''),
          scheduledDate: inspectionDate !== undefined ? inspectionDate : (existingInsp.scheduledDate || ''),
          scheduledTime: inspectionTime !== undefined ? inspectionTime : (existingInsp.scheduledTime || ''),
          condition: condition !== undefined ? condition : (existingInsp.condition || ''),
          decision: decision !== undefined ? decision : (existingInsp.decision || 'Refund'),
          completedAt: new Date()
        };
      }
      if (decision === 'Replacement' && (!returnReq.replacement || returnReq.replacement.status === 'None')) {
        returnReq.replacement = {
          replacementId: await generateReplacementNumber(),
          replacementOrderNumber: await generateReplacementOrderNumber(),
          product: returnReq.product,
          status: 'Approved',
          notes: comment || 'Created from team inspection',
          createdAt: new Date()
        };
      }
    }

    if (status === 'Under Inspection') {
      if (!returnReq.inspectionCaseNumber) {
        returnReq.inspectionCaseNumber = await generateInspectionCaseNumber();
      }
      const existingInsp = returnReq.inspection?.toObject
        ? returnReq.inspection.toObject()
        : (returnReq.inspection || {});
      returnReq.inspection = {
        ...existingInsp,
        status: inspectionStatus || (existingInsp.status === 'In Progress' ? 'In Progress' : 'Pending'),
        notes: comment !== undefined ? comment : (existingInsp.notes || ''),
        images: inspectionImages !== undefined ? inspectionImages : (existingInsp.images || []),
        video: inspectionVideo !== undefined ? inspectionVideo : (existingInsp.video || null),
        assignedTo: assignedTo !== undefined ? assignedTo : (existingInsp.assignedTo || ''),
        mode: inspectionMode !== undefined ? inspectionMode : (existingInsp.mode || ''),
        scheduledDate: inspectionDate !== undefined ? inspectionDate : (existingInsp.scheduledDate || ''),
        scheduledTime: inspectionTime !== undefined ? inspectionTime : (existingInsp.scheduledTime || ''),
        condition: condition !== undefined ? condition : (existingInsp.condition || ''),
        decision: decision !== undefined ? decision : (existingInsp.decision || ''),
        sentAt: existingInsp.sentAt || new Date()
      };
    }

    if (status === 'Completed') {
      if (dropoffProofImages) {
        returnReq.dropoffProofImages = dropoffProofImages;
      }
      if (previousStatus === 'Under Inspection' || inspectionResult || inspectionImages || inspectionVideo) {
        const existingInsp = returnReq.inspection?.toObject
          ? returnReq.inspection.toObject()
          : (returnReq.inspection || {});
        returnReq.inspection = {
          ...existingInsp,
          status: inspectionResult === 'Failed' ? 'Failed' : 'Passed',
          notes: comment || existingInsp.notes || '',
          images: inspectionImages || dropoffProofImages || existingInsp.images || [],
          video: inspectionVideo !== undefined ? inspectionVideo : (existingInsp.video || null),
          assignedTo: assignedTo !== undefined ? assignedTo : (existingInsp.assignedTo || ''),
          mode: inspectionMode !== undefined ? inspectionMode : (existingInsp.mode || ''),
          scheduledDate: inspectionDate !== undefined ? inspectionDate : (existingInsp.scheduledDate || ''),
          scheduledTime: inspectionTime !== undefined ? inspectionTime : (existingInsp.scheduledTime || ''),
          condition: condition !== undefined ? condition : (existingInsp.condition || ''),
          decision: decision !== undefined ? decision : (existingInsp.decision || 'Refund'),
          completedAt: new Date()
        };
      }
      if (decision === 'Replacement' && (!returnReq.replacement || returnReq.replacement.status === 'None')) {
        returnReq.replacement = {
          replacementId: await generateReplacementNumber(),
          replacementOrderNumber: await generateReplacementOrderNumber(),
          product: returnReq.product,
          status: 'Approved',
          notes: comment || 'Created from team inspection',
          createdAt: new Date()
        };
      }
    }

    if (status === 'Rejected' && previousStatus === 'Under Inspection') {
      const existingInsp = returnReq.inspection?.toObject
        ? returnReq.inspection.toObject()
        : (returnReq.inspection || {});
      returnReq.inspection = {
        ...existingInsp,
        status: 'Failed',
        notes: comment || existingInsp.notes || 'Failed seller inspection',
        images: inspectionImages || dropoffProofImages || existingInsp.images || [],
        video: inspectionVideo !== undefined ? inspectionVideo : (existingInsp.video || null),
        assignedTo: assignedTo !== undefined ? assignedTo : (existingInsp.assignedTo || ''),
        mode: inspectionMode !== undefined ? inspectionMode : (existingInsp.mode || ''),
        scheduledDate: inspectionDate !== undefined ? inspectionDate : (existingInsp.scheduledDate || ''),
        scheduledTime: inspectionTime !== undefined ? inspectionTime : (existingInsp.scheduledTime || ''),
        condition: condition !== undefined ? condition : (existingInsp.condition || ''),
        decision: decision !== undefined ? decision : 'Reject',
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
    // (Skip monetary refund if resolved via Replacement)
    const isReplacementResolution = decision === 'Replacement' || returnReq.inspection?.decision === 'Replacement' || (returnReq.replacement && returnReq.replacement.status !== 'None');
    if ((status === 'Received' || status === 'Completed') && previousStatus !== 'Received' && previousStatus !== 'Completed') {
      // 1. Process Refund
      if (!isReplacementResolution && returnReq.refundStatus === 'Pending') {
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
      if (!isReplacementResolution) {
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
      const socketSvc = require('../socket');
      const retLabel = returnReq.returnNumber || `RET-${String(returnReq._id).slice(-4).toUpperCase()}`;
      const insp = returnReq.inspection || {};
      const hasScheduleUpdate =
        inspectionMode !== undefined || inspectionDate !== undefined || inspectionTime !== undefined;
      const statusChanged = status && status !== previousStatus;

      if (statusChanged || hasScheduleUpdate) {
        let userMsg = `Your return request ${retLabel} status is now ${returnReq.status}.`;
        if (returnReq.status === 'Under Inspection' && (insp.mode || insp.scheduledDate)) {
          const modeTxt = insp.mode ? `${insp.mode} ` : '';
          const dateTxt = insp.scheduledDate ? ` on ${insp.scheduledDate}` : '';
          const timeTxt = insp.scheduledTime ? ` at ${insp.scheduledTime}` : '';
          const personTxt = insp.assignedTo ? ` (Inspector: ${insp.assignedTo})` : '';
          userMsg = `${modeTxt}inspection for return ${retLabel} is scheduled${dateTxt}${timeTxt}${personTxt}.`;
        }
        socketSvc.notifyUserOrderStatus(returnReq.user, {
          orderId: String(returnReq.order),
          returnId: String(returnReq._id),
          returnStatus: returnReq.status,
          inspectionMode: insp.mode || '',
          inspectionDate: insp.scheduledDate || '',
          inspectionTime: insp.scheduledTime || '',
          message: userMsg,
        });
      }

      if (req.user.role === 'seller' && (returnReq.status === 'Under Inspection' || hasScheduleUpdate)) {
        const modeTxt = insp.mode || 'Inspection';
        const dateTxt = insp.scheduledDate ? ` on ${insp.scheduledDate}` : '';
        const timeTxt = insp.scheduledTime ? ` at ${insp.scheduledTime}` : '';
        const personTxt = insp.assignedTo ? ` • Inspector: ${insp.assignedTo}` : '';
        socketSvc.notifyAdminRequest({
          kind: 'return',
          title: 'Return Inspection Updated',
          message: `Seller scheduled ${modeTxt} for ${retLabel}${dateTxt}${timeTxt}${personTxt}.`,
          actionUrl: '/admin/returns/inspection',
          metadata: {
            returnId: String(returnReq._id),
            orderId: String(returnReq.order),
            inspectionMode: insp.mode || '',
            inspectionDate: insp.scheduledDate || '',
            inspectionTime: insp.scheduledTime || '',
            assignedTo: insp.assignedTo || '',
          },
        });
      }
    } catch (notifyErr) {
      console.error('Failed to send return status/inspection notification:', notifyErr.message);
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

// @desc    Manually assign a delivery partner (or courier) to a return pickup
// @route   PUT /api/returns/:id/assign-delivery
// @access  Private (Admin/Seller)
exports.assignReturnDelivery = async (req, res, next) => {
  try {
    const { deliveryBoyId, courierName, trackingNumber } = req.body;
    const returnReq = await Return.findById(req.params.id);
    if (!returnReq) {
      return res.status(404).json({ success: false, error: 'Return request not found' });
    }

    if (req.user.role === 'seller' && returnReq.seller.toString() !== req.user.id) {
      return res.status(403).json({ success: false, error: 'Not authorized to assign delivery for this return' });
    }

    if (deliveryBoyId) {
      const Delivery = require('../models/Delivery');
      const partner = await Delivery.findById(deliveryBoyId);
      if (!partner) {
        return res.status(404).json({ success: false, error: 'Delivery partner not found' });
      }
      returnReq.deliveryBoy = partner._id;
      returnReq.deliveryStatus = 'Accepted';
      if (!returnReq.courierName) {
        returnReq.courierName = `${partner.fullName} (Partner)`;
      }
    }

    if (courierName !== undefined && courierName.trim()) {
      returnReq.courierName = courierName.trim();
    }
    if (trackingNumber !== undefined && trackingNumber.trim()) {
      returnReq.trackingNumber = trackingNumber.trim();
    } else if (!returnReq.trackingNumber) {
      returnReq.trackingNumber = `TRK-${String(returnReq._id).slice(-8).toUpperCase()}`;
    }

    if (!returnReq.pickupDate) {
      returnReq.pickupDate = new Date();
    }
    if (!returnReq.expectedDeliveryDate) {
      returnReq.expectedDeliveryDate = new Date(Date.now() + 2 * 86400000);
    }

    await returnReq.save();

    res.status(200).json({
      success: true,
      message: 'Delivery partner assigned to return pickup',
      data: returnReq
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Create or update replacement for a return request
// @route   PUT /api/returns/:id/replacement
// @access  Private (Seller/Admin)
exports.updateReplacementStatus = async (req, res, next) => {
  try {
    const { status, courierName, trackingNumber, notes, productId } = req.body;
    const returnReq = await Return.findById(req.params.id);
    if (!returnReq) {
      return res.status(404).json({ success: false, error: 'Return request not found' });
    }

    if (req.user.role === 'seller' && returnReq.seller.toString() !== req.user.id) {
      return res.status(403).json({ success: false, error: 'Not authorized to update this replacement' });
    }

    const existing = returnReq.replacement?.toObject
      ? returnReq.replacement.toObject()
      : (returnReq.replacement || {});

    const nextStatus = status || (existing.status === 'None' || !existing.status ? 'Approved' : existing.status);

    const updated = {
      ...existing,
      replacementId: existing.replacementId || await generateReplacementNumber(),
      replacementOrderNumber: existing.replacementOrderNumber || await generateReplacementOrderNumber(),
      product: productId || existing.product || returnReq.product,
      status: nextStatus,
      courierName: courierName !== undefined ? courierName : (existing.courierName || ''),
      trackingNumber: trackingNumber !== undefined ? trackingNumber : (existing.trackingNumber || ''),
      notes: notes !== undefined ? notes : (existing.notes || ''),
      createdAt: existing.createdAt || new Date(),
    };

    if (nextStatus === 'Shipped' && !updated.shippedAt) {
      updated.shippedAt = new Date();
    }
    if (nextStatus === 'Completed' && !updated.completedAt) {
      updated.completedAt = new Date();
    }
    if (nextStatus === 'Cancelled' && !updated.cancelledAt) {
      updated.cancelledAt = new Date();
    }

    returnReq.replacement = updated;
    await returnReq.save();

    res.status(200).json({
      success: true,
      data: returnReq
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Raise a dispute on a return request
// @route   POST /api/returns/:id/dispute
// @access  Private (User/Seller/Admin)
exports.raiseReturnDispute = async (req, res, next) => {
  try {
    const { type, description, evidenceImages } = req.body;
    const returnReq = await Return.findById(req.params.id);
    if (!returnReq) {
      return res.status(404).json({ success: false, error: 'Return request not found' });
    }

    if (req.user.role === 'seller' && returnReq.seller.toString() !== req.user.id) {
      return res.status(403).json({ success: false, error: 'Not authorized to raise dispute on this return' });
    }
    if (req.user.role === 'user' && returnReq.user.toString() !== req.user.id) {
      return res.status(403).json({ success: false, error: 'Not authorized to raise dispute on this return' });
    }

    const now = new Date();
    const existing = returnReq.dispute?.toObject ? returnReq.dispute.toObject() : (returnReq.dispute || {});
    returnReq.dispute = {
      ...existing,
      disputeId: existing.disputeId || await generateDisputeNumber(),
      type: type || existing.type || 'Other',
      raisedBy: req.user.role === 'seller' ? 'Seller' : 'Customer',
      status: 'Open',
      description: description || existing.description || '',
      evidenceImages: Array.isArray(evidenceImages) ? evidenceImages : (existing.evidenceImages || []),
      raisedAt: existing.raisedAt || now,
      updatedAt: now
    };

    await returnReq.save();
    res.status(200).json({ success: true, data: returnReq });
  } catch (err) {
    next(err);
  }
};

// @desc    Update or resolve a return dispute
// @route   PUT /api/returns/:id/dispute
// @access  Private (Seller/Admin)
exports.updateReturnDispute = async (req, res, next) => {
  try {
    const { status, resolutionNotes, evidenceImages, type, description } = req.body;
    const returnReq = await Return.findById(req.params.id);
    if (!returnReq) {
      return res.status(404).json({ success: false, error: 'Return request not found' });
    }

    if (req.user.role === 'seller' && returnReq.seller.toString() !== req.user.id) {
      return res.status(403).json({ success: false, error: 'Not authorized to update this dispute' });
    }

    const now = new Date();
    const existing = returnReq.dispute?.toObject ? returnReq.dispute.toObject() : (returnReq.dispute || {});
    const nextStatus = status || (existing.status === 'None' || !existing.status ? 'Under Review' : existing.status);

    const updated = {
      ...existing,
      disputeId: existing.disputeId || await generateDisputeNumber(),
      type: type || existing.type || 'Other',
      raisedBy: existing.raisedBy || (req.user.role === 'seller' ? 'Seller' : 'Customer'),
      status: nextStatus,
      description: description !== undefined ? description : (existing.description || ''),
      evidenceImages: evidenceImages !== undefined ? evidenceImages : (existing.evidenceImages || []),
      resolutionNotes: resolutionNotes !== undefined ? resolutionNotes : (existing.resolutionNotes || ''),
      raisedAt: existing.raisedAt || now,
      updatedAt: now,
    };

    if ((nextStatus === 'Resolved' || nextStatus === 'Rejected') && !updated.resolvedAt) {
      updated.resolvedAt = now;
    }

    returnReq.dispute = updated;
    await returnReq.save();

    res.status(200).json({ success: true, data: returnReq });
  } catch (err) {
    next(err);
  }
};

// @desc    Add or update return charges (Admin) or collect/waive charges (Seller/Admin)
// @route   PUT /api/returns/:id/charges
// @access  Private (Admin/Seller)
exports.updateReturnCharges = async (req, res, next) => {
  try {
    const { shipping, inspection, restocking, other, status, notes } = req.body;
    const returnReq = await Return.findById(req.params.id);
    if (!returnReq) {
      return res.status(404).json({ success: false, error: 'Return request not found' });
    }

    if (req.user.role === 'seller' && returnReq.seller.toString() !== req.user.id) {
      return res.status(403).json({ success: false, error: 'Not authorized to update charges for this return' });
    }

    const existing = returnReq.charges?.toObject
      ? returnReq.charges.toObject()
      : (returnReq.charges || {});

    const now = new Date();

    // Only admin can edit individual charge amounts; seller can collect or waive existing charges
    const nextShipping = req.user.role === 'admin' && shipping !== undefined
      ? Math.max(0, Number(shipping) || 0)
      : Number(existing.shipping ?? returnReq.returnDeliveryCharge ?? 0);
    const nextInspection = req.user.role === 'admin' && inspection !== undefined
      ? Math.max(0, Number(inspection) || 0)
      : Number(existing.inspection || 0);
    const nextRestocking = req.user.role === 'admin' && restocking !== undefined
      ? Math.max(0, Number(restocking) || 0)
      : Number(existing.restocking || 0);
    const nextOther = req.user.role === 'admin' && other !== undefined
      ? Math.max(0, Number(other) || 0)
      : Number(existing.other || 0);

    const nextTotal = Number((nextShipping + nextInspection + nextRestocking + nextOther).toFixed(2));
    const nextStatus = status || existing.status || 'Pending';

    const updated = {
      ...existing,
      shipping: nextShipping,
      inspection: nextInspection,
      restocking: nextRestocking,
      other: nextOther,
      total: nextTotal,
      status: nextStatus,
      notes: notes !== undefined ? notes : (existing.notes || ''),
      updatedByRole: req.user.role === 'admin' ? 'admin' : 'seller',
      updatedAt: now
    };

    if (nextStatus === 'Collected') {
      updated.collectedAt = existing.collectedAt || now;
      if (!updated.receiptNumber) {
        updated.receiptNumber = await generateChargeReceiptNumber();
      }
    } else if (nextStatus === 'Waived') {
      updated.waivedAt = existing.waivedAt || now;
    }

    returnReq.charges = updated;
    returnReq.returnDeliveryCharge = nextShipping;
    returnReq.chargeMode = nextTotal > 0 ? 'paid' : 'free';

    await returnReq.save();

    res.status(200).json({
      success: true,
      data: returnReq
    });
  } catch (err) {
    next(err);
  }
};
