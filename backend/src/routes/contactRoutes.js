const express = require('express');
const {
  submitContactMessage,
  getContactMessages,
  updateContactMessage,
  deleteContactMessage,
} = require('../controllers/contactController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.route('/')
  .post(submitContactMessage)
  .get(protect, authorize('admin'), getContactMessages);

router.route('/:id')
  .patch(protect, authorize('admin'), updateContactMessage)
  .delete(protect, authorize('admin'), deleteContactMessage);

module.exports = router;
