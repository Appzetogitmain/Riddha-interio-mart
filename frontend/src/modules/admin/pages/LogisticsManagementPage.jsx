import React, { useEffect, useState } from 'react';
import PageWrapper from '../components/PageWrapper';
import api from '../../../shared/utils/api';
import { toast } from 'react-hot-toast';
import {
  LuTruck,
  LuPlus,
  LuPencil,
  LuTrash2,
  LuSettings,
  LuCalculator,
  LuExternalLink,
  LuCheck,
  LuX,
  LuPackage,
  LuScale,
  LuRuler
} from 'react-icons/lu';
import { showConfirmModal } from '../../../shared/components/GlobalDialogProvider';

const EMPTY_VEHICLE = {
  name: '',
  code: '',
  description: '',
  legacyCategory: 'Van',
  sortOrder: 1,
  isActive: true,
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
};

const LogisticsManagementPage = () => {
  const [activeTab, setActiveTab] = useState('vehicles');
  const [loading, setLoading] = useState(true);
  const [vehicles, setVehicles] = useState([]);
  const [config, setConfig] = useState(null);
  const [savingConfig, setSavingConfig] = useState(false);

  // Vehicle modal state
  const [showVehicleModal, setShowVehicleModal] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [vehicleForm, setVehicleForm] = useState(EMPTY_VEHICLE);
  const [savingVehicle, setSavingVehicle] = useState(false);

  // Manual quotes & simulator state
  const [quoteOrders, setQuoteOrders] = useState([]);
  const [quoteInputs, setQuoteInputs] = useState({});
  const [submittingQuoteId, setSubmittingQuoteId] = useState(null);
  const [simForm, setSimForm] = useState({
    weightKg: 600,
    lengthCm: 180,
    widthCm: 110,
    heightCm: 90,
    distanceKm: 30,
    floorNumber: 0,
    hasLift: true,
    needsLabour: false,
    helperCount: 2,
    isFragile: false
  });
  const [simResult, setSimResult] = useState(null);
  const [simLoading, setSimLoading] = useState(false);

  const fetchAll = async () => {
    try {
      setLoading(true);
      const [vRes, cRes, oRes] = await Promise.all([
        api.get('/logistics/admin/vehicles'),
        api.get('/logistics/config'),
        api.get('/orders?limit=100')
      ]);
      if (vRes.data?.success) setVehicles(vRes.data.data || []);
      if (cRes.data?.success) setConfig(cRes.data.data || null);
      if (oRes.data?.success) {
        const pending = (oRes.data.data || []).filter(
          (o) => o.logistics?.requiresManualQuote || o.logistics?.manualQuoteStatus === 'pending'
        );
        setQuoteOrders(pending);
      }
    } catch (err) {
      console.error('Failed to load logistics data:', err);
      toast.error('Failed to load logistics settings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const openAddVehicle = () => {
    setEditingVehicle(null);
    setVehicleForm({ ...EMPTY_VEHICLE, sortOrder: vehicles.length + 1 });
    setShowVehicleModal(true);
  };

  const openEditVehicle = (v) => {
    setEditingVehicle(v);
    setVehicleForm({
      ...EMPTY_VEHICLE,
      ...v,
      loadingDimensions: {
        lengthCm: v.loadingDimensions?.lengthCm ?? 0,
        widthCm: v.loadingDimensions?.widthCm ?? 0,
        heightCm: v.loadingDimensions?.heightCm ?? 0
      }
    });
    setShowVehicleModal(true);
  };

  const handleSaveVehicle = async (e) => {
    e.preventDefault();
    try {
      setSavingVehicle(true);
      const payload = {
        ...vehicleForm,
        sortOrder: Number(vehicleForm.sortOrder) || 0,
        minWeightKg: Number(vehicleForm.minWeightKg) || 0,
        maxWeightKg: Number(vehicleForm.maxWeightKg) || 0,
        packingEfficiency: Number(vehicleForm.packingEfficiency) || 0.85,
        baseFare: Number(vehicleForm.baseFare) || 0,
        baseDistanceKm: Number(vehicleForm.baseDistanceKm) || 0,
        perKmRate: Number(vehicleForm.perKmRate) || 0,
        minimumFare: Number(vehicleForm.minimumFare) || 0,
        driverPayoutValue: Number(vehicleForm.driverPayoutValue) || 0,
        loadingDimensions: {
          lengthCm: Number(vehicleForm.loadingDimensions?.lengthCm) || 0,
          widthCm: Number(vehicleForm.loadingDimensions?.widthCm) || 0,
          heightCm: Number(vehicleForm.loadingDimensions?.heightCm) || 0
        }
      };

      if (editingVehicle) {
        await api.put(`/logistics/vehicles/${editingVehicle._id}`, payload);
        toast.success('Vehicle updated');
      } else {
        await api.post('/logistics/vehicles', payload);
        toast.success('Vehicle added');
      }
      setShowVehicleModal(false);
      await fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save vehicle');
    } finally {
      setSavingVehicle(false);
    }
  };

  const handleDeleteVehicle = async (v) => {
    const confirmed = await showConfirmModal({
      title: 'Delete Vehicle Type',
      message: `Remove "${v.name}" (${v.code}) from logistics fleet?`,
      confirmText: 'Delete',
      type: 'danger'
    });
    if (!confirmed) return;
    try {
      await api.delete(`/logistics/vehicles/${v._id}`);
      toast.success('Vehicle deleted');
      await fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to delete vehicle');
    }
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    if (!config) return;
    try {
      setSavingConfig(true);
      const { data } = await api.put('/logistics/config', config);
      if (data.success) {
        setConfig(data.data);
        toast.success('Logistics configuration saved');
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save configuration');
    } finally {
      setSavingConfig(false);
    }
  };

  const runSimulator = async (e) => {
    e.preventDefault();
    try {
      setSimLoading(true);
      const { data } = await api.post('/logistics/estimate', {
        items: [
          {
            quantity: 1,
            shippingDimensions: {
              lengthCm: Number(simForm.lengthCm) || 0,
              widthCm: Number(simForm.widthCm) || 0,
              heightCm: Number(simForm.heightCm) || 0,
              weightKg: Number(simForm.weightKg) || 1.5,
              isFragile: Boolean(simForm.isFragile)
            }
          }
        ],
        manualDistanceKm: Number(simForm.distanceKm) || 0,
        originCoords: { latitude: 26.9124, longitude: 75.7873 },
        destinationCoords: { latitude: 26.9624, longitude: 75.8473 },
        deliveryAddOns: {
          floorNumber: Number(simForm.floorNumber) || 0,
          hasLift: Boolean(simForm.hasLift),
          needsLabour: Boolean(simForm.needsLabour),
          helperCount: Number(simForm.helperCount) || 0
        }
      });
      if (data.success) setSimResult(data.data);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to run simulation');
    } finally {
      setSimLoading(false);
    }
  };

  const submitManualQuote = async (orderId) => {
    const inp = quoteInputs[orderId] || {};
    if (!inp.quoteAmount || Number(inp.quoteAmount) < 0) {
      return toast.error('Enter a valid freight quote amount');
    }
    try {
      setSubmittingQuoteId(orderId);
      const { data } = await api.put(`/logistics/orders/${orderId}/manual-quote`, {
        quoteAmount: Number(inp.quoteAmount),
        vehicleTypeId: inp.vehicleTypeId || undefined,
        notes: inp.notes || ''
      });
      if (data.success) {
        toast.success('Manual quotation saved');
        await fetchAll();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save quotation');
    } finally {
      setSubmittingQuoteId(null);
    }
  };

  const openOrderInGoogleMaps = async (orderId) => {
    try {
      const { data } = await api.get(`/logistics/maps-link/${orderId}`);
      if (data.success && data.data?.googleMapsUrl) {
        window.open(data.data.googleMapsUrl, '_blank', 'noopener,noreferrer');
      } else {
        toast.error('No route coordinates available for this order');
      }
    } catch {
      toast.error('Could not generate Google Maps link');
    }
  };

  const updateNestedConfig = (section, field, value) => {
    setConfig((prev) => ({
      ...prev,
      [section]: {
        ...(prev?.[section] || {}),
        [field]: value
      }
    }));
  };

  if (loading) {
    return (
      <PageWrapper>
        <div className="flex justify-center items-center py-32">
          <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      <div className="max-w-7xl mx-auto space-y-6 pb-12">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 sm:gap-4">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-bold text-slate-900 tracking-tight">
              Logistics &amp; Delivery Pricing
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 sm:mt-1 leading-snug">
              Manage vehicle capacities, per-km rate cards, additional charges, and manual freight quotes.
            </p>
          </div>
          <div className="flex items-center gap-1 sm:gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200 overflow-x-auto no-scrollbar shrink-0 max-w-full">
            {[
              { id: 'vehicles', label: 'Vehicles & Rates', icon: LuTruck },
              { id: 'config', label: 'Additional Charges', icon: LuSettings },
              { id: 'quotes', label: `Simulator & Quotes (${quoteOrders.length})`, icon: LuCalculator }
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 transition-all ${
                    activeTab === tab.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon size={15} className="shrink-0" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* TAB 1: VEHICLES & RATES */}
        {activeTab === 'vehicles' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Vehicles are evaluated in ascending order. The smallest vehicle fitting weight, CBM, and dimensions is selected automatically.
              </p>
              <button
                onClick={openAddVehicle}
                className="px-3.5 py-2 sm:px-4 sm:py-2.5 bg-slate-900 text-white rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 self-start sm:self-auto hover:bg-slate-800"
              >
                <LuPlus size={16} /> Add Vehicle
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {vehicles.map((v) => (
                <div
                  key={v._id}
                  className={`bg-white rounded-2xl border p-5 shadow-sm flex flex-col justify-between space-y-4 ${
                    v.isActive ? 'border-slate-200' : 'border-slate-200 opacity-60'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                          #{v.sortOrder} · {v.code}
                        </span>
                        <h3 className="text-lg font-bold text-slate-900 mt-1">{v.name}</h3>
                      </div>
                      <span
                        className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                          v.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {v.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    {v.description && <p className="text-xs text-slate-500">{v.description}</p>}

                    <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-100">
                      <div>
                        <span className="text-slate-400 block">Weight Capacity</span>
                        <span className="font-bold text-slate-800">{v.minWeightKg}–{v.maxWeightKg} kg</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Volume (CBM)</span>
                        <span className="font-bold text-slate-800">{v.maxVolumeCbm} m³</span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-slate-400 block">Cargo Bay (L × W × H)</span>
                        <span className="font-bold text-slate-800">
                          {v.loadingDimensions?.lengthCm} × {v.loadingDimensions?.widthCm} × {v.loadingDimensions?.heightCm} cm
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div className="p-2 rounded-lg bg-teal-50/60 border border-teal-100">
                        <span className="text-slate-500 block">Base Fare</span>
                        <span className="font-bold text-slate-900">₹{v.baseFare}</span>
                        <span className="text-[10px] text-slate-400 block">({v.baseDistanceKm} km)</span>
                      </div>
                      <div className="p-2 rounded-lg bg-blue-50/60 border border-blue-100">
                        <span className="text-slate-500 block">Per Km</span>
                        <span className="font-bold text-slate-900">₹{v.perKmRate}/km</span>
                      </div>
                      <div className="p-2 rounded-lg bg-amber-50/60 border border-amber-100">
                        <span className="text-slate-500 block">Rider Share</span>
                        <span className="font-bold text-slate-900">
                          {v.driverPayoutType === 'fixed' ? `₹${v.driverPayoutValue}` : `${v.driverPayoutValue}%`}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      onClick={() => openEditVehicle(v)}
                      className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg flex items-center gap-1"
                    >
                      <LuPencil size={13} /> Edit
                    </button>
                    <button
                      onClick={() => handleDeleteVehicle(v)}
                      className="px-3 py-1.5 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg flex items-center gap-1"
                    >
                      <LuTrash2 size={13} /> Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 2: ADDITIONAL CHARGES & RULES */}
        {activeTab === 'config' && config && (
          <form onSubmit={handleSaveConfig} className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Dynamic Logistics Engine</h3>
                  <p className="text-xs text-slate-500">Enable Porter-like vehicle & distance pricing at checkout.</p>
                </div>
                <label className="flex items-center gap-2 text-sm font-semibold">
                  <input
                    type="checkbox"
                    checked={Boolean(config.isDynamicPricingEnabled)}
                    onChange={(e) => setConfig({ ...config, isDynamicPricingEnabled: e.target.checked })}
                    className="w-4 h-4"
                  />
                  Dynamic Pricing Enabled
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
                <label className="text-xs font-semibold text-slate-700 space-y-1">
                  <span>Road Detour Multiplier (no API key fallback)</span>
                  <input
                    type="number"
                    step="0.05"
                    min="1"
                    value={config.distanceConfig?.roadDetourFactor ?? 1.25}
                    onChange={(e) => updateNestedConfig('distanceConfig', 'roadDetourFactor', Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
                  />
                </label>
                <label className="text-xs font-semibold text-slate-700 space-y-1">
                  <span>Free Delivery Above Order Value (₹, 0 = off)</span>
                  <input
                    type="number"
                    min="0"
                    value={config.freeDeliveryOrderValueThreshold ?? 0}
                    onChange={(e) => setConfig({ ...config, freeDeliveryOrderValueThreshold: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
                  />
                </label>
                <label className="text-xs font-semibold text-slate-700 space-y-1">
                  <span>Free Delivery Max Weight (kg)</span>
                  <input
                    type="number"
                    min="0"
                    value={config.freeDeliveryMaxWeightKg ?? 10}
                    onChange={(e) => setConfig({ ...config, freeDeliveryMaxWeightKg: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Loading & Unloading */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-900">Loading & Unloading</h4>
                  <input
                    type="checkbox"
                    checked={Boolean(config.loadingUnloading?.enabled)}
                    onChange={(e) => updateNestedConfig('loadingUnloading', 'enabled', e.target.checked)}
                  />
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <label className="space-y-1">
                    <span className="text-slate-500">Free Below (kg)</span>
                    <input
                      type="number"
                      value={config.loadingUnloading?.freeBelowWeightKg ?? 25}
                      onChange={(e) => updateNestedConfig('loadingUnloading', 'freeBelowWeightKg', Number(e.target.value))}
                      className="w-full px-2.5 py-2 border border-slate-200 rounded-lg"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">Base Fee (₹)</span>
                    <input
                      type="number"
                      value={config.loadingUnloading?.baseFee ?? 100}
                      onChange={(e) => updateNestedConfig('loadingUnloading', 'baseFee', Number(e.target.value))}
                      className="w-full px-2.5 py-2 border border-slate-200 rounded-lg"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">Per 100kg (₹)</span>
                    <input
                      type="number"
                      value={config.loadingUnloading?.per100KgFee ?? 50}
                      onChange={(e) => updateNestedConfig('loadingUnloading', 'per100KgFee', Number(e.target.value))}
                      className="w-full px-2.5 py-2 border border-slate-200 rounded-lg"
                    />
                  </label>
                </div>
              </div>

              {/* Labour Charges */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-900">Labour Charges</h4>
                  <input
                    type="checkbox"
                    checked={Boolean(config.labour?.enabled)}
                    onChange={(e) => updateNestedConfig('labour', 'enabled', e.target.checked)}
                  />
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <label className="space-y-1">
                    <span className="text-slate-500">Per Helper (₹)</span>
                    <input
                      type="number"
                      value={config.labour?.chargePerHelper ?? 250}
                      onChange={(e) => updateNestedConfig('labour', 'chargePerHelper', Number(e.target.value))}
                      className="w-full px-2.5 py-2 border border-slate-200 rounded-lg"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">Auto Above (kg)</span>
                    <input
                      type="number"
                      value={config.labour?.autoAssignAboveWeightKg ?? 100}
                      onChange={(e) => updateNestedConfig('labour', 'autoAssignAboveWeightKg', Number(e.target.value))}
                      className="w-full px-2.5 py-2 border border-slate-200 rounded-lg"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">Default Helpers</span>
                    <input
                      type="number"
                      value={config.labour?.defaultHelpersHeavy ?? 2}
                      onChange={(e) => updateNestedConfig('labour', 'defaultHelpersHeavy', Number(e.target.value))}
                      className="w-full px-2.5 py-2 border border-slate-200 rounded-lg"
                    />
                  </label>
                </div>
              </div>

              {/* Floor Delivery */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-900">Floor Delivery</h4>
                  <input
                    type="checkbox"
                    checked={Boolean(config.floorDelivery?.enabled)}
                    onChange={(e) => updateNestedConfig('floorDelivery', 'enabled', e.target.checked)}
                  />
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <label className="space-y-1">
                    <span className="text-slate-500">Per Floor (₹)</span>
                    <input
                      type="number"
                      value={config.floorDelivery?.chargePerFloor ?? 75}
                      onChange={(e) => updateNestedConfig('floorDelivery', 'chargePerFloor', Number(e.target.value))}
                      className="w-full px-2.5 py-2 border border-slate-200 rounded-lg"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">Heavy Threshold (kg)</span>
                    <input
                      type="number"
                      value={config.floorDelivery?.heavyOrderThresholdKg ?? 100}
                      onChange={(e) => updateNestedConfig('floorDelivery', 'heavyOrderThresholdKg', Number(e.target.value))}
                      className="w-full px-2.5 py-2 border border-slate-200 rounded-lg"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">Heavy Multiplier</span>
                    <input
                      type="number"
                      step="0.1"
                      value={config.floorDelivery?.heavyItemMultiplier ?? 1.5}
                      onChange={(e) => updateNestedConfig('floorDelivery', 'heavyItemMultiplier', Number(e.target.value))}
                      className="w-full px-2.5 py-2 border border-slate-200 rounded-lg"
                    />
                  </label>
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={Boolean(config.floorDelivery?.freeWithLift)}
                    onChange={(e) => updateNestedConfig('floorDelivery', 'freeWithLift', e.target.checked)}
                  />
                  Free when lift is available
                </label>
              </div>

              {/* Toll, Parking & Special Handling */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h4 className="font-bold text-slate-900">Toll, Parking & Special Handling</h4>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <label className="space-y-1">
                    <span className="text-slate-500">Toll Estimate (₹)</span>
                    <input
                      type="number"
                      value={config.tollAndParking?.defaultEstimate ?? 80}
                      onChange={(e) => updateNestedConfig('tollAndParking', 'defaultEstimate', Number(e.target.value))}
                      className="w-full px-2.5 py-2 border border-slate-200 rounded-lg"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">Toll Above Distance (km)</span>
                    <input
                      type="number"
                      value={config.tollAndParking?.autoIncludeAboveKm ?? 15}
                      onChange={(e) => updateNestedConfig('tollAndParking', 'autoIncludeAboveKm', Number(e.target.value))}
                      className="w-full px-2.5 py-2 border border-slate-200 rounded-lg"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">Fragile Fee (₹)</span>
                    <input
                      type="number"
                      value={config.specialHandling?.fragileFee ?? 100}
                      onChange={(e) => updateNestedConfig('specialHandling', 'fragileFee', Number(e.target.value))}
                      className="w-full px-2.5 py-2 border border-slate-200 rounded-lg"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">Heavy Handling Fee (₹)</span>
                    <input
                      type="number"
                      value={config.specialHandling?.heavyFee ?? 200}
                      onChange={(e) => updateNestedConfig('specialHandling', 'heavyFee', Number(e.target.value))}
                      className="w-full px-2.5 py-2 border border-slate-200 rounded-lg"
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingConfig}
                className="px-6 py-3 bg-slate-900 text-white rounded-xl text-sm font-bold hover:bg-slate-800 disabled:opacity-50"
              >
                {savingConfig ? 'Saving...' : 'Save Logistics Configuration'}
              </button>
            </div>
          </form>
        )}

        {/* TAB 3: SIMULATOR & MANUAL QUOTES */}
        {activeTab === 'quotes' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Quick Fare Simulator */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <LuCalculator size={18} /> Delivery Rate Simulator
              </h3>
              <form onSubmit={runSimulator} className="space-y-3 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <label className="space-y-1">
                    <span className="text-slate-500">Weight (kg)</span>
                    <input
                      type="number"
                      value={simForm.weightKg}
                      onChange={(e) => setSimForm({ ...simForm, weightKg: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">Distance (km)</span>
                    <input
                      type="number"
                      value={simForm.distanceKm}
                      onChange={(e) => setSimForm({ ...simForm, distanceKm: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">Floor No.</span>
                    <input
                      type="number"
                      min="0"
                      value={simForm.floorNumber}
                      onChange={(e) => setSimForm({ ...simForm, floorNumber: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">Length (cm)</span>
                    <input
                      type="number"
                      value={simForm.lengthCm}
                      onChange={(e) => setSimForm({ ...simForm, lengthCm: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">Width (cm)</span>
                    <input
                      type="number"
                      value={simForm.widthCm}
                      onChange={(e) => setSimForm({ ...simForm, widthCm: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">Height (cm)</span>
                    <input
                      type="number"
                      value={simForm.heightCm}
                      onChange={(e) => setSimForm({ ...simForm, heightCm: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap gap-4 pt-1">
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={simForm.hasLift}
                      onChange={(e) => setSimForm({ ...simForm, hasLift: e.target.checked })}
                    />
                    Lift Available
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={simForm.needsLabour}
                      onChange={(e) => setSimForm({ ...simForm, needsLabour: e.target.checked })}
                    />
                    Needs Labour
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={simForm.isFragile}
                      onChange={(e) => setSimForm({ ...simForm, isFragile: e.target.checked })}
                    />
                    Fragile Item
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={simLoading}
                  className="w-full py-2.5 bg-slate-900 text-white rounded-xl font-bold text-sm hover:bg-slate-800"
                >
                  {simLoading ? 'Calculating...' : 'Calculate Vehicle & Price'}
                </button>
              </form>

              {simResult && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-sm">
                      {simResult.requiresManualQuote
                        ? 'Manual Quotation Required'
                        : `Selected: ${simResult.selectedVehicle?.name}`}
                    </span>
                    {simResult.googleMapsUrl && (
                      <a
                        href={simResult.googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 font-semibold flex items-center gap-1 hover:underline"
                      >
                        Google Maps <LuExternalLink size={12} />
                      </a>
                    )}
                  </div>
                  <p className="text-slate-500">
                    Weight: {simResult.totalWeightKg} kg · Volume: {simResult.totalVolumeCbm} CBM · Distance: {simResult.distanceKm} km
                  </p>
                  {!simResult.requiresManualQuote && (
                    <div className="grid grid-cols-2 gap-1 pt-2 border-t border-slate-200">
                      <span>Base Fare: ₹{simResult.breakdown.baseFare}</span>
                      <span>Distance Charge: ₹{simResult.breakdown.distanceCharge}</span>
                      <span>Loading/Unloading: ₹{simResult.breakdown.loadingUnloadingCharge}</span>
                      <span>Labour: ₹{simResult.breakdown.labourCharge}</span>
                      <span>Floor Delivery: ₹{simResult.breakdown.floorDeliveryCharge}</span>
                      <span>Toll & Parking: ₹{simResult.breakdown.tollParkingCharge}</span>
                      <span>Special Handling: ₹{simResult.breakdown.specialHandlingCharge}</span>
                      <span className="font-bold text-emerald-700 text-sm col-span-2 pt-1 border-t border-slate-200">
                        Total Delivery Charge: ₹{simResult.breakdown.totalDeliveryCharge} (Rider Payout: ₹{simResult.driverPayout})
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Pending Manual Quotations */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">Oversized Orders — Manual Quotations</h3>
              {quoteOrders.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">No pending manual freight quotes.</p>
              ) : (
                <div className="space-y-3">
                  {quoteOrders.map((order) => (
                    <div key={order._id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">
                          #{order.orderNumber || order._id.slice(-8).toUpperCase()}
                        </span>
                        <button
                          onClick={() => openOrderInGoogleMaps(order._id)}
                          className="text-blue-600 font-semibold flex items-center gap-1 hover:underline"
                        >
                          Open in Google Maps <LuExternalLink size={12} />
                        </button>
                      </div>
                      <p className="text-slate-600">
                        Weight: {order.logistics?.totalWeightKg || 0} kg · Volume: {order.logistics?.totalVolumeCbm || 0} CBM · Distance: {order.logistics?.distanceKm || 0} km
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="number"
                          placeholder="Quote (₹)"
                          value={quoteInputs[order._id]?.quoteAmount ?? ''}
                          onChange={(e) =>
                            setQuoteInputs((prev) => ({
                              ...prev,
                              [order._id]: { ...(prev[order._id] || {}), quoteAmount: e.target.value }
                            }))
                          }
                          className="px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
                        />
                        <select
                          value={quoteInputs[order._id]?.vehicleTypeId ?? ''}
                          onChange={(e) =>
                            setQuoteInputs((prev) => ({
                              ...prev,
                              [order._id]: { ...(prev[order._id] || {}), vehicleTypeId: e.target.value }
                            }))
                          }
                          className="px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
                        >
                          <option value="">Select Vehicle</option>
                          {vehicles.map((v) => (
                            <option key={v._id} value={v._id}>
                              {v.name} ({v.maxWeightKg}kg)
                            </option>
                          ))}
                        </select>
                        <button
                          onClick={() => submitManualQuote(order._id)}
                          disabled={submittingQuoteId === order._id}
                          className="px-3 py-2 bg-emerald-600 text-white font-bold rounded-lg hover:bg-emerald-700 disabled:opacity-50"
                        >
                          {submittingQuoteId === order._id ? 'Saving...' : 'Send Quote'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Vehicle Add/Edit Modal */}
      {showVehicleModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {editingVehicle ? `Edit ${editingVehicle.name}` : 'Add Vehicle Type'}
              </h3>
              <button onClick={() => setShowVehicleModal(false)} className="text-slate-400 hover:text-slate-700">
                <LuX size={20} />
              </button>
            </div>
            <form onSubmit={handleSaveVehicle} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Vehicle Name</span>
                  <input
                    required
                    value={vehicleForm.name}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Code</span>
                  <input
                    required
                    value={vehicleForm.code}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, code: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Sort Order</span>
                  <input
                    type="number"
                    value={vehicleForm.sortOrder}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, sortOrder: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Max Weight (kg)</span>
                  <input
                    type="number"
                    required
                    value={vehicleForm.maxWeightKg}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, maxWeightKg: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </label>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Length (cm)</span>
                  <input
                    type="number"
                    required
                    value={vehicleForm.loadingDimensions.lengthCm}
                    onChange={(e) =>
                      setVehicleForm({
                        ...vehicleForm,
                        loadingDimensions: { ...vehicleForm.loadingDimensions, lengthCm: e.target.value }
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Width (cm)</span>
                  <input
                    type="number"
                    required
                    value={vehicleForm.loadingDimensions.widthCm}
                    onChange={(e) =>
                      setVehicleForm({
                        ...vehicleForm,
                        loadingDimensions: { ...vehicleForm.loadingDimensions, widthCm: e.target.value }
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Height (cm)</span>
                  <input
                    type="number"
                    required
                    value={vehicleForm.loadingDimensions.heightCm}
                    onChange={(e) =>
                      setVehicleForm({
                        ...vehicleForm,
                        loadingDimensions: { ...vehicleForm.loadingDimensions, heightCm: e.target.value }
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </label>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Base Fare (₹)</span>
                  <input
                    type="number"
                    required
                    value={vehicleForm.baseFare}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, baseFare: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Base Km</span>
                  <input
                    type="number"
                    value={vehicleForm.baseDistanceKm}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, baseDistanceKm: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Per Km Rate (₹)</span>
                  <input
                    type="number"
                    required
                    value={vehicleForm.perKmRate}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, perKmRate: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Rider Payout Type</span>
                  <select
                    value={vehicleForm.driverPayoutType}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, driverPayoutType: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed (₹)</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Rider Payout Value</span>
                  <input
                    type="number"
                    value={vehicleForm.driverPayoutValue}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, driverPayoutValue: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </label>
              </div>
              <label className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  checked={Boolean(vehicleForm.isActive)}
                  onChange={(e) => setVehicleForm({ ...vehicleForm, isActive: e.target.checked })}
                />
                Active for auto-selection
              </label>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowVehicleModal(false)}
                  className="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingVehicle}
                  className="px-5 py-2 rounded-lg bg-slate-900 text-white font-bold disabled:opacity-50"
                >
                  {savingVehicle ? 'Saving...' : 'Save Vehicle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PageWrapper>
  );
};

export default LogisticsManagementPage;
