const mongoose = require('mongoose');

const SellerStaffSchema = new mongoose.Schema({
  seller: {
    type: mongoose.Schema.ObjectId,
    ref: 'Seller',
    required: true,
    index: true
  },
  name: {
    type: String,
    required: [true, 'Please add staff name'],
    trim: true
  },
  phone: {
    type: String,
    required: [true, 'Please add staff phone number'],
    trim: true
  },
  vehicleNumber: {
    type: String,
    trim: true,
    default: ''
  },
  vehicleTypeId: {
    type: mongoose.Schema.ObjectId,
    ref: 'VehicleType',
    default: null
  },
  vehicleTypeName: {
    type: String,
    trim: true,
    default: ''
  },
  vehicleCode: {
    type: String,
    trim: true,
    uppercase: true,
    default: ''
  },
  maxWeightKg: {
    type: Number,
    min: 0,
    default: 0
  },
  loadingDimensions: {
    lengthCm: { type: Number, min: 0, default: 0 },
    widthCm: { type: Number, min: 0, default: 0 },
    heightCm: { type: Number, min: 0, default: 0 }
  },
  maxVolumeCbm: {
    type: Number,
    min: 0,
    default: 0
  },
  baseFare: {
    type: Number,
    min: 0,
    default: null
  },
  baseDistanceKm: {
    type: Number,
    min: 0,
    default: null
  },
  perKmRate: {
    type: Number,
    min: 0,
    default: null
  },
  minimumFare: {
    type: Number,
    min: 0,
    default: null
  },
  drivingLicense: {
    type: String,
    trim: true,
    default: ''
  },
  drivingLicenseImage: {
    type: String,
    trim: true,
    default: ''
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, { timestamps: true });

SellerStaffSchema.index({ seller: 1, isActive: 1, createdAt: -1 });

module.exports = mongoose.model('SellerStaff', SellerStaffSchema);
