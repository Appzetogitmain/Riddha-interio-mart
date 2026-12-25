const SellerStaff = require('../models/SellerStaff');

// @desc    List the logged-in seller's delivery staff
// @route   GET /api/seller/staff
// @access  Private/Seller
exports.getStaff = async (req, res) => {
  try {
    const staff = await SellerStaff.find({ seller: req.user.id, isActive: true }).sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: staff });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// @desc    Add a delivery staff member for the logged-in seller
// @route   POST /api/seller/staff
// @access  Private/Seller
exports.createStaff = async (req, res) => {
  try {
    const {
      name,
      phone,
      vehicleNumber,
      drivingLicense,
      drivingLicenseImage,
      vehicleTypeId,
      vehicleTypeName,
      maxWeightKg,
      loadingDimensions,
      baseFare,
      baseDistanceKm,
      perKmRate,
      minimumFare
    } = req.body;

    const cleanName = (name || '').trim();
    const cleanPhone = (phone || '').replace(/\D/g, '');
    const cleanVehicleNo = (vehicleNumber || '').replace(/[\s-]/g, '').toUpperCase();
    const cleanDL = (drivingLicense || '').trim().toUpperCase();

    if (!cleanName || !/^[A-Za-z][A-Za-z\s.'-]{1,59}$/.test(cleanName)) {
      return res.status(400).json({
        success: false,
        error: 'Please enter a valid full name (letters only, 2-60 characters)'
      });
    }
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      return res.status(400).json({
        success: false,
        error: 'Please enter a valid 10-digit mobile number starting with 6-9'
      });
    }
    if (cleanVehicleNo && !/^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}$/.test(cleanVehicleNo)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid vehicle number format (e.g. MP09AB1234)'
      });
    }
    if (cleanDL && !/^[A-Z]{2}[0-9]{2}[\s-]?[0-9]{4,11}$/.test(cleanDL)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid driving license format (e.g. MP09 20200012345)'
      });
    }

    let linkedVehicle = null;
    if (vehicleTypeId) {
      const VehicleType = require('../models/VehicleType');
      linkedVehicle = await VehicleType.findById(vehicleTypeId).lean();
    }

    const toOptionalNum = (val) => {
      if (val === '' || val === null || val === undefined) return null;
      const n = Number(val);
      return Number.isFinite(n) && n >= 0 ? n : null;
    };

    const dims = {
      lengthCm: Math.max(0, Number(loadingDimensions?.lengthCm) || linkedVehicle?.loadingDimensions?.lengthCm || 0),
      widthCm: Math.max(0, Number(loadingDimensions?.widthCm) || linkedVehicle?.loadingDimensions?.widthCm || 0),
      heightCm: Math.max(0, Number(loadingDimensions?.heightCm) || linkedVehicle?.loadingDimensions?.heightCm || 0)
    };
    const eff = linkedVehicle?.packingEfficiency || 0.85;
    const computedCbm =
      dims.lengthCm > 0 && dims.widthCm > 0 && dims.heightCm > 0
        ? Number((((dims.lengthCm * dims.widthCm * dims.heightCm) / 1000000) * eff).toFixed(4))
        : (linkedVehicle?.maxVolumeCbm || 0);

    const resolvedMaxWeight = toOptionalNum(maxWeightKg) ?? (linkedVehicle?.maxWeightKg || 0);

    const staff = await SellerStaff.create({
      seller: req.user.id,
      name: cleanName,
      phone: cleanPhone,
      vehicleNumber: cleanVehicleNo,
      vehicleTypeId: linkedVehicle?._id || null,
      vehicleTypeName: (vehicleTypeName || linkedVehicle?.name || '').trim(),
      vehicleCode: (linkedVehicle?.code || '').trim(),
      maxWeightKg: resolvedMaxWeight,
      loadingDimensions: dims,
      maxVolumeCbm: computedCbm,
      baseFare: toOptionalNum(baseFare) ?? (linkedVehicle ? linkedVehicle.baseFare : null),
      baseDistanceKm: toOptionalNum(baseDistanceKm) ?? (linkedVehicle ? linkedVehicle.baseDistanceKm : null),
      perKmRate: toOptionalNum(perKmRate) ?? (linkedVehicle ? linkedVehicle.perKmRate : null),
      minimumFare: toOptionalNum(minimumFare) ?? (linkedVehicle ? linkedVehicle.minimumFare : null),
      drivingLicense: cleanDL,
      drivingLicenseImage: (drivingLicenseImage || '').trim()
    });

    res.status(201).json({ success: true, data: staff });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// @desc    Update a delivery staff member for the logged-in seller
