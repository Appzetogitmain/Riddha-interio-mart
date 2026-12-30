const VehicleType = require('../models/VehicleType');
const LogisticsConfig = require('../models/LogisticsConfig');
const Product = require('../models/Product');
const Seller = require('../models/Seller');
const Order = require('../models/Order');
const { seedLogisticsDefaults } = require('../utils/seedLogisticsDefaults');
const { calculateOrderLogistics } = require('../services/logisticsPricingService');
const { buildGoogleMapsUrl } = require('../services/distanceService');

const extractSellerCoords = (seller) => {
  const raw = Array.isArray(seller?.location?.coordinates?.coordinates)
    ? seller.location.coordinates.coordinates
    : seller?.location?.coordinates;
  if (Array.isArray(raw) && raw.length === 2) {
    const [lng, lat] = raw.map(Number);
    const isUntouchedKolkataDefault =
      Math.abs(lng - 88.3639) < 0.0001 &&
      Math.abs(lat - 22.5726) < 0.0001 &&
      Boolean(seller?.shopAddress || seller?.location?.city) &&
      !/kolkata/i.test(`${seller?.shopAddress || ''} ${seller?.location?.city || ''}`);
    if (!isUntouchedKolkataDefault && Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) {
      return { latitude: lat, longitude: lng };
    }
  }
  return null;
};

const getDefaultPlatformOrigin = () => {
  const lat = Number(process.env.DEFAULT_ORIGIN_LAT);
  const lng = Number(process.env.DEFAULT_ORIGIN_LNG);
  const coords = Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)
    ? { latitude: lat, longitude: lng }
    : null;
  const address = process.env.DEFAULT_ORIGIN_ADDRESS || '';
  return { coords, address };
};

