const VehicleType = require('../models/VehicleType');
const LogisticsConfig = require('../models/LogisticsConfig');

const DEFAULT_VEHICLES = [
  {
    name: 'Two-Wheeler',
    code: 'BIKE',
    description: 'Small hardware, adhesives, samples & light parcels up to 20 kg',
    icon: 'bike',
    legacyCategory: 'Bike',
    sortOrder: 1,
    minWeightKg: 0,
    maxWeightKg: 20,
    loadingDimensions: { lengthCm: 45, widthCm: 35, heightCm: 35 },
    packingEfficiency: 0.85,
    baseFare: 40,
    baseDistanceKm: 2,
    perKmRate: 10,
    minimumFare: 40,
    driverPayoutType: 'percentage',
    driverPayoutValue: 80
  },
  {
    name: 'Mini Pickup',
    code: 'MINI_PICKUP',
    description: '3-wheeler / micro-van for tiles boxes, laminates & medium packages up to 350 kg',
    icon: 'truck',
    legacyCategory: 'Van',
    sortOrder: 2,
    minWeightKg: 0,
    maxWeightKg: 350,
    loadingDimensions: { lengthCm: 165, widthCm: 130, heightCm: 110 },
    packingEfficiency: 0.85,
    baseFare: 180,
    baseDistanceKm: 2,
    perKmRate: 18,
    minimumFare: 180,
    driverPayoutType: 'percentage',
    driverPayoutValue: 78
  },
  {
    name: 'Tata Ace',
    code: 'TATA_ACE',
    description: 'Chota Hathi for furniture, plywood sheets & bulk interior materials up to 750 kg',
    icon: 'truck',
    legacyCategory: 'Van',
    sortOrder: 3,
    minWeightKg: 0,
    maxWeightKg: 750,
    loadingDimensions: { lengthCm: 215, widthCm: 145, heightCm: 125 },
    packingEfficiency: 0.85,
    baseFare: 300,
    baseDistanceKm: 2,
    perKmRate: 24,
    minimumFare: 300,
    driverPayoutType: 'percentage',
    driverPayoutValue: 75
  },
  {
    name: 'Pickup 8 FT',
    code: 'PICKUP_8FT',
    description: 'Bolero Pickup 8 FT for sofas, wardrobes, marble & large orders up to 1500 kg',
    icon: 'truck',
    legacyCategory: 'Truck',
    sortOrder: 4,
    minWeightKg: 0,
    maxWeightKg: 1500,
    loadingDimensions: { lengthCm: 250, widthCm: 170, heightCm: 150 },
    packingEfficiency: 0.85,
    baseFare: 480,
    baseDistanceKm: 2,
    perKmRate: 30,
    minimumFare: 480,
    driverPayoutType: 'percentage',
    driverPayoutValue: 75
  },
  {
    name: 'Tata 407',
    code: 'TATA_407',
    description: 'Light commercial truck for full-room interior & commercial site deliveries up to 2500 kg',
    icon: 'truck',
    legacyCategory: 'Truck',
    sortOrder: 5,
    minWeightKg: 0,
    maxWeightKg: 2500,
    loadingDimensions: { lengthCm: 305, widthCm: 185, heightCm: 180 },
    packingEfficiency: 0.85,
    baseFare: 750,
    baseDistanceKm: 2,
    perKmRate: 40,
    minimumFare: 750,
    driverPayoutType: 'percentage',
    driverPayoutValue: 72
  },
  {
    name: 'Heavy Truck',
    code: 'HEAVY_TRUCK',
    description: '14-17 FT commercial truck for bulk project consignments up to 5000 kg',
    icon: 'truck',
    legacyCategory: 'Truck',
    sortOrder: 6,
    minWeightKg: 0,
    maxWeightKg: 5000,
    loadingDimensions: { lengthCm: 430, widthCm: 210, heightCm: 200 },
    packingEfficiency: 0.85,
    baseFare: 1400,
    baseDistanceKm: 2,
    perKmRate: 55,
    minimumFare: 1400,
    driverPayoutType: 'percentage',
    driverPayoutValue: 70
  }
];

let inFlightSeedPromise = null;

/**
 * Idempotently seeds default VehicleTypes (only if collection is empty)
 * and ensures the singleton LogisticsConfig exists.
 * Uses an in-flight promise lock and upsert-on-insert so concurrent requests
 * (e.g. Promise.all on LogisticsManagementPage) never collide with E11000.
 */
async function seedLogisticsDefaults() {
  if (inFlightSeedPromise) {
    return inFlightSeedPromise;
  }

  inFlightSeedPromise = (async () => {
    const existingCount = await VehicleType.countDocuments();
    let seededVehicles = 0;

    if (existingCount === 0) {
      for (const v of DEFAULT_VEHICLES) {
        const res = await VehicleType.updateOne(
          { code: v.code },
          { $setOnInsert: v },
          { upsert: true }
        );
        if (res.upsertedCount > 0) seededVehicles += 1;
      }
    }

    const config = await LogisticsConfig.getSingleton();
    return { seededVehicles, config };
  })();

  try {
    return await inFlightSeedPromise;
  } finally {
    inFlightSeedPromise = null;
  }
}

module.exports = { DEFAULT_VEHICLES, seedLogisticsDefaults };