// @route   PUT /api/seller/staff/:id
// @access  Private/Seller
exports.updateStaff = async (req, res) => {
  try {
    const staff = await SellerStaff.findById(req.params.id);
    if (!staff || !staff.isActive) {
      return res.status(404).json({ success: false, error: 'Staff member not found' });
    }
    if (staff.seller.toString() !== req.user.id) {
      return res.status(403).json({ success: false, error: 'Not authorized' });
    }

    const {
      name,
      phone,
      vehicleNumber,
      drivingLicense,
      drivingLicenseImage,
      vehicleTypeId,
      vehicleTypeName,
      maxWeightKg,
      loadingDimensions,
      baseFare,
      baseDistanceKm,
      perKmRate,
      minimumFare
    } = req.body;

    const cleanName = (name ?? staff.name ?? '').trim();
    const cleanPhone = (phone ?? staff.phone ?? '').replace(/\D/g, '');
    const cleanVehicleNo = (vehicleNumber ?? staff.vehicleNumber ?? '').replace(/[\s-]/g, '').toUpperCase();
    const cleanDL = (drivingLicense ?? staff.drivingLicense ?? '').trim().toUpperCase();

    if (!cleanName || !/^[A-Za-z][A-Za-z\s.'-]{1,59}$/.test(cleanName)) {
      return res.status(400).json({
        success: false,
        error: 'Please enter a valid full name (letters only, 2-60 characters)'
      });
    }
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      return res.status(400).json({
        success: false,
        error: 'Please enter a valid 10-digit mobile number starting with 6-9'
      });
    }
    if (cleanVehicleNo && !/^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}$/.test(cleanVehicleNo)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid vehicle number format (e.g. MP09AB1234)'
      });
    }
    if (cleanDL && !/^[A-Z]{2}[0-9]{2}[\s-]?[0-9]{4,11}$/.test(cleanDL)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid driving license format (e.g. MP09 20200012345)'
      });
    }

    let linkedVehicle = null;
    if (vehicleTypeId) {
      const VehicleType = require('../models/VehicleType');
      linkedVehicle = await VehicleType.findById(vehicleTypeId).lean();
    }

    const toOptionalNum = (val) => {
      if (val === '' || val === null || val === undefined) return null;
      const n = Number(val);
      return Number.isFinite(n) && n >= 0 ? n : null;
    };

    const dims = {
      lengthCm: Math.max(0, Number(loadingDimensions?.lengthCm) || linkedVehicle?.loadingDimensions?.lengthCm || 0),
      widthCm: Math.max(0, Number(loadingDimensions?.widthCm) || linkedVehicle?.loadingDimensions?.widthCm || 0),
      heightCm: Math.max(0, Number(loadingDimensions?.heightCm) || linkedVehicle?.loadingDimensions?.heightCm || 0)
    };
    const eff = linkedVehicle?.packingEfficiency || 0.85;
    const computedCbm =
      dims.lengthCm > 0 && dims.widthCm > 0 && dims.heightCm > 0
        ? Number((((dims.lengthCm * dims.widthCm * dims.heightCm) / 1000000) * eff).toFixed(4))
        : (linkedVehicle?.maxVolumeCbm || 0);

    staff.name = cleanName;
    staff.phone = cleanPhone;
    staff.vehicleNumber = cleanVehicleNo;
    staff.drivingLicense = cleanDL;
    if (drivingLicenseImage !== undefined) {
      staff.drivingLicenseImage = String(drivingLicenseImage || '').trim();
    }
    if (vehicleTypeId !== undefined) {
      staff.vehicleTypeId = linkedVehicle?._id || null;
      staff.vehicleTypeName = (vehicleTypeName || linkedVehicle?.name || '').trim();
      staff.vehicleCode = (linkedVehicle?.code || '').trim();
    }
    staff.maxWeightKg = toOptionalNum(maxWeightKg) ?? (linkedVehicle?.maxWeightKg || 0);
    staff.loadingDimensions = dims;
    staff.maxVolumeCbm = computedCbm;
    staff.baseFare = toOptionalNum(baseFare) ?? (linkedVehicle ? linkedVehicle.baseFare : null);
    staff.baseDistanceKm = toOptionalNum(baseDistanceKm) ?? (linkedVehicle ? linkedVehicle.baseDistanceKm : null);
    staff.perKmRate = toOptionalNum(perKmRate) ?? (linkedVehicle ? linkedVehicle.perKmRate : null);
    staff.minimumFare = toOptionalNum(minimumFare) ?? (linkedVehicle ? linkedVehicle.minimumFare : null);

    await staff.save();
    res.status(200).json({ success: true, data: staff });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// @desc    Remove (deactivate) a delivery staff member
