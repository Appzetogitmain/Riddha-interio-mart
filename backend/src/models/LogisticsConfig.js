const mongoose = require('mongoose');

/**
 * Singleton Admin-configurable logistics & additional charges configuration.
 * Controls loading/unloading, labour, floor delivery, toll/parking,
 * special handling, Google Maps distance lookup, and manual quotation rules.
 */
const LogisticsConfigSchema = new mongoose.Schema({
  isDynamicPricingEnabled: {
    type: Boolean,
    default: true
  },

  loadingUnloading: {
    enabled: { type: Boolean, default: true },
    freeBelowWeightKg: { type: Number, default: 25, min: 0 },
    baseFee: { type: Number, default: 100, min: 0 },
    per100KgFee: { type: Number, default: 50, min: 0 }
  },

  labour: {
    enabled: { type: Boolean, default: true },
    chargePerHelper: { type: Number, default: 250, min: 0 },
    autoAssignAboveWeightKg: { type: Number, default: 100, min: 0 },
    defaultHelpersHeavy: { type: Number, default: 2, min: 0 }
  },

  floorDelivery: {
    enabled: { type: Boolean, default: true },
    freeWithLift: { type: Boolean, default: true },
    chargePerFloor: { type: Number, default: 75, min: 0 },
    heavyOrderThresholdKg: { type: Number, default: 100, min: 0 },
    heavyItemMultiplier: { type: Number, default: 1.5, min: 1 }
  },

  tollAndParking: {
    enabled: { type: Boolean, default: true },
    autoIncludeAboveKm: { type: Number, default: 15, min: 0 },
    defaultEstimate: { type: Number, default: 80, min: 0 }
  },

  specialHandling: {
    enabled: { type: Boolean, default: true },
    fragileFee: { type: Number, default: 100, min: 0 },
    heavyWeightThresholdKg: { type: Number, default: 200, min: 0 },
    heavyFee: { type: Number, default: 200, min: 0 }
  },

  distanceConfig: {
    useGoogleMaps: { type: Boolean, default: true },
    roadDetourFactor: { type: Number, default: 1.25, min: 1 },
    cacheTtlSeconds: { type: Number, default: 86400, min: 60 }
  },

  manualQuoteEnabled: {
    type: Boolean,
    default: true
  },

  freeDeliveryOrderValueThreshold: {
    type: Number,
    default: 0, // 0 = disabled; >0 waives base delivery on eligible light orders below weight cap
    min: 0
  },
  freeDeliveryMaxWeightKg: {
    type: Number,
    default: 10,
    min: 0
  }
}, { timestamps: true });

/**
 * Helper to fetch or initialize the singleton config document.
 */
LogisticsConfigSchema.statics.getSingleton = async function () {
  let config = await this.findOne();
  if (!config) {
    config = await this.findOneAndUpdate(
      {},
      { $setOnInsert: {} },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }
  return config;
};

module.exports = mongoose.model('LogisticsConfig', LogisticsConfigSchema);
