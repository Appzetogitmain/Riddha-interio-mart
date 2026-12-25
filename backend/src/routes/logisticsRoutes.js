const express = require('express');
const {
  estimateDelivery,
  getOrderGoogleMapsLink,
  getVehicleTypes,
  createVehicleType,
  updateVehicleType,
  deleteVehicleType,
  getLogisticsConfig,
  updateLogisticsConfig,
  setManualLogisticsQuote
} = require('../controllers/logisticsController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// Public / Checkout estimation & config
router.post('/estimate', estimateDelivery);
router.get('/vehicles', getVehicleTypes);
router.get('/config', getLogisticsConfig);

// Authenticated Google Maps redirect link for an order
router.get('/maps-link/:orderId', protect, getOrderGoogleMapsLink);

// Admin-only vehicle & logistics management
router.get('/admin/vehicles', protect, authorize('admin'), (req, res, next) => {
  req.query.all = 'true';
  return getVehicleTypes(req, res, next);
});
router.post('/vehicles', protect, authorize('admin'), createVehicleType);
router.put('/vehicles/:id', protect, authorize('admin'), updateVehicleType);
router.delete('/vehicles/:id', protect, authorize('admin'), deleteVehicleType);
router.put('/config', protect, authorize('admin'), updateLogisticsConfig);
router.put('/orders/:orderId/manual-quote', protect, authorize('admin'), setManualLogisticsQuote);

module.exports = router;
