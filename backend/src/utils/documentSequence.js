const mongoose = require('mongoose');

/**
 * Shared atomic counter collection. `utils/invoiceNumberGenerator.js` registers
 * the same model name against the same collection, so the guard below keeps a
 * single compiled model no matter which module loads first.
 */
const CounterSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  seq: { type: Number, default: 0 }
});

const Counter = mongoose.models.Counter || mongoose.model('Counter', CounterSchema);

/**
 * Atomically increment and return the next value of a named sequence.
 * findOneAndUpdate with $inc is atomic at the document level, so concurrent
 * RFQ submissions can never receive the same number.
 */
const getNextSequenceValue = async (sequenceName) => {
  const doc = await Counter.findOneAndUpdate(
    { id: sequenceName },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return doc.seq;
};

/**
 * Build a per-year, zero-padded, strictly sequential document number.
 * e.g. buildNumber('RFQ') -> "RFQ-2026-0001"
 */
const buildNumber = async (prefix, { date = new Date(), pad = 4 } = {}) => {
  const year = date.getFullYear();
  const seq = await getNextSequenceValue(`${prefix.toLowerCase()}_${year}`);
  return `${prefix}-${year}-${String(seq).padStart(pad, '0')}`;
};

const generateRFQNumber = (date) => buildNumber('RFQ', { date });
const generateOrderNumber = (date) => buildNumber('ORD', { date });
const generateSampleRequestNumber = (date) => buildNumber('SMP', { date });

const generateReturnNumber = async () => {
  const seq = await getNextSequenceValue('return_number');
  return `RET-${1000 + seq}`;
};

const generateInspectionCaseNumber = async () => {
  const seq = await getNextSequenceValue('inspection_case_number');
  return `INS-${1000 + seq}`;
};

const generateReplacementNumber = async () => {
  const seq = await getNextSequenceValue('replacement_number');
  return `REP-${1000 + seq}`;
};

const generateReplacementOrderNumber = async () => {
  const seq = await getNextSequenceValue('replacement_order_number');
  return `ORD-${78900 + seq}`;
};

const generateDisputeNumber = async () => {
  const seq = await getNextSequenceValue('dispute_number');
  return `DIS-${1000 + seq}`;
};

const generateChargeReceiptNumber = async () => {
  const seq = await getNextSequenceValue('charge_receipt_number');
  return `RCP-${1000 + seq}`;
};

module.exports = {
  getNextSequenceValue,
  buildNumber,
  generateRFQNumber,
  generateOrderNumber,
  generateSampleRequestNumber,
  generateReturnNumber,
  generateInspectionCaseNumber,
  generateReplacementNumber,
  generateReplacementOrderNumber,
  generateDisputeNumber,
  generateChargeReceiptNumber
};
