const VehicleType = require('../models/VehicleType');
const LogisticsConfig = require('../models/LogisticsConfig');
const { seedLogisticsDefaults } = require('../utils/seedLogisticsDefaults');
const { calculateRoadDistance } = require('./distanceService');

const round2 = (n) => Number((Number(n) || 0).toFixed(2));

const LENGTH_UNIT_TO_CM = {
  mm: 0.1,
  cm: 1,
  in: 2.54,
  inch: 2.54,
  inches: 2.54,
  ft: 30.48,
  feet: 30.48,
  m: 100,
  mtr: 100,
  mtrs: 100,
  meter: 100,
  meters: 100
};

const WEIGHT_UNIT_TO_KG = {
  g: 0.001,
  gm: 0.001,
  gms: 0.001,
  gram: 0.001,
  grams: 0.001,
  kg: 1,
  kgs: 1,
  lb: 0.453592,
  lbs: 0.453592
};

function convertLengthToCm(value, unit = 'cm') {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  const factor = LENGTH_UNIT_TO_CM[String(unit || 'cm').toLowerCase().trim()] || 1;
  return round2(num * factor);
}

function parseMeasurementToCm(rawValue, defaultUnit = 'cm') {
  if (rawValue === null || rawValue === undefined) return 0;
  if (typeof rawValue === 'number') return convertLengthToCm(rawValue, defaultUnit);
  const match = String(rawValue).trim().match(/^(\d+(?:\.\d+)?)\s*([a-zA-Z]+)?/);
  if (!match) return 0;
  return convertLengthToCm(match[1], match[2] || defaultUnit);
}

function parseWeightToKg(rawValue) {
  if (rawValue === null || rawValue === undefined) return 0;
  if (typeof rawValue === 'number') return Number.isFinite(rawValue) && rawValue > 0 ? round2(rawValue) : 0;
  const match = String(rawValue).trim().match(/^(\d+(?:\.\d+)?)\s*([a-zA-Z]+)?/);
  if (!match) return 0;
  const num = Number(match[1]);
  if (!Number.isFinite(num) || num <= 0) return 0;
  const unit = String(match[2] || 'kg').toLowerCase().trim();
  const factor = WEIGHT_UNIT_TO_KG[unit] || 1;
  return round2(num * factor);
}

function parseDimensionsStringToCm(dimStr) {
  if (!dimStr || typeof dimStr !== 'string') return { lengthCm: 0, widthCm: 0, heightCm: 0 };
  const match = dimStr
    .trim()
    .match(/(\d+(?:\.\d+)?)\s*[xX×]\s*(\d+(?:\.\d+)?)(?:\s*[xX×]\s*(\d+(?:\.\d+)?))?\s*([a-zA-Z]+)?/);
  if (!match) return { lengthCm: 0, widthCm: 0, heightCm: 0 };
  const unit = match[4] || 'cm';
  return {
    lengthCm: convertLengthToCm(match[1], unit),
    widthCm: convertLengthToCm(match[2], unit),
    heightCm: match[3] ? convertLengthToCm(match[3], unit) : 0
  };
}

/**
 * Resolves numeric dimensions (cm) and weight (kg) from `shippingDimensions`,
 * falling back to `specifications` and `dimensions` strings when `shippingDimensions` is empty.
 */
