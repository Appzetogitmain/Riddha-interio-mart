const mongoose = require('mongoose');

const UserWithdrawalSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 1,
    },
    payoutMethod: {
      type: String,
      enum: ['upi', 'bank'],
      required: true,
    },
    upiId: { type: String, default: '' },
    accountHolderName: { type: String, default: '' },
    accountNumber: { type: String, default: '' },
    ifscCode: { type: String, default: '' },
    bankName: { type: String, default: '' },
    status: {
      type: String,
      enum: ['Pending', 'Approved', 'Rejected'],
      default: 'Pending',
    },
    transactionRef: { type: String, default: '' },
    adminNote: { type: String, default: '' },
    processedAt: { type: Date, default: null },
    walletTransactionId: { type: mongoose.Schema.Types.ObjectId, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('UserWithdrawal', UserWithdrawalSchema);
