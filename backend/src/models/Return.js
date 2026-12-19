const mongoose = require('mongoose');

const returnSchema = new mongoose.Schema({
  returnNumber: {
    type: String,
    index: true
  },
  inspectionCaseNumber: {
    type: String,
    index: true,
    default: null
  },
  order: {
    type: mongoose.Schema.ObjectId,
    ref: 'Order',
    required: true
  },
  orderItem: {
    type: mongoose.Schema.ObjectId,
    required: true
  },
  product: {
    type: mongoose.Schema.ObjectId,
    ref: 'Product',
    required: true
  },
  user: {
    type: mongoose.Schema.ObjectId,
    ref: 'User',
    required: true
  },
  seller: {
    type: mongoose.Schema.ObjectId,
    ref: 'Seller',
    required: true
  },
  reason: {
    type: String,
    required: [true, 'Please provide a return reason'],
    enum: [
      'Damaged Product',
      'Wrong Product',
      'Defective or Damaged',
      'Wrong Item Delivered',
      'Missing Parts or Accessories',
      'Item does not match description',
      'Changed Mind',
      'Other'
    ]
  },
  description: {
    type: String,
    required: [true, 'Please provide a description for the return'],
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  images: {
    type: [String],
    validate: [arrayLimit, 'You can upload up to 5 images']
  },
  customerType: {
    type: String,
    enum: ['B2B', 'B2C'],
    default: 'B2C'
  },
  status: {
    type: String,
    enum: ['Pending', 'Approved', 'Rejected', 'Received', 'Under Inspection', 'Completed'],
    default: 'Pending'
  },
  approvedByRole: {
    type: String,
    enum: ['admin', 'seller', null],
    default: null
  },
  approvedAt: {
    type: Date,
    default: null
  },
  returnDeliveryCharge: {
    type: Number,
    default: 0
  },
  chargeMode: {
    type: String,
    enum: ['free', 'paid'],
    default: 'free'
  },
  charges: {
    shipping: { type: Number, default: 0 },
    inspection: { type: Number, default: 0 },
    restocking: { type: Number, default: 0 },
    other: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['Pending', 'Collected', 'Waived'],
      default: 'Pending'
    },
    notes: { type: String, default: '' },
    receiptNumber: { type: String, default: null },
    updatedByRole: { type: String, enum: ['admin', 'seller', null], default: null },
    updatedAt: { type: Date, default: null },
    collectedAt: { type: Date, default: null },
    waivedAt: { type: Date, default: null }
  },
  inspection: {
    status: {
      type: String,
      enum: ['None', 'Pending', 'In Progress', 'Passed', 'Failed', 'Reinspection'],
      default: 'None'
    },
    notes: { type: String, default: '' },
    images: { type: [String], default: [] },
    video: { type: String, default: null },
    assignedTo: { type: String, default: '' },
    mode: {
      type: String,
      enum: ['Physical Inspection', 'Video Conferencing', ''],
      default: ''
    },
    scheduledDate: { type: String, default: '' },
    scheduledTime: { type: String, default: '' },
    condition: {
      type: String,
      enum: ['Good Condition', 'Damaged', 'Missing Parts', 'Not Working', ''],
      default: ''
    },
    decision: {
      type: String,
      enum: ['Refund', 'Replacement', 'Reject', ''],
      default: ''
    },
    sentAt: { type: Date, default: null },
    completedAt: { type: Date, default: null }
  },
  refundStatus: {
    type: String,
    enum: ['Pending', 'Processed', 'Failed'],
    default: 'Pending'
  },
  refundAmount: {
    type: Number,
    required: true
  },
  adminComment: {
    type: String
  },
  sellerComment: {
    type: String
  },
  deliveryBoy: {
    type: mongoose.Schema.ObjectId,
    ref: 'Delivery'
  },
  deliveryStatus: {
    type: String,
    enum: ['None', 'Pending', 'Accepted', 'Picked', 'Out for Return Delivery', 'Returned', 'Rejected'],
    default: 'None'
  },
  courierName: {
    type: String,
    default: null
  },
  trackingNumber: {
    type: String,
    default: null
  },
  pickupDate: {
    type: Date,
    default: null
  },
  expectedDeliveryDate: {
    type: Date,
    default: null
  },
  receivedAt: {
    type: Date,
    default: null
  },
  receivedCondition: {
    type: String,
    enum: ['Good Condition', 'Damaged', 'Needs Check', 'Missing Parts', null],
    default: null
  },
  replacement: {
    replacementId: { type: String, default: null },
    replacementOrderNumber: { type: String, default: null },
    product: {
      type: mongoose.Schema.ObjectId,
      ref: 'Product',
      default: null
    },
    status: {
      type: String,
      enum: ['None', 'Approved', 'Shipped', 'In Transit', 'Completed', 'Cancelled'],
      default: 'None'
    },
    courierName: { type: String, default: '' },
    trackingNumber: { type: String, default: '' },
    notes: { type: String, default: '' },
    createdAt: { type: Date, default: null },
    shippedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null }
  },
  dispute: {
    disputeId: { type: String, default: null },
    type: {
      type: String,
      enum: [
        'Refund Not Received',
        'Wrong Product',
        'Product Damaged',
        'Return Charges Dispute',
        'Replacement Delay',
        'Inspection Dispute',
        'Other',
        ''
      ],
      default: ''
    },
    raisedBy: {
      type: String,
      enum: ['Customer', 'Seller', ''],
      default: ''
    },
    status: {
      type: String,
      enum: ['None', 'Open', 'Under Review', 'Resolution Pending', 'Resolved', 'Rejected'],
      default: 'None'
    },
    description: { type: String, default: '' },
    evidenceImages: { type: [String], default: [] },
    resolutionNotes: { type: String, default: '' },
    raisedAt: { type: Date, default: null },
    updatedAt: { type: Date, default: null },
    resolvedAt: { type: Date, default: null }
  },
  pickupProofImages: {
    type: [String],
    default: []
  },
  pickupProofVideo: {
    type: String,
    default: null
  },
  dropoffProofImages: {
    type: [String],
    default: []
  },
  rejectedBy: [{
    deliveryBoy: {
      type: mongoose.Schema.ObjectId,
      ref: 'Delivery'
    },
    rejectedAt: {
      type: Date,
      default: Date.now
    }
  }]
}, {
  timestamps: true
});

// Prevent duplicate returns for the same order item
returnSchema.index({ order: 1, orderItem: 1 }, { unique: true });

function arrayLimit(val) {
  return val.length <= 5;
}

module.exports = mongoose.model('Return', returnSchema);