function resolveProductLogisticsMetrics(product) {
  const sd = product?.shippingDimensions || {};
  const specs = product?.specifications || {};
  const parsedDims = parseDimensionsStringToCm(product?.dimensions);

  const lengthCm =
    Number(sd.lengthCm) > 0
      ? Number(sd.lengthCm)
      : parseMeasurementToCm(specs.length) || parsedDims.lengthCm || 0;

  const widthCm =
    Number(sd.widthCm) > 0
      ? Number(sd.widthCm)
      : parseMeasurementToCm(specs.width) || parsedDims.widthCm || 0;

  const heightCm =
    Number(sd.heightCm) > 0
      ? Number(sd.heightCm)
      : parseMeasurementToCm(specs.height) || parseMeasurementToCm(specs.thickness) || parsedDims.heightCm || 0;

  const specWeightKg = parseWeightToKg(specs.weight);
  const weightKg =
    sd.weightKg !== null && sd.weightKg !== undefined && Number(sd.weightKg) > 0
      ? Number(sd.weightKg)
      : specWeightKg > 0
      ? specWeightKg
      : Number(product?.weight) > 0
      ? Number(product.weight)
      : 1.5;

  return {
    lengthCm,
    widthCm,
    heightCm,
    weightKg,
    isFragile: Boolean(sd.isFragile),
    requiresHeavyHandling: Boolean(sd.requiresHeavyHandling)
  };
}

/**
 * Checks whether an item's dimensions (with free 3D rotation) fit inside a vehicle's cargo bay.
 * If an item has no dimensions entered (all 0), returns true so weight/CBM alone govern selection.
 */
function itemFitsVehicleDimensions(itemDims, vehicleDims) {
  const iL = Number(itemDims?.lengthCm) || 0;
  const iW = Number(itemDims?.widthCm) || 0;
  const iH = Number(itemDims?.heightCm) || 0;
  if (iL === 0 && iW === 0 && iH === 0) return true;

  const vL = Number(vehicleDims?.lengthCm) || 0;
  const vW = Number(vehicleDims?.widthCm) || 0;
  const vH = Number(vehicleDims?.heightCm) || 0;
  if (vL === 0 || vW === 0 || vH === 0) return true;

  const itemSorted = [iL, iW, iH].sort((a, b) => b - a);
  const vehSorted = [vL, vW, vH].sort((a, b) => b - a);

  return itemSorted[0] <= vehSorted[0] && itemSorted[1] <= vehSorted[1] && itemSorted[2] <= vehSorted[2];
}

/**
 * Computes total weight (kg), total volume (CBM), handling flags,
 * selects the smallest suitable VehicleType, and calculates the full fare breakdown.
 */
