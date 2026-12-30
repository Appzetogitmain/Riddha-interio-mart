const Address = require('../models/Address');
const { geocodeAddress } = require('../utils/geocoder');

const hasValidCoords = (lat, lng) =>
  Number.isFinite(Number(lat)) &&
  Number.isFinite(Number(lng)) &&
  (Number(lat) !== 0 || Number(lng) !== 0);

async function resolveAddressCoords(payload, fallbackExisting = null) {
  const lat = payload.latitude !== undefined ? Number(payload.latitude) : Number(fallbackExisting?.latitude);
  const lng = payload.longitude !== undefined ? Number(payload.longitude) : Number(fallbackExisting?.longitude);

  const addressTextChanged = fallbackExisting && (
    (payload.fullAddress !== undefined && payload.fullAddress !== fallbackExisting.fullAddress) ||
    (payload.city !== undefined && payload.city !== fallbackExisting.city) ||
    (payload.pincode !== undefined && payload.pincode !== fallbackExisting.pincode)
  );
  const newCoordsProvided = hasValidCoords(payload.latitude, payload.longitude);

  if (newCoordsProvided) {
    return { latitude: Number(payload.latitude), longitude: Number(payload.longitude) };
  }

  if (!addressTextChanged && hasValidCoords(lat, lng)) {
    return { latitude: lat, longitude: lng };
  }

  const fullAddress = payload.fullAddress ?? fallbackExisting?.fullAddress ?? '';
  const city = payload.city ?? fallbackExisting?.city ?? '';
  const pincode = payload.pincode ?? fallbackExisting?.pincode ?? '';
  const addrText = [fullAddress, city, pincode].filter(Boolean).join(', ');
  if (addrText) {
    const geo = await geocodeAddress(addrText);
    if (geo && hasValidCoords(geo.latitude, geo.longitude)) {
      return { latitude: geo.latitude, longitude: geo.longitude };
    }
  }
  return {};
}

// @desc    Get user addresses
// @route   GET /api/address
// @access  Private
exports.getAddresses = async (req, res) => {
  try {
    let addresses = await Address.find({ user: req.user.id }).sort('-isDefault -createdAt');

    // If user has no saved addresses, look up their latest order that has a shippingAddress
    if (addresses.length === 0) {
      const Order = require('../models/Order');
      const latestOrder = await Order.findOne({
        user: req.user.id,
        'shippingAddress.fullAddress': { $exists: true, $ne: '' }
      }).sort('-createdAt');

      if (latestOrder && latestOrder.shippingAddress) {
        const s = latestOrder.shippingAddress;
        const cleanMobile = (s.mobileNumber || req.user.phone || '').replace(/\D/g, '').slice(-10);
        const cleanPincode = (s.pincode || '').replace(/\D/g, '').slice(0, 6);

        if (cleanMobile.length === 10 && cleanPincode.length === 6 && s.fullAddress && s.city) {
          try {
            const restoredAddress = await Address.create({
              user: req.user.id,
              fullName: s.fullName || req.user.fullName || 'Customer',
              mobileNumber: cleanMobile,
              pincode: cleanPincode,
              city: s.city,
              fullAddress: s.fullAddress,
              landmark: s.landmark || '',
              addressType: 'Home',
              isDefault: true
            });
            addresses = [restoredAddress];
          } catch (createErr) {
            console.warn('Could not auto-create address from order:', createErr.message);
          }
        }
      }
    }

    res.status(200).json({
      success: true,
      data: addresses
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Add new address
// @route   POST /api/address
// @access  Private
exports.addAddress = async (req, res) => {
  try {
    const { isDefault } = req.body;

    // If this is set as default, unset other default addresses for this user
    if (isDefault) {
      await Address.updateMany({ user: req.user.id }, { isDefault: false });
    }

    const coords = await resolveAddressCoords(req.body);

    const address = await Address.create({
      ...req.body,
      ...coords,
      user: req.user.id
    });

    res.status(201).json({
      success: true,
      data: address
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update address
// @route   PUT /api/address/:id
// @access  Private
exports.updateAddress = async (req, res) => {
  try {
    let address = await Address.findById(req.params.id);

    if (!address) {
      return res.status(404).json({ success: false, message: 'Address not found' });
    }

    // Make sure user owns address
    if (address.user.toString() !== req.user.id) {
      return res.status(401).json({ success: false, message: 'Not authorized' });
    }

    const { isDefault } = req.body;
    if (isDefault) {
      await Address.updateMany({ user: req.user.id }, { isDefault: false });
    }

    const coords = await resolveAddressCoords(req.body, address);

    address = await Address.findByIdAndUpdate(
      req.params.id,
      { ...req.body, ...coords },
      {
        new: true,
        runValidators: true
      }
    );

    res.status(200).json({
      success: true,
      data: address
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete address
// @route   DELETE /api/address/:id
// @access  Private
exports.deleteAddress = async (req, res) => {
  try {
    const address = await Address.findById(req.params.id);

    if (!address) {
      return res.status(404).json({ success: false, message: 'Address not found' });
    }

    // Make sure user owns address
    if (address.user.toString() !== req.user.id) {
      return res.status(401).json({ success: false, message: 'Not authorized' });
    }

    await address.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Address removed'
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
