const test = require('node:test');
const assert = require('node:assert/strict');

// Helper to mock module exports in CommonJS require cache
function mockModule(resolvedPath, mockExports) {
  require.cache[resolvedPath] = {
    id: resolvedPath,
    filename: resolvedPath,
    loaded: true,
    exports: mockExports
  };
}

function clearModule(resolvedPath) {
  delete require.cache[resolvedPath];
}

test('addressController saves pinned coordinates without geocoding and auto-geocodes when missing', async () => {
  const addressModelPath = require.resolve('../models/Address');
  const geocoderPath = require.resolve('../utils/geocoder');
  const controllerPath = require.resolve('../controllers/addressController');

  let geocodeCalls = 0;
  const createdDocs = [];
  const updatedDocs = [];

  mockModule(addressModelPath, {
    updateMany: async () => ({ acknowledged: true }),
    create: async (doc) => {
      createdDocs.push(doc);
      return { _id: 'addr1', ...doc };
    },
    findById: async (id) => ({
      _id: id,
      user: { toString: () => 'user1' },
      fullAddress: 'Old St',
      city: 'Jaipur',
      pincode: '302001',
      latitude: 26.9,
      longitude: 75.8
    }),
    findByIdAndUpdate: async (id, update) => {
      updatedDocs.push({ id, ...update });
      return { _id: id, ...update };
    }
  });

  mockModule(geocoderPath, {
    geocodeAddress: async () => {
      geocodeCalls += 1;
      return { latitude: 26.9124, longitude: 75.7873 };
    }
  });

  clearModule(controllerPath);
  const addressController = require('../controllers/addressController');

  const makeRes = () => {
    const out = { statusCode: 0, body: null };
    return {
      out,
      status(code) { out.statusCode = code; return this; },
      json(payload) { out.body = payload; return this; }
    };
  };

  // 1. Pinned coordinates provided -> should NOT call geocodeAddress
  const res1 = makeRes();
  await addressController.addAddress(
    {
      user: { id: 'user1' },
      body: {
        fullName: 'Test User',
        mobileNumber: '9876543210',
        pincode: '302001',
        city: 'Jaipur',
        fullAddress: 'MI Road',
        latitude: 26.9155,
        longitude: 75.8022
      }
    },
    res1
  );
  assert.equal(res1.out.statusCode, 201);
  assert.equal(geocodeCalls, 0);
  assert.equal(createdDocs[0].latitude, 26.9155);
  assert.equal(createdDocs[0].longitude, 75.8022);

  // 2. No coordinates provided -> should call geocodeAddress
  const res2 = makeRes();
  await addressController.addAddress(
    {
      user: { id: 'user1' },
      body: {
        fullName: 'Test User',
        mobileNumber: '9876543210',
        pincode: '302001',
        city: 'Jaipur',
        fullAddress: 'C-Scheme'
      }
    },
    res2
  );
  assert.equal(res2.out.statusCode, 201);
  assert.equal(geocodeCalls, 1);
  assert.equal(createdDocs[1].latitude, 26.9124);
  assert.equal(createdDocs[1].longitude, 75.7873);

  // 3. Update address text without new coords -> should re-geocode
  const res3 = makeRes();
  await addressController.updateAddress(
    {
      params: { id: 'addr1' },
      user: { id: 'user1' },
      body: { fullAddress: 'New St, Mansarovar' }
    },
    res3
  );
  assert.equal(res3.out.statusCode, 200);
  assert.equal(geocodeCalls, 2);
  assert.equal(updatedDocs[0].latitude, 26.9124);

  clearModule(controllerPath);
  clearModule(addressModelPath);
  clearModule(geocoderPath);
});