async function calculateOrderLogistics({
  items = [],
  originCoords = null,
  destinationCoords = null,
  originAddress = '',
  destinationAddress = '',
  manualDistanceKm = null,
  deliveryAddOns = {},
  orderSubtotal = 0,
  preferredVehicle = null
} = {}) {
  // Ensure defaults exist on first run
  await seedLogisticsDefaults();

  const [vehicles, config] = await Promise.all([
    VehicleType.find({ isActive: true }).sort({ sortOrder: 1, maxWeightKg: 1, baseFare: 1 }).lean(),
    LogisticsConfig.getSingleton()
  ]);

  let totalWeightKg = 0;
  let totalVolumeCbm = 0;
  let hasFragileItem = false;
  let hasHeavyItem = false;
  const itemDimensionsList = [];

  for (const entry of items) {
    const product = entry.product || entry;
    const qty = Math.max(1, Number(entry.quantity) || 1);
    const metrics = resolveProductLogisticsMetrics(product);

    const unitWeight = metrics.weightKg;
    const l = metrics.lengthCm;
    const w = metrics.widthCm;
    const h = metrics.heightCm;
    const unitVolumeCbm = l > 0 && w > 0 && h > 0 ? (l * w * h) / 1000000 : 0;

    totalWeightKg += unitWeight * qty;
    totalVolumeCbm += unitVolumeCbm * qty;

    if (metrics.isFragile) hasFragileItem = true;
    if (metrics.requiresHeavyHandling || unitWeight >= 50) hasHeavyItem = true;
    if (l > 0 || w > 0 || h > 0) {
      itemDimensionsList.push({ lengthCm: l, widthCm: w, heightCm: h });
    }
  }

  totalWeightKg = round2(totalWeightKg);
  totalVolumeCbm = Number(totalVolumeCbm.toFixed(4));

  // Road distance + Google Maps redirect URL
  const distanceResult = await calculateRoadDistance({
    originCoords,
    destinationCoords,
    originAddress,
    destinationAddress,
    manualDistanceKm,
    distanceConfig: config.distanceConfig
  });

  const distanceKm = distanceResult.distanceKm;

  // Select smallest suitable vehicle (or use explicit preferredVehicle override, e.g. seller-managed staff vehicle)
  const selectedVehicle = preferredVehicle || vehicles.find((v) => {
    if (totalWeightKg < (v.minWeightKg || 0) || totalWeightKg > v.maxWeightKg) return false;
    if (v.maxVolumeCbm > 0 && totalVolumeCbm > v.maxVolumeCbm) return false;
    return itemDimensionsList.every((dims) => itemFitsVehicleDimensions(dims, v.loadingDimensions));
  }) || null;

  if (!selectedVehicle) {
    return {
      isDynamicPricingEnabled: config.isDynamicPricingEnabled,
      requiresManualQuote: Boolean(config.manualQuoteEnabled),
      manualQuoteReason: 'Order weight, volume, or dimensions exceed all configured vehicle capacities.',
      vehicleTypeId: null,
      selectedVehicle: null,
      totalWeightKg,
      totalVolumeCbm,
      distanceKm,
      distanceSource: distanceResult.distanceSource,
      googleMapsUrl: distanceResult.googleMapsUrl,
      deliveryAddOns: {
        floorNumber: Math.max(0, Number(deliveryAddOns?.floorNumber) || 0),
        hasLift: deliveryAddOns?.hasLift !== false,
        needsLabour: Boolean(deliveryAddOns?.needsLabour),
        helperCount: Math.max(0, Number(deliveryAddOns?.helperCount) || 0)
      },
      breakdown: {
        baseFare: 0,
        distanceCharge: 0,
        loadingUnloadingCharge: 0,
        labourCharge: 0,
        floorDeliveryCharge: 0,
        tollParkingCharge: 0,
        specialHandlingCharge: 0,
        totalDeliveryCharge: 0
      },
      driverPayout: 0
    };
  }

  // Fare calculation
  const baseDistanceKm = Number(selectedVehicle.baseDistanceKm) || 0;
  const extraKm = Math.max(0, distanceKm - baseDistanceKm);

  let baseFare = round2(selectedVehicle.baseFare);
  let distanceCharge = round2(extraKm * (Number(selectedVehicle.perKmRate) || 0));

  // Optional free delivery waiver for light, high-value orders
  if (
    config.freeDeliveryOrderValueThreshold > 0 &&
    orderSubtotal >= config.freeDeliveryOrderValueThreshold &&
    totalWeightKg <= (config.freeDeliveryMaxWeightKg || 10)
  ) {
    baseFare = 0;
    distanceCharge = 0;
  }

  // 1. Loading & unloading
  let loadingUnloadingCharge = 0;
  if (selectedVehicle.loadingUnloadingFeeOverride !== null && selectedVehicle.loadingUnloadingFeeOverride !== undefined) {
    loadingUnloadingCharge = round2(selectedVehicle.loadingUnloadingFeeOverride);
  } else if (config.loadingUnloading?.enabled && totalWeightKg > (config.loadingUnloading.freeBelowWeightKg || 0)) {
    const excessKg = totalWeightKg - (config.loadingUnloading.freeBelowWeightKg || 0);
    const slabs = Math.ceil(excessKg / 100);
    loadingUnloadingCharge = round2((config.loadingUnloading.baseFee || 0) + slabs * (config.loadingUnloading.per100KgFee || 0));
  }

  // 2. Labour charges
  let labourCharge = 0;
  const needsLabour = Boolean(deliveryAddOns?.needsLabour) ||
    (config.labour?.autoAssignAboveWeightKg > 0 && totalWeightKg >= config.labour.autoAssignAboveWeightKg);
  const helperCount = needsLabour
    ? Math.max(1, Number(deliveryAddOns?.helperCount) || config.labour?.defaultHelpersHeavy || 1)
    : 0;
  if (config.labour?.enabled && needsLabour) {
    labourCharge = round2(helperCount * (config.labour.chargePerHelper || 0));
  }

  // 3. Floor delivery
  let floorDeliveryCharge = 0;
  const floorNumber = Math.max(0, Number(deliveryAddOns?.floorNumber) || 0);
  const hasLift = deliveryAddOns?.hasLift !== false;
  if (config.floorDelivery?.enabled && floorNumber > 0 && !(config.floorDelivery.freeWithLift && hasLift)) {
    const mult =
      totalWeightKg >= (config.floorDelivery.heavyOrderThresholdKg || 100)
        ? Number(config.floorDelivery.heavyItemMultiplier) || 1
        : 1;
    floorDeliveryCharge = round2(floorNumber * (config.floorDelivery.chargePerFloor || 0) * mult);
  }

  // 4. Toll & parking
  let tollParkingCharge = 0;
  if (config.tollAndParking?.enabled && distanceKm >= (config.tollAndParking.autoIncludeAboveKm || 15)) {
    tollParkingCharge = round2(config.tollAndParking.defaultEstimate || 0);
  }

  // 5. Special handling (fragile / heavy)
  let specialHandlingCharge = 0;
  if (config.specialHandling?.enabled) {
    if (hasFragileItem) specialHandlingCharge += Number(config.specialHandling.fragileFee) || 0;
    if (hasHeavyItem || totalWeightKg >= (config.specialHandling.heavyWeightThresholdKg || 200)) {
      specialHandlingCharge += Number(config.specialHandling.heavyFee) || 0;
    }
    specialHandlingCharge = round2(specialHandlingCharge);
  }

  const rawTotal =
    baseFare +
    distanceCharge +
    loadingUnloadingCharge +
    labourCharge +
    floorDeliveryCharge +
    tollParkingCharge +
    specialHandlingCharge;

  const totalDeliveryCharge = round2(
    baseFare === 0 && distanceCharge === 0
      ? rawTotal
      : Math.max(Number(selectedVehicle.minimumFare) || 0, rawTotal)
  );

  // Driver payout calculation
  const driverPayout =
    selectedVehicle.driverPayoutType === 'fixed'
      ? round2(selectedVehicle.driverPayoutValue)
      : round2((totalDeliveryCharge * (Number(selectedVehicle.driverPayoutValue) || 75)) / 100);

  return {
    isDynamicPricingEnabled: config.isDynamicPricingEnabled,
    requiresManualQuote: false,
    vehicleTypeId: selectedVehicle._id,
    selectedVehicle: {
      name: selectedVehicle.name,
      code: selectedVehicle.code,
      maxWeightKg: selectedVehicle.maxWeightKg,
      maxVolumeCbm: selectedVehicle.maxVolumeCbm,
      baseDistanceKm: Number(selectedVehicle.baseDistanceKm) || 0,
      perKmRate: Number(selectedVehicle.perKmRate) || 0
    },
    totalWeightKg,
    totalVolumeCbm,
    distanceKm,
    distanceSource: distanceResult.distanceSource,
    googleMapsUrl: distanceResult.googleMapsUrl,
    deliveryAddOns: {
      floorNumber,
      hasLift,
      needsLabour,
      helperCount
    },
    breakdown: {
      baseFare,
      distanceCharge,
      loadingUnloadingCharge,
      labourCharge,
      floorDeliveryCharge,
      tollParkingCharge,
      specialHandlingCharge,
      totalDeliveryCharge
    },
    driverPayout
  };
}

module.exports = {
  calculateOrderLogistics,
  itemFitsVehicleDimensions,
  resolveProductLogisticsMetrics
};
