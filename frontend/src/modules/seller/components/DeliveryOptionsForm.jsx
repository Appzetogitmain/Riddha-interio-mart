import React from 'react';
import { Truck } from 'lucide-react';

const DeliveryOptionsForm = ({ formData, handleFieldChange }) => {
  const deliveryDays = ['Get It Today', 'Get It Tomorrow', 'Get It in 2 Days', 'Get It in 3–5 Days', 'Scheduled Delivery', 'Bulk Delivery'];
  const deliveryTypes = ['Hyperlocal', 'Standard', 'Express', 'Heavy/Bulk Transport', 'Site Delivery'];
  const freeDeliveryOptions = ['Free Delivery', 'Delivery Included', 'Vendor Pickup', 'Negotiable Freight'];

  // Initialize delivery options if not present
  const deliveryData = formData.deliveryOptions || {
    availableDeliveryDays: [],
    deliveryTypes: [],
    freeDeliveryEligibility: []
  };

  const handleDeliveryDayChange = (day) => {
    const updated = deliveryData.availableDeliveryDays?.includes(day)
      ? deliveryData.availableDeliveryDays.filter(d => d !== day)
      : [...(deliveryData.availableDeliveryDays || []), day];
    handleFieldChange('deliveryOptions', { ...deliveryData, availableDeliveryDays: updated });
  };

  const handleDeliveryTypeChange = (type) => {
    const updated = deliveryData.deliveryTypes?.includes(type)
      ? deliveryData.deliveryTypes.filter(t => t !== type)
      : [...(deliveryData.deliveryTypes || []), type];
    handleFieldChange('deliveryOptions', { ...deliveryData, deliveryTypes: updated });
  };

  const handleFreeDeliveryChange = (option) => {
    const updated = deliveryData.freeDeliveryEligibility?.includes(option)
      ? deliveryData.freeDeliveryEligibility.filter(o => o !== option)
      : [...(deliveryData.freeDeliveryEligibility || []), option];
    handleFieldChange('deliveryOptions', { ...deliveryData, freeDeliveryEligibility: updated });
  };

  return (
    <div className="space-y-6">
      {/* Delivery Day */}
      <div className="space-y-3">
        <label className="text-[10px] font-bold text-slate-600 uppercase tracking-wider ml-1 block">
          <Truck size={14} className="inline mr-1" /> Delivery Day
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
          {deliveryDays.map((day) => (
            <label key={day} className="flex items-center gap-2 p-2.5 bg-slate-50 rounded-lg cursor-pointer hover:bg-blue-50 transition-colors border border-slate-200 min-w-0 overflow-hidden" style={{borderColor: deliveryData.availableDeliveryDays?.includes(day) ? '#3B82F6' : '#E2E8F0'}}>
              <input
                type="checkbox"
                checked={deliveryData.availableDeliveryDays?.includes(day) || false}
                onChange={() => handleDeliveryDayChange(day)}
                className="w-4 h-4 rounded accent-blue-600 cursor-pointer shrink-0"
              />
              <span className="text-xs font-semibold text-slate-700 min-w-0 break-words leading-snug">{day}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Delivery Type */}
      <div className="space-y-3 pt-4 border-t border-slate-100">
        <label className="text-[10px] font-bold text-slate-600 uppercase tracking-wider ml-1 block">
          Delivery Type
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
          {deliveryTypes.map((type) => (
            <label key={type} className="flex items-center gap-2 p-2.5 bg-slate-50 rounded-lg cursor-pointer hover:bg-blue-50 transition-colors border border-slate-200 min-w-0 overflow-hidden" style={{borderColor: deliveryData.deliveryTypes?.includes(type) ? '#3B82F6' : '#E2E8F0'}}>
              <input
                type="checkbox"
                checked={deliveryData.deliveryTypes?.includes(type) || false}
                onChange={() => handleDeliveryTypeChange(type)}
                className="w-4 h-4 rounded accent-blue-600 cursor-pointer shrink-0"
              />
              <span className="text-xs font-semibold text-slate-700 min-w-0 break-words leading-snug">{type}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Free / Reduced Delivery */}
      {/* Shipping Dimensions & Weight (Porter-like Logistics) */}
      <div className="space-y-3 pt-4 border-t border-slate-100">
        <label className="text-[10px] font-bold text-slate-600 uppercase tracking-wider ml-1 block">
          Shipping Dimensions & Weight (For Auto Vehicle Selection)
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div>
            <span className="text-[10px] text-slate-500 block mb-1">Length (cm)</span>
            <input
              type="number"
              min="0"
              placeholder="e.g. 120"
              value={formData.shippingDimensions?.lengthCm ?? ''}
              onChange={(e) =>
                handleFieldChange('shippingDimensions', {
                  ...(formData.shippingDimensions || {}),
                  lengthCm: e.target.value
                })
              }
              className="w-full px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <span className="text-[10px] text-slate-500 block mb-1">Width (cm)</span>
            <input
              type="number"
              min="0"
              placeholder="e.g. 80"
              value={formData.shippingDimensions?.widthCm ?? ''}
              onChange={(e) =>
                handleFieldChange('shippingDimensions', {
                  ...(formData.shippingDimensions || {}),
                  widthCm: e.target.value
                })
              }
              className="w-full px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <span className="text-[10px] text-slate-500 block mb-1">Height (cm)</span>
            <input
              type="number"
              min="0"
              placeholder="e.g. 60"
              value={formData.shippingDimensions?.heightCm ?? ''}
              onChange={(e) =>
                handleFieldChange('shippingDimensions', {
                  ...(formData.shippingDimensions || {}),
                  heightCm: e.target.value
                })
              }
              className="w-full px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <span className="text-[10px] text-slate-500 block mb-1">Weight (kg)</span>
            <input
              type="number"
              min="0"
              step="0.1"
              placeholder="e.g. 25"
              value={formData.shippingDimensions?.weightKg ?? formData.weight ?? ''}
              onChange={(e) => {
                handleFieldChange('shippingDimensions', {
                  ...(formData.shippingDimensions || {}),
                  weightKg: e.target.value
                });
                handleFieldChange('weight', e.target.value);
              }}
              className="w-full px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-4 pt-1">
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(formData.shippingDimensions?.isFragile)}
              onChange={(e) =>
                handleFieldChange('shippingDimensions', {
                  ...(formData.shippingDimensions || {}),
                  isFragile: e.target.checked
                })
              }
              className="w-4 h-4 rounded accent-amber-600"
            />
            Fragile (Special Handling)
          </label>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(formData.shippingDimensions?.requiresHeavyHandling)}
              onChange={(e) =>
                handleFieldChange('shippingDimensions', {
                  ...(formData.shippingDimensions || {}),
                  requiresHeavyHandling: e.target.checked
                })
              }
              className="w-4 h-4 rounded accent-amber-600"
            />
            Heavy / Multi-Person Handling
          </label>
        </div>
      </div>

      <div className="space-y-3 pt-4 border-t border-slate-100">
        <label className="text-[10px] font-bold text-slate-600 uppercase tracking-wider ml-1 block">
          Eligible for Free / Reduced Delivery
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {freeDeliveryOptions.map((option) => (
            <label key={option} className="flex items-center gap-2 p-2.5 bg-slate-50 rounded-lg cursor-pointer hover:bg-green-50 transition-colors border border-slate-200 min-w-0 overflow-hidden" style={{borderColor: deliveryData.freeDeliveryEligibility?.includes(option) ? '#10B981' : '#E2E8F0'}}>
              <input
                type="checkbox"
                checked={deliveryData.freeDeliveryEligibility?.includes(option) || false}
                onChange={() => handleFreeDeliveryChange(option)}
                className="w-4 h-4 rounded accent-green-600 cursor-pointer shrink-0"
              />
              <span className="text-xs font-semibold text-slate-700 min-w-0 break-words leading-snug">{option}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
};

export default DeliveryOptionsForm;