// @desc    Estimate delivery vehicle, road distance, Google Maps redirect URL & fare breakdown
// @route   POST /api/logistics/estimate
// @access  Public / Private
exports.estimateDelivery = async (req, res, next) => {
  try {
    const {
      items = [],
      originCoords = null,
      destinationCoords = null,
      originAddress = '',
      destinationAddress = '',
      sellerId = null,
      manualDistanceKm = null,
      deliveryAddOns = {},
      orderSubtotal = 0
    } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, error: 'At least one item is required for logistics estimate.' });
    }

    // Hydrate product docs when only productId + quantity are supplied
    const productIds = items
      .map((i) => i.productId || i.product?._id || i.product)
      .filter(Boolean);

    const products = productIds.length > 0
      ? await Product.find({ _id: { $in: productIds } })
          .select('name weight shippingDimensions dimensions specifications seller')
          .lean()
      : [];
    const productMap = new Map(products.map((p) => [String(p._id), p]));

    const hydratedItems = items.map((i) => {
      const pid = String(i.productId || i.product?._id || i.product || '');
      const prod = productMap.get(pid) || (typeof i.product === 'object' ? i.product : i);
      return {
        product: prod,
        quantity: Number(i.quantity) || 1
      };
    });

    // If caller explicitly supplied originCoords, originAddress, or sellerId (e.g., Admin Simulator), run single estimate
    if (originCoords || originAddress || sellerId) {
      let resolvedOriginCoords = originCoords;
      let resolvedOriginAddress = originAddress;
      if (sellerId) {
        const seller = await Seller.findById(sellerId).select('shopAddress location').lean();
        if (!resolvedOriginCoords) resolvedOriginCoords = extractSellerCoords(seller);
        if (!resolvedOriginAddress && seller?.shopAddress) resolvedOriginAddress = seller.shopAddress;
      }

      const estimate = await calculateOrderLogistics({
        items: hydratedItems,
        originCoords: resolvedOriginCoords,
        destinationCoords,
        originAddress: resolvedOriginAddress,
        destinationAddress,
        manualDistanceKm,
        deliveryAddOns,
        orderSubtotal: Number(orderSubtotal) || 0
      });

      return res.status(200).json({ success: true, data: estimate });
    }

    // Group cart items by seller to mirror createOrder's per-seller logistics calculation
    const groupsMap = new Map();
    for (const entry of hydratedItems) {
      const key = entry.product?.seller ? String(entry.product.seller) : 'platform';
      if (!groupsMap.has(key)) groupsMap.set(key, []);
      groupsMap.get(key).push(entry);
    }

    const sellerIds = [...groupsMap.keys()].filter((k) => k !== 'platform');
    const sellers = sellerIds.length > 0
      ? await Seller.find({ _id: { $in: sellerIds } }).select('shopAddress location').lean()
      : [];
    const sellerMap = new Map(sellers.map((s) => [String(s._id), s]));
    const defaultOrigin = getDefaultPlatformOrigin();

    const groupKeys = [...groupsMap.keys()];
    const groupEstimates = await Promise.all(
      groupKeys.map(async (key) => {
        const seller = key !== 'platform' ? sellerMap.get(key) : null;
        const resolvedOriginCoords = extractSellerCoords(seller) || (key === 'platform' ? defaultOrigin.coords : null);
        const resolvedOriginAddress = seller?.shopAddress || (key === 'platform' ? defaultOrigin.address : '');

        const est = await calculateOrderLogistics({
          items: groupsMap.get(key),
          originCoords: resolvedOriginCoords,
          destinationCoords,
          originAddress: resolvedOriginAddress,
          destinationAddress,
          manualDistanceKm,
          deliveryAddOns,
          orderSubtotal: groupKeys.length === 1 ? (Number(orderSubtotal) || 0) : 0
        });
        return { sellerId: key, ...est };
      })
    );

    if (groupEstimates.length === 1) {
      const { sellerId: _sid, ...singleEstimate } = groupEstimates[0];
      return res.status(200).json({ success: true, data: singleEstimate });
    }

    // Combine multi-seller estimates into a unified response
    const sumBreakdownField = (field) =>
      Number(groupEstimates.reduce((acc, g) => acc + (Number(g.breakdown?.[field]) || 0), 0).toFixed(2));

    const combined = {
      ...groupEstimates[0],
      requiresManualQuote: groupEstimates.some((g) => g.requiresManualQuote),
      totalWeightKg: Number(groupEstimates.reduce((acc, g) => acc + (Number(g.totalWeightKg) || 0), 0).toFixed(2)),
      totalVolumeCbm: Number(groupEstimates.reduce((acc, g) => acc + (Number(g.totalVolumeCbm) || 0), 0).toFixed(4)),
      distanceKm: Number(groupEstimates.reduce((acc, g) => acc + (Number(g.distanceKm) || 0), 0).toFixed(2)),
      breakdown: {
        baseFare: sumBreakdownField('baseFare'),
        distanceCharge: sumBreakdownField('distanceCharge'),
        loadingUnloadingCharge: sumBreakdownField('loadingUnloadingCharge'),
        labourCharge: sumBreakdownField('labourCharge'),
        floorDeliveryCharge: sumBreakdownField('floorDeliveryCharge'),
        tollParkingCharge: sumBreakdownField('tollParkingCharge'),
        specialHandlingCharge: sumBreakdownField('specialHandlingCharge'),
        totalDeliveryCharge: sumBreakdownField('totalDeliveryCharge')
      },
      driverPayout: Number(groupEstimates.reduce((acc, g) => acc + (Number(g.driverPayout) || 0), 0).toFixed(2)),
      sellerEstimates: groupEstimates
    };

    res.status(200).json({ success: true, data: combined });
  } catch (err) {
    next(err);
  }
};

// @desc    Get Google Maps redirect URL for an order or coordinates
// @route   GET /api/logistics/maps-link/:orderId
// @access  Private
exports.getOrderGoogleMapsLink = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.orderId)
      .select('sellerCoordinates shippingCoordinates shippingAddress')
      .lean();
    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }

    const destAddr = [
      order.shippingAddress?.fullAddress,
      order.shippingAddress?.city,
      order.shippingAddress?.pincode
    ].filter(Boolean).join(', ');

    const googleMapsUrl = buildGoogleMapsUrl({
      originCoords: order.sellerCoordinates,
      destinationCoords: order.shippingCoordinates,
      destinationAddress: destAddr
    });

    res.status(200).json({ success: true, data: { googleMapsUrl } });
  } catch (err) {
    next(err);
  }
};

// @desc    List vehicle types (all for Admin, active-only for others)
// @route   GET /api/logistics/vehicles
// @access  Public / Admin
exports.getVehicleTypes = async (req, res, next) => {
  try {
    await seedLogisticsDefaults();
    const includeInactive = req.user?.role === 'admin' && req.query.all === 'true';
    const filter = includeInactive ? {} : { isActive: true };
    const vehicles = await VehicleType.find(filter).sort({ sortOrder: 1, maxWeightKg: 1 }).lean();
    res.status(200).json({ success: true, data: vehicles });
  } catch (err) {
    next(err);
  }
};