// @route   DELETE /api/seller/staff/:id
// @access  Private/Seller
exports.deleteStaff = async (req, res) => {
  try {
    const staff = await SellerStaff.findById(req.params.id);
    if (!staff) {
      return res.status(404).json({ success: false, error: 'Staff member not found' });
    }
    if (staff.seller.toString() !== req.user.id) {
      return res.status(403).json({ success: false, error: 'Not authorized' });
    }

    staff.isActive = false;
    await staff.save();

    res.status(200).json({ success: true, data: {} });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

const haversineKm = (a, b) => {
  if (!a?.latitude || !a?.longitude || !b?.latitude || !b?.longitude) return null;
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLng = ((b.longitude - a.longitude) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.latitude * Math.PI) / 180) *
      Math.cos((b.latitude * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  const dist = Math.round(R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s)) * 100) / 100;
  return dist > 0 ? dist : null;
};

// @desc    Get delivery staff + in-app partners, their assigned orders, distances, payments, returns & wallet details
// @route   GET /api/seller/staff/overview
// @access  Private/Seller
exports.getStaffOverview = async (req, res) => {
  try {
    const sellerId = req.user.id;
    const Order = require('../models/Order');
    const Return = require('../models/Return');
    const Delivery = require('../models/Delivery');
    const DeliveryWallet = require('../models/DeliveryWallet');

    const [staffList, orders, returns, inAppPartners] = await Promise.all([
      SellerStaff.find({ seller: sellerId, isActive: true }).sort({ createdAt: -1 }).lean(),
      Order.find({ seller: sellerId })
        .populate('user', 'fullName phone')
        .populate('deliveryBoy', 'fullName name phone vehicleType vehicleNumber avatar')
        .populate('assignedStaff', 'name phone vehicleNumber drivingLicense')
        .sort({ createdAt: -1 })
        .lean(),
      Return.find({ seller: sellerId })
        .populate('order', 'orderNumber totalPrice')
        .populate('product', 'name')
        .populate('deliveryBoy', 'fullName name phone vehicleNumber')
        .sort({ createdAt: -1 })
        .lean(),
      Delivery.find({ approvalStatus: 'Approved' })
        .select('fullName phone vehicleType vehicleNumber avatar rating city')
        .sort({ fullName: 1 })
        .lean()
    ]);

    const inAppIds = new Set();
    inAppPartners.forEach((p) => inAppIds.add(String(p._id)));
    orders.forEach((o) => {
      if (o.deliveryBoy?._id) inAppIds.add(String(o.deliveryBoy._id));
    });
    returns.forEach((r) => {
      if (r.deliveryBoy?._id) inAppIds.add(String(r.deliveryBoy._id));
    });

    const wallets = inAppIds.size > 0
      ? await DeliveryWallet.find({ deliveryPartner: { $in: Array.from(inAppIds) } }).lean()
      : [];
    const walletMap = new Map(wallets.map((w) => [String(w.deliveryPartner), w]));

    const partnerMap = new Map();

    // Seed seller-managed staff
    staffList.forEach((s) => {
      const key = `staff:${s._id}`;
      partnerMap.set(key, {
        id: String(s._id),
        key,
        type: 'seller-managed',
        name: s.name,
        phone: s.phone,
        vehicleNumber: s.vehicleNumber || '',
        vehicleTypeId: s.vehicleTypeId || null,
        vehicleTypeName: s.vehicleTypeName || '',
        vehicleCode: s.vehicleCode || '',
        maxWeightKg: Number(s.maxWeightKg || 0),
        loadingDimensions: s.loadingDimensions || { lengthCm: 0, widthCm: 0, heightCm: 0 },
        maxVolumeCbm: Number(s.maxVolumeCbm || 0),
        baseFare: s.baseFare ?? null,
        baseDistanceKm: s.baseDistanceKm ?? null,
        perKmRate: s.perKmRate ?? null,
        minimumFare: s.minimumFare ?? null,
        drivingLicense: s.drivingLicense || '',
        rating: 4.9,
        wallet: null,
        orders: [],
        returns: [],
        stats: {
          totalAssigned: 0,
          delivered: 0,
          active: 0,
          returned: 0,
          totalOrderValue: 0,
          totalCodCollected: 0,
          totalOnlinePaid: 0
        }
      });
    });

    // Seed in-app delivery partners
    inAppPartners.forEach((p) => {
      const key = `inapp:${p._id}`;
      const w = walletMap.get(String(p._id));
      const totalEarned = (w?.transactions || [])
        .filter((t) => t.type === 'delivery_fee_credit')
        .reduce((sum, t) => sum + Number(t.amount || 0), 0);

      partnerMap.set(key, {
        id: String(p._id),
        key,
        type: 'in-app',
        name: p.fullName || 'Delivery Partner',
        phone: p.phone || '',
        vehicleType: p.vehicleType || '',
        vehicleNumber: p.vehicleNumber || '',
        city: p.city || '',
        rating: p.rating || 4.9,
        wallet: {
          earningsBalance: Number(w?.earningsBalance || 0),
          codCollectionLiability: Number(w?.codCollectionLiability || 0),
          totalEarned: Math.round(totalEarned * 100) / 100,
          transactions: (w?.transactions || []).slice(-20).reverse()
        },
        orders: [],
        returns: [],
        stats: {
          totalAssigned: 0,
          delivered: 0,
          active: 0,
          returned: 0,
          totalOrderValue: 0,
          totalCodCollected: 0,
          totalOnlinePaid: 0
        }
      });
    });

    const returnsByOrderId = new Map();
    returns.forEach((r) => {
      const oid = String(r.order?._id || r.order || '');
      if (oid) {
        if (!returnsByOrderId.has(oid)) returnsByOrderId.set(oid, []);
        returnsByOrderId.get(oid).push(r);
      }
      if (r.deliveryBoy?._id) {
        const key = `inapp:${r.deliveryBoy._id}`;
        if (partnerMap.has(key)) {
          partnerMap.get(key).returns.push({
            _id: r._id,
            orderNumber: r.order?.orderNumber || String(r.order?._id || '').slice(-6).toUpperCase(),
            productName: r.product?.name || 'Product',
            reason: r.reason,
            status: r.status,
            deliveryStatus: r.deliveryStatus,
            refundAmount: Number(r.refundAmount || 0),
            createdAt: r.createdAt
          });
        }
      }
    });

    // Attach order history to each partner
    orders.forEach((o) => {
      let key = null;
      if (o.assignedStaff?._id) {
        key = `staff:${o.assignedStaff._id}`;
      } else if (o.deliveryBoy?._id) {
        key = `inapp:${o.deliveryBoy._id}`;
      } else if (o.deliveryPartnerDetails?.partnerId) {
        const pid = String(o.deliveryPartnerDetails.partnerId);
        if (partnerMap.has(`staff:${pid}`)) key = `staff:${pid}`;
        else if (partnerMap.has(`inapp:${pid}`)) key = `inapp:${pid}`;
      }

      if (!key) return;
      if (!partnerMap.has(key)) {
        const isStaff = key.startsWith('staff:');
        const w = !isStaff ? walletMap.get(key.replace('inapp:', '')) : null;
        partnerMap.set(key, {
          id: key.split(':')[1],
          key,
          type: isStaff ? 'seller-managed' : 'in-app',
          name: o.deliveryBoy?.fullName || o.assignedStaff?.name || o.deliveryPartnerDetails?.name || 'Partner',
          phone: o.deliveryBoy?.phone || o.assignedStaff?.phone || o.deliveryPartnerDetails?.phone || '',
          vehicleNumber: o.deliveryBoy?.vehicleNumber || o.assignedStaff?.vehicleNumber || o.deliveryPartnerDetails?.vehicleNo || '',
          rating: 4.9,
          wallet: w
            ? {
                earningsBalance: Number(w.earningsBalance || 0),
                codCollectionLiability: Number(w.codCollectionLiability || 0),
                totalEarned: 0,
                transactions: (w.transactions || []).slice(-20).reverse()
              }
            : null,
          orders: [],
          returns: [],
          stats: {
            totalAssigned: 0,
            delivered: 0,
            active: 0,
            returned: 0,
            totalOrderValue: 0,
            totalCodCollected: 0,
            totalOnlinePaid: 0
          }
        });
      }

      const entry = partnerMap.get(key);
      const orderReturns = returnsByOrderId.get(String(o._id)) || [];
      const isReturned = o.status === 'Returned' || orderReturns.length > 0;
      const distanceKm = haversineKm(o.sellerCoordinates, o.shippingCoordinates);

      const orderSummary = {
        _id: o._id,
        orderNumber: o.orderNumber || String(o._id).slice(-6).toUpperCase(),
        customerName: o.user?.fullName || o.shippingAddress?.fullName || 'Customer',
        customerPhone: o.user?.phone || o.shippingAddress?.mobileNumber || '',
        city: o.shippingAddress?.city || '',
        pincode: o.shippingAddress?.pincode || '',
        status: o.status,
        deliveryStatus: o.deliveryStatus || 'Pending',
        deliveryType: o.deliveryType || 'in-app',
        paymentMethod: o.paymentMethod || (o.isPaid ? 'Online' : 'COD'),
        isPaid: Boolean(o.isPaid),
        totalPrice: Number(o.totalPrice || 0),
        distanceKm,
        assignedAt: o.deliveryAssignmentTime || o.createdAt,
        pickupDate: o.deliveryTimeline?.pickedUpAt || o.deliveryPickupTime || null,
        deliveredDate: o.deliveredAt || o.deliveryTimeline?.deliveredAt || null,
        isReturned,
        returnReason: orderReturns[0]?.reason || null
      };

      entry.orders.push(orderSummary);
      entry.stats.totalAssigned += 1;
      entry.stats.totalOrderValue += orderSummary.totalPrice;
      if (o.status === 'Delivered') {
        entry.stats.delivered += 1;
        if (orderSummary.paymentMethod === 'COD') entry.stats.totalCodCollected += orderSummary.totalPrice;
        else entry.stats.totalOnlinePaid += orderSummary.totalPrice;
      } else if (o.status !== 'Cancelled') {
        entry.stats.active += 1;
      }
      if (isReturned) entry.stats.returned += 1;
    });

    const partners = Array.from(partnerMap.values()).sort(
      (a, b) => b.stats.totalAssigned - a.stats.totalAssigned || a.name.localeCompare(b.name)
    );

    res.status(200).json({
      success: true,
      data: {
        partners,
        returnsNeedingAssignment: returns.filter((r) => !r.deliveryBoy && ['Approved', 'Pending'].includes(r.status)),
        summary: {
          totalStaff: staffList.length,
          totalInAppPartners: inAppPartners.length,
          totalAssignedOrders: orders.filter((o) => o.deliveryBoy || o.assignedStaff).length,
          totalReturnedOrders: returns.length
        }
      }
    });
  } catch (err) {
    console.error('getStaffOverview error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
};
