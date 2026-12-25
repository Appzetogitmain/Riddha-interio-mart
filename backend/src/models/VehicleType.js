const mongoose = require('mongoose');

/**
 * Admin-managed vehicle master for Porter-like logistics & pricing.
 * Vehicles are sorted ascending by `sortOrder` / `maxWeightKg` / `baseFare`
 * during auto-selection so the smallest suitable vehicle is always chosen.
 */
const VehicleTypeSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Vehicle name is required'],
    trim: true,
    unique: true
  },
  code: {
    type: String,
    required: [true, 'Vehicle code is required'],
    trim: true,
    uppercase: true,
    unique: true
  },
  description: {
    type: String,
    trim: true,
    default: ''
  },
  icon: {
    type: String,
    trim: true,
    default: 'truck'
  },
  // Legacy enum mapping so existing dispatch/order views remain compatible
  legacyCategory: {
    type: String,
    enum: ['Bike', 'Van', 'Truck', 'Bicycle', 'Motorcycle', 'Scooter', 'Car'],
    default: 'Van'
  },
  sortOrder: {
    type: Number,
    default: 0,
    index: true
  },
  isActive: {
    type: Boolean,
    default: true,
    index: true
  },

  // Weight & volumetric capacities
  minWeightKg: {
    type: Number,
    default: 0,
    min: 0
  },
  maxWeightKg: {
    type: Number,
    required: [true, 'Maximum weight capacity (kg) is required'],
    min: 0
  },
  loadingDimensions: {
    lengthCm: { type: Number, required: true, min: 0 },
    widthCm: { type: Number, required: true, min: 0 },
    heightCm: { type: Number, required: true, min: 0 }
  },
  // Usable cargo volume in Cubic Meters (CBM). Computed automatically from
  // loadingDimensions * packingEfficiency if omitted on save.
  maxVolumeCbm: {
    type: Number,
    min: 0,
    default: 0
  },
  packingEfficiency: {
    type: Number,
    min: 0.1,
    max: 1.0,
    default: 0.85
  },

  // Pricing rate card
  baseFare: {
    type: Number,
    required: [true, 'Base fare is required'],
    min: 0
  },
  baseDistanceKm: {
    type: Number,
    default: 2,
    min: 0
  },
  perKmRate: {
    type: Number,
    required: [true, 'Per-km rate is required'],
    min: 0
  },
  minimumFare: {
    type: Number,
    default: 0,
    min: 0
  },

  // Optional vehicle-level override for loading/unloading fee
  loadingUnloadingFeeOverride: {
    type: Number,
    default: null,
    min: 0
  },

  // Delivery partner payout configuration
  driverPayoutType: {
    type: String,
    enum: ['fixed', 'percentage'],
    default: 'percentage'
  },
  driverPayoutValue: {
    type: Number,
    default: 75,
    min: 0
  }
}, { timestamps: true });

// Auto-compute maxVolumeCbm from loadingDimensions * packingEfficiency when not explicitly provided
VehicleTypeSchema.pre('save', function () {
  const dims = this.loadingDimensions || {};
  const l = Number(dims.lengthCm) || 0;
  const w = Number(dims.widthCm) || 0;
  const h = Number(dims.heightCm) || 0;
  if ((!this.maxVolumeCbm || this.isModified('loadingDimensions') || this.isModified('packingEfficiency')) && l > 0 && w > 0 && h > 0) {
    const rawCbm = (l * w * h) / 1000000;
    const efficiency = this.packingEfficiency || 0.85;
    this.maxVolumeCbm = Number((rawCbm * efficiency).toFixed(4));
  }
});

VehicleTypeSchema.index({ isActive: 1, sortOrder: 1, maxWeightKg: 1 });

module.exports = mongoose.model('VehicleType', VehicleTypeSchema);