// @desc    Create a vehicle type
// @route   POST /api/logistics/vehicles
// @access  Private/Admin
exports.createVehicleType = async (req, res, next) => {
  try {
    const vehicle = await VehicleType.create(req.body);
    res.status(201).json({ success: true, data: vehicle });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ success: false, error: 'A vehicle with that name or code already exists.' });
    }
    next(err);
  }
};

// @desc    Update a vehicle type
// @route   PUT /api/logistics/vehicles/:id
// @access  Private/Admin
exports.updateVehicleType = async (req, res, next) => {
  try {
    const vehicle = await VehicleType.findById(req.params.id);
    if (!vehicle) {
      return res.status(404).json({ success: false, error: 'Vehicle type not found' });
    }

    Object.assign(vehicle, req.body);
    await vehicle.save();
    res.status(200).json({ success: true, data: vehicle });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ success: false, error: 'A vehicle with that name or code already exists.' });
    }
    next(err);
  }
};

// @desc    Delete a vehicle type
// @route   DELETE /api/logistics/vehicles/:id
// @access  Private/Admin
exports.deleteVehicleType = async (req, res, next) => {
  try {
    const vehicle = await VehicleType.findByIdAndDelete(req.params.id);
    if (!vehicle) {
      return res.status(404).json({ success: false, error: 'Vehicle type not found' });
    }
    res.status(200).json({ success: true, data: {} });
  } catch (err) {
    next(err);
  }
};

// @desc    Get logistics config (additional charges & rules)
// @route   GET /api/logistics/config
// @access  Public / Private
exports.getLogisticsConfig = async (req, res, next) => {
  try {
    await seedLogisticsDefaults();
    const config = await LogisticsConfig.getSingleton();
    res.status(200).json({ success: true, data: config });
  } catch (err) {
    next(err);
  }
};

// @desc    Update logistics config
// @route   PUT /api/logistics/config
// @access  Private/Admin
exports.updateLogisticsConfig = async (req, res, next) => {
  try {
    const config = await LogisticsConfig.getSingleton();
    const allowedFields = [
      'isDynamicPricingEnabled',
      'loadingUnloading',
      'labour',
      'floorDelivery',
      'tollAndParking',
      'specialHandling',
      'distanceConfig',
      'manualQuoteEnabled',
      'freeDeliveryOrderValueThreshold',
      'freeDeliveryMaxWeightKg'
    ];
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        config[key] = req.body[key];
      }
    }
    await config.save();
    res.status(200).json({ success: true, data: config });
  } catch (err) {
    next(err);
  }
};

// @desc    Set manual freight quotation for an oversized order
// @route   PUT /api/logistics/orders/:orderId/manual-quote
// @access  Private/Admin
exports.setManualLogisticsQuote = async (req, res, next) => {
  try {
    const { quoteAmount, notes = '', vehicleTypeId = null } = req.body;
    const amount = Number(quoteAmount);
    if (!Number.isFinite(amount) || amount < 0) {
      return res.status(400).json({ success: false, error: 'Valid non-negative quoteAmount is required.' });
    }

    const order = await Order.findById(req.params.orderId);
    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }

    order.logistics = order.logistics || {};
    order.logistics.manualQuoteStatus = 'quoted';
    order.logistics.manualQuoteAmount = amount;
    order.logistics.manualQuoteNotes = notes;
    order.logistics.quotedAt = new Date();
    if (vehicleTypeId) {
      const vt = await VehicleType.findById(vehicleTypeId).lean();
      if (vt) {
        order.logistics.vehicleTypeId = vt._id;
        order.logistics.selectedVehicle = {
          name: vt.name,
          code: vt.code,
          maxWeightKg: vt.maxWeightKg,
          maxVolumeCbm: vt.maxVolumeCbm
        };
      }
    }

    // Update order shippingPrice & totalPrice
    const previousShipping = Number(order.shippingPrice) || 0;
    order.shippingPrice = amount;
    if (order.pricingBreakdown) {
      order.pricingBreakdown.shippingPrice = amount;
      order.pricingBreakdown.totalPrice = Number(((order.totalPrice - previousShipping) + amount).toFixed(2));
    }
    order.totalPrice = Number(((order.totalPrice - previousShipping) + amount).toFixed(2));

    await order.save();
    res.status(200).json({ success: true, data: order });
  } catch (err) {
    next(err);
  }
};
