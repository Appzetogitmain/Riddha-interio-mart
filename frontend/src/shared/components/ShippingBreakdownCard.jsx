import React from 'react';

const formatInr = (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`;

const ShippingBreakdownCard = ({ logisticsEstimate }) => {
  if (!logisticsEstimate?.isDynamicPricingEnabled) return null;

  const {
    selectedVehicle,
    totalWeightKg = 0,
    totalVolumeCbm = 0,
    distanceKm = 0,
    distanceSource = '',
    googleMapsUrl = '',
    requiresManualQuote = false,
    manualQuoteReason = '',
    breakdown = {}
  } = logisticsEstimate;

  const baseDist = Number(selectedVehicle?.baseDistanceKm) || 0;
  const perKmRate = Number(selectedVehicle?.perKmRate) || 0;
  const extraKm = Number(Math.max(0, Number(distanceKm || 0) - baseDist).toFixed(2));

  const rows = [
    {
      label: baseDist > 0 ? `Base Fare (first ${baseDist} km)` : 'Base Fare',
      value: breakdown.baseFare ?? 0,
      always: true
    },
    {
      label: perKmRate > 0
        ? `Distance Charge (${extraKm} extra km × ₹${perKmRate}/km)`
        : `Distance Charge (${extraKm} extra km)`,
      value: breakdown.distanceCharge ?? 0,
      always: true
    },
    { label: 'Loading & Unloading', value: breakdown.loadingUnloadingCharge ?? 0 },
    { label: 'Labour / Helpers', value: breakdown.labourCharge ?? 0 },
    { label: 'Floor Delivery', value: breakdown.floorDeliveryCharge ?? 0 },
    { label: 'Toll & Parking', value: breakdown.tollParkingCharge ?? 0 },
    { label: 'Special Handling', value: breakdown.specialHandlingCharge ?? 0 }
  ].filter((r) => r.always || Number(r.value) > 0);

  return (
    <div className="mt-2 rounded-xl border border-gray-200/80 bg-gray-50/90 p-3 text-[11px] text-gray-600 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-gray-200/70 pb-1.5">
        <span className="font-bold text-gray-800">
          {selectedVehicle?.name ? `${selectedVehicle.name} Calculation` : 'Shipping Calculation'}
        </span>
        <div className="flex items-center gap-2">
          {distanceSource && (
            <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200">
              {distanceSource === 'google_maps' ? 'Google Maps' : distanceSource}
            </span>
          )}
          {googleMapsUrl && (
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 hover:underline font-bold"
            >
              Route ↗
            </a>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-gray-500 font-medium">
        <span>Weight: <strong className="text-gray-700">{totalWeightKg} kg</strong></span>
        {totalVolumeCbm > 0 && (
          <span>Volume: <strong className="text-gray-700">{totalVolumeCbm} m³</strong></span>
        )}
        <span>Distance: <strong className="text-gray-700">{distanceKm} km</strong></span>
      </div>

      {requiresManualQuote ? (
        <p className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1.5">
          {manualQuoteReason || 'Manual quote required for this shipment size.'}
        </p>
      ) : (
        <div className="space-y-1 pt-1 border-t border-gray-200/70">
          {rows.map((row) => (
            <div key={row.label} className="flex items-center justify-between">
              <span className="text-gray-500">{row.label}</span>
              <span className="font-semibold text-gray-800">{formatInr(row.value)}</span>
            </div>
          ))}
          <div className="flex items-center justify-between pt-1 mt-1 border-t border-gray-200 font-bold text-gray-900">
            <span>Total Delivery</span>
            <span className="text-[#189D91]">{formatInr(breakdown.totalDeliveryCharge ?? 0)}</span>
          </div>
          <p className="text-[10px] text-gray-400 italic pt-1">
            Note: Delivery charges may vary based on the delivery partner assigned.
          </p>
        </div>
      )}
    </div>
  );
};

export default ShippingBreakdownCard;
