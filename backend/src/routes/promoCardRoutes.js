const express = require('express');
const {
  getPromoCards,
  createPromoCard,
  updatePromoCard,
  deletePromoCard,
  reorderPromoCards,
  getPromoHeading,
  updatePromoHeading
} = require('../controllers/promoCardController');
const { protect, authorize, tryProtect } = require('../middleware/auth');

const router = express.Router();

router.route('/')
  .get(tryProtect, getPromoCards)
  .post(protect, authorize('admin'), createPromoCard);

router.route('/heading')
  .get(getPromoHeading)
  .put(protect, authorize('admin'), updatePromoHeading);

router.route('/reorder')
  .put(protect, authorize('admin'), reorderPromoCards);

router.route('/:id')
  .put(protect, authorize('admin'), updatePromoCard)
  .delete(protect, authorize('admin'), deletePromoCard);

module.exports = router;