test('logisticsController.estimateDelivery uses seller.location.coordinates and sums multi-seller carts', async () => {
  const vehiclePath = require.resolve('../models/VehicleType');
  const configPath = require.resolve('../models/LogisticsConfig');
  const productPath = require.resolve('../models/Product');
  const sellerPath = require.resolve('../models/Seller');
  const orderPath = require.resolve('../models/Order');
  const seedPath = require.resolve('../utils/seedLogisticsDefaults');
  const pricingPath = require.resolve('../services/logisticsPricingService');
  const distancePath = require.resolve('../services/distanceService');
  const controllerPath = require.resolve('../controllers/logisticsController');

  const pricingCalls = [];

  mockModule(vehiclePath, {});
  mockModule(configPath, {});
  mockModule(orderPath, {});
  mockModule(seedPath, { seedLogisticsDefaults: async () => {} });
  mockModule(distancePath, { buildGoogleMapsUrl: () => '' });

  mockModule(productPath, {
    find: () => ({
      select: () => ({
        lean: async () => [
          { _id: 'p1', name: 'Tile', seller: 's1' },
          { _id: 'p2', name: 'Paint', seller: 's2' }
        ]
      })
    })
  });

  mockModule(sellerPath, {
    find: () => ({
      select: () => ({
        lean: async () => [
          { _id: 's1', shopAddress: 'Seller 1 Addr', location: { coordinates: [75.81, 26.92] } },
          { _id: 's2', shopAddress: 'Seller 2 Addr', location: { coordinates: [75.75, 26.88] } }
        ]
      })
    })
  });

  mockModule(pricingPath, {
    calculateOrderLogistics: async (opts) => {
      pricingCalls.push(opts);
      const isSeller1 = opts.originCoords?.latitude === 26.92;
      return {
        isDynamicPricingEnabled: true,
        requiresManualQuote: false,
        vehicleTypeId: 'v1',
        selectedVehicle: { name: 'Mini Truck', code: 'MINI', maxWeightKg: 500, maxVolumeCbm: 3 },
        totalWeightKg: 20,
        totalVolumeCbm: 0.2,
        distanceKm: isSeller1 ? 5 : 10,
        distanceSource: 'google_maps',
        googleMapsUrl: 'https://maps.google.com',
        deliveryAddOns: {},
        breakdown: {
          baseFare: 100,
          distanceCharge: isSeller1 ? 50 : 120,
          loadingUnloadingCharge: 0,
          labourCharge: 0,
          floorDeliveryCharge: 0,
          tollParkingCharge: 0,
          specialHandlingCharge: 0,
          totalDeliveryCharge: isSeller1 ? 150 : 220
        },
        driverPayout: isSeller1 ? 120 : 176
      };
    }
  });

  clearModule(controllerPath);
  const logisticsController = require('../controllers/logisticsController');

  const out = { statusCode: 0, body: null };
  const res = {
    status(code) { out.statusCode = code; return this; },
    json(payload) { out.body = payload; return this; }
  };

  await logisticsController.estimateDelivery(
    {
      body: {
        items: [
          { productId: 'p1', quantity: 2 },
          { productId: 'p2', quantity: 1 }
        ],
        destinationAddress: 'User Dest, Jaipur',
        destinationCoords: { latitude: 26.9001, longitude: 75.7901 },
        orderSubtotal: 5000
      }
    },
    res,
    (err) => { throw err; }
  );

  assert.equal(out.statusCode, 200);
  assert.equal(out.body.success, true);
  assert.equal(pricingCalls.length, 2);
  assert.deepEqual(pricingCalls[0].originCoords, { latitude: 26.92, longitude: 75.81 });
  assert.deepEqual(pricingCalls[1].originCoords, { latitude: 26.88, longitude: 75.75 });
  assert.deepEqual(pricingCalls[0].destinationCoords, { latitude: 26.9001, longitude: 75.7901 });
  assert.equal(out.body.data.distanceKm, 15);
  assert.equal(out.body.data.breakdown.totalDeliveryCharge, 370);
  assert.equal(out.body.data.sellerEstimates.length, 2);

  clearModule(controllerPath);
  clearModule(pricingPath);
  clearModule(sellerPath);
  clearModule(productPath);
});
