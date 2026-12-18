const express = require('express');
const {
  requestReturn,
  getMyReturns,
  getSellerReturns,
  getDeliveryReturns,
  getAllReturns,
  updateReturnStatus,
  autoAssignReturn,
  updateReplacementStatus,
  raiseReturnDispute,
  updateReturnDispute,
  updateReturnCharges,
  assignReturnDelivery
} = require('../controllers/returnController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.post('/', protect, requestReturn);
router.get('/my-returns', protect, getMyReturns);
router.get('/seller', protect, authorize('seller'), getSellerReturns);
router.get('/delivery', protect, authorize('delivery'), getDeliveryReturns);
router.get('/', protect, authorize('admin'), getAllReturns);
router.put('/:id/status', protect, authorize('seller', 'admin', 'delivery'), updateReturnStatus);
router.put('/:id/replacement', protect, authorize('seller', 'admin'), updateReplacementStatus);
router.post('/:id/dispute', protect, authorize('user', 'seller', 'admin'), raiseReturnDispute);
router.put('/:id/dispute', protect, authorize('seller', 'admin'), updateReturnDispute);
router.put('/:id/charges', protect, authorize('admin', 'seller'), updateReturnCharges);
router.put('/:id/assign-delivery', protect, authorize('admin', 'seller'), assignReturnDelivery);
router.post('/:id/auto-assign', protect, authorize('admin'), autoAssignReturn);

module.exports = router;
