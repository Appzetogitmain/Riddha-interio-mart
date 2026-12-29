import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PageWrapper from '../components/PageWrapper';
import api from '../../../shared/utils/api';
import { toast } from 'react-hot-toast';
import {
  LuArrowLeft,
  LuTruck,
  LuUser,
  LuCheck,
  LuSettings,
  LuScale,
  LuRuler,
  LuWallet
} from 'react-icons/lu';

const INITIAL_FORM = {
  fullName: '',
  email: '',
  phone: '',
  password: '',
  vehicleTypeId: '',
  vehicleType: 'Bike',
  vehicleNumber: ''
};

const AddDeliveryBoyPage = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [vehicleTypes, setVehicleTypes] = useState([]);
  const [loadingVehicles, setLoadingVehicles] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const fetchVehicles = async () => {
      try {
        setLoadingVehicles(true);
        const { data } = await api.get('/logistics/vehicles');
        if (data?.success) {
          setVehicleTypes(data.data || []);
        }
      } catch (err) {
        console.error('Failed to fetch admin vehicles:', err);
        toast.error('Failed to load vehicle types');
      } finally {
        setLoadingVehicles(false);
      }
    };
    fetchVehicles();
  }, []);

  const selectedVehicle = vehicleTypes.find((v) => v._id === form.vehicleTypeId) || null;

  const handleVehicleSelect = (vtId) => {
    const vt = vehicleTypes.find((v) => v._id === vtId);
    setForm((prev) => ({
      ...prev,
      vehicleTypeId: vtId,
      vehicleType: vt?.legacyCategory || 'Bike'
    }));
    if (errors.vehicleTypeId) {
      setErrors((prev) => ({ ...prev, vehicleTypeId: undefined }));
    }
  };

  const validate = () => {
    const next = {};
    const cleanName = form.fullName.trim();
    const cleanEmail = form.email.trim();
    const cleanPhone = form.phone.replace(/\D/g, '');

    if (!cleanName || cleanName.length < 2) {
      next.fullName = 'Enter a valid full name (at least 2 characters)';
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      next.email = 'Enter a valid email address';
    }
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      next.phone = 'Enter a valid 10-digit mobile number starting with 6–9';
    }
    if (!form.password || form.password.length < 6) {
      next.password = 'Password must be at least 6 characters';
    }
    if (!form.vehicleTypeId) {
      next.vehicleTypeId = 'Please select a vehicle type added by Admin';
    }
    return next;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      toast.error(Object.values(validationErrors)[0]);
      return;
    }

    try {
      setSubmitting(true);
      const { data } = await api.post('/delivery/register', {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.replace(/\D/g, ''),
        password: form.password,
        vehicleTypeId: form.vehicleTypeId,
        vehicleType: selectedVehicle?.legacyCategory || form.vehicleType || 'Bike',
        vehicleNumber: form.vehicleNumber.trim().toUpperCase()
      });

      const createdId = data?.data?._id || data?.user?._id;
      if (createdId) {
        await api.put(`/delivery/${createdId}/approve`, { approvalStatus: 'Approved' }).catch(() => {});
      }

      toast.success('Delivery boy added & activated!');
      navigate('/admin/delivery');
    } catch (err) {
      toast.error(err.response?.data?.message || err.response?.data?.error || 'Failed to add delivery boy');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageWrapper>
      <div className="w-full max-w-4xl mx-auto space-y-6 pb-12">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center gap-3">
            <Link
              to="/admin/delivery"
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
              title="Back to Manage Delivery"
            >
              <LuArrowLeft size={18} />
            </Link>
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-slate-800 flex items-center gap-2">
                <LuUser className="text-[var(--color-primary)]" size={20} />
                Add Delivery Boy
              </h1>
              <p className="text-[11px] text-slate-500 font-semibold mt-0.5">
                Register &amp; activate a delivery partner using Admin-configured vehicles
              </p>
            </div>
          </div>

          <Link
            to="/admin/delivery/logistics"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-colors"
          >
            <LuSettings size={14} />
            Manage Admin Vehicles
          </Link>
        </div>

        {/* Form Card */}
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
          {/* Personal & Login Details */}
          <div className="space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
              <LuUser size={14} className="text-[var(--color-primary)]" />
              Partner Account &amp; Contact Details
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Full Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Rajesh Kumar"
                  value={form.fullName}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, fullName: e.target.value }));
                    if (errors.fullName) setErrors((er) => ({ ...er, fullName: undefined }));
                  }}
                  className={`w-full bg-slate-50 border rounded-xl px-3.5 py-2.5 text-sm font-medium focus:outline-none ${
                    errors.fullName ? 'border-rose-400 focus:border-rose-500' : 'border-slate-200 focus:border-[var(--color-primary)]'
                  }`}
                  required
                />
                {errors.fullName && <p className="text-[11px] text-rose-600 mt-1">{errors.fullName}</p>}
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Email Address *</label>
                <input
                  type="email"
                  placeholder="e.g. partner@riddhamart.com"
                  value={form.email}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, email: e.target.value }));
                    if (errors.email) setErrors((er) => ({ ...er, email: undefined }));
                  }}
                  className={`w-full bg-slate-50 border rounded-xl px-3.5 py-2.5 text-sm font-medium focus:outline-none ${
                    errors.email ? 'border-rose-400 focus:border-rose-500' : 'border-slate-200 focus:border-[var(--color-primary)]'
                  }`}
                  required
                />
                {errors.email && <p className="text-[11px] text-rose-600 mt-1">{errors.email}</p>}
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">10-Digit Phone Number *</label>
                <input
                  type="tel"
                  maxLength={10}
                  placeholder="10-digit mobile number"
                  value={form.phone}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, phone: e.target.value.replace(/\D/g, '') }));
                    if (errors.phone) setErrors((er) => ({ ...er, phone: undefined }));
                  }}
                  className={`w-full bg-slate-50 border rounded-xl px-3.5 py-2.5 text-sm font-medium focus:outline-none ${
                    errors.phone ? 'border-rose-400 focus:border-rose-500' : 'border-slate-200 focus:border-[var(--color-primary)]'
                  }`}
                  required
                />
                {errors.phone && <p className="text-[11px] text-rose-600 mt-1">{errors.phone}</p>}
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Login Password (min 6 chars) *</label>
                <input
                  type="password"
                  minLength={6}
                  placeholder="Enter password"
                  value={form.password}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, password: e.target.value }));
                    if (errors.password) setErrors((er) => ({ ...er, password: undefined }));
                  }}
                  className={`w-full bg-slate-50 border rounded-xl px-3.5 py-2.5 text-sm font-medium focus:outline-none ${
                    errors.password ? 'border-rose-400 focus:border-rose-500' : 'border-slate-200 focus:border-[var(--color-primary)]'
                  }`}
                  required
                />
                {errors.password && <p className="text-[11px] text-rose-600 mt-1">{errors.password}</p>}
              </div>
            </div>
          </div>

          {/* Vehicle Assignment (from Admin Vehicle Master) */}
          <div className="pt-5 border-t border-slate-100 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
                <LuTruck size={14} className="text-[var(--color-primary)]" />
                Vehicle Selection (Admin Fleet Master)
              </h2>
              {loadingVehicles && <span className="text-[11px] text-slate-400">Loading vehicles...</span>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Vehicle Type *</label>
                <select
                  value={form.vehicleTypeId}
                  onChange={(e) => handleVehicleSelect(e.target.value)}
                  disabled={loadingVehicles}
                  className={`w-full bg-slate-50 border rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-800 focus:outline-none ${
                    errors.vehicleTypeId ? 'border-rose-400 focus:border-rose-500' : 'border-slate-200 focus:border-[var(--color-primary)]'
                  }`}
                  required
                >
                  <option value="">Select Admin Vehicle...</option>
                  {vehicleTypes.map((vt) => (
                    <option key={vt._id} value={vt._id}>
                      {vt.name} (Up to {vt.maxWeightKg} kg)
                    </option>
                  ))}
                </select>
                {errors.vehicleTypeId && <p className="text-[11px] text-rose-600 mt-1">{errors.vehicleTypeId}</p>}
                {!loadingVehicles && vehicleTypes.length === 0 && (
                  <p className="text-[11px] text-amber-600 mt-1">
                    No active vehicles found.{' '}
                    <Link to="/admin/delivery/logistics" className="underline font-semibold">
                      Add a vehicle in Logistics Management
                    </Link>
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Vehicle Number</label>
                <input
                  type="text"
                  placeholder="e.g. MP09AB1234"
                  value={form.vehicleNumber}
                  onChange={(e) => setForm((p) => ({ ...p, vehicleNumber: e.target.value.toUpperCase() }))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-medium uppercase focus:outline-none focus:border-[var(--color-primary)]"
                />
              </div>
            </div>

            {/* Preview of Admin-configured Vehicle Specs */}
            {selectedVehicle && (
              <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                    <LuScale size={11} /> Max Capacity
                  </p>
                  <p className="text-sm font-bold text-slate-800 mt-0.5">{selectedVehicle.maxWeightKg} kg</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                    <LuRuler size={11} /> Cargo Bay (cm)
                  </p>
                  <p className="text-sm font-bold text-slate-800 mt-0.5">
                    {selectedVehicle.loadingDimensions?.lengthCm || 0} × {selectedVehicle.loadingDimensions?.widthCm || 0} × {selectedVehicle.loadingDimensions?.heightCm || 0}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                    <LuWallet size={11} /> Rate Card
                  </p>
                  <p className="text-sm font-bold text-slate-800 mt-0.5">
                    ₹{selectedVehicle.baseFare} + ₹{selectedVehicle.perKmRate}/km
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">Dispatch Category</p>
                  <p className="text-sm font-bold text-slate-800 mt-0.5">{selectedVehicle.legacyCategory || 'Van'}</p>
                </div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <Link
              to="/admin/delivery"
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[var(--color-primary)] text-white text-xs font-bold hover:opacity-90 disabled:opacity-50 shadow-sm cursor-pointer"
            >
              <LuCheck size={15} />
              {submitting ? 'Adding & Activating...' : 'Add & Activate Delivery Boy'}
            </button>
          </div>
        </form>
      </div>
    </PageWrapper>
  );
};

export default AddDeliveryBoyPage;
