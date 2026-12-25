const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const { getStaff, createStaff, updateStaff, deleteStaff, getStaffOverview } = require('../controllers/sellerStaffController');

router.use(protect);
router.use(authorize('seller'));

router.get('/overview', getStaffOverview);
router.route('/').get(getStaff).post(createStaff);
router.route('/:id').put(updateStaff).delete(deleteStaff);

module.exports = router;
