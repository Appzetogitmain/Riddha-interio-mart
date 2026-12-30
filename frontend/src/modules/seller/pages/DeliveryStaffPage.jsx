import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import PageWrapper from '../components/PageWrapper';
import api from '../../../shared/utils/api';
import toast from 'react-hot-toast';
import {
  LuTruck, LuPlus, LuSearch, LuPhone, LuCar, LuWallet,
  LuPackage, LuRotateCcw, LuCalendar, LuMapPin, LuTrash2, LuChevronDown, LuCheck, LuX, LuPencil
} from 'react-icons/lu';
import { showConfirmModal } from '../../../shared/components/GlobalDialogProvider';
import Pagination, { usePagination } from '../../../shared/components/Pagination';

const fmtCurrency = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const fmtDateTime = (d) =>
  d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

const DeliveryStaffPage = ({ defaultOpenVehicleForm = false }) => {
  const [loading, setLoading] = useState(true);
  const [partners, setPartners] = useState([]);
  const [summary, setSummary] = useState({ totalStaff: 0, totalInAppPartners: 0, totalAssignedOrders: 0, totalReturnedOrders: 0 });

  // Searchable dropdown state
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [partnerSearch, setPartnerSearch] = useState('');
  const [selectedPartnerKey, setSelectedPartnerKey] = useState('all');
  const [detailPartnerKey, setDetailPartnerKey] = useState(null);

  // Filters
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'seller-managed' | 'in-app'
  const [orderStatusFilter, setOrderStatusFilter] = useState('all'); // 'all' | 'active' | 'delivered' | 'returned'
  const [paymentFilter, setPaymentFilter] = useState('all'); // 'all' | 'cod' | 'online'
  const [orderSearch, setOrderSearch] = useState('');
  const [modalOrderSearch, setModalOrderSearch] = useState('');
  const [modalOrderStatus, setModalOrderStatus] = useState('all');

  useEffect(() => {
    setModalOrderSearch('');
    setModalOrderStatus('all');
  }, [detailPartnerKey]);

  // Add / Edit Staff Form
  const formRef = useRef(null);
  const [showAddForm, setShowAddForm] = useState(Boolean(defaultOpenVehicleForm));
  const [editingStaffId, setEditingStaffId] = useState(null);

  useEffect(() => {
    if (defaultOpenVehicleForm) {
      setEditingStaffId(null);
      setNewStaff(EMPTY_STAFF);
      setFormErrors({});
      setShowAddForm(true);
    }
  }, [defaultOpenVehicleForm]);
  const [saving, setSaving] = useState(false);
  const [vehicleTypes, setVehicleTypes] = useState([]);
  const EMPTY_STAFF = {
    name: '',
    phone: '',
    vehicleNumber: '',
    drivingLicense: '',
    vehicleTypeId: '',
    vehicleTypeName: '',
    maxWeightKg: '',
    lengthCm: '',
    widthCm: '',
    heightCm: '',
    baseFare: '',
    baseDistanceKm: '',
    perKmRate: '',
    minimumFare: ''
  };
  const [newStaff, setNewStaff] = useState(EMPTY_STAFF);
  const [formErrors, setFormErrors] = useState({});

  const fetchOverview = async () => {
    try {
      setLoading(true);
      const [res, vtRes] = await Promise.all([
        api.get('/seller/staff/overview'),
        api.get('/logistics/vehicles').catch(() => null)
      ]);
      if (res.data?.success) {
        setPartners(res.data.data?.partners || []);
        setSummary(res.data.data?.summary || {});
      }
      if (vtRes?.data?.success) {
        setVehicleTypes(vtRes.data.data || []);
      }
    } catch (err) {
      console.error('Failed to fetch delivery staff overview:', err);
      toast.error('Failed to load delivery staff data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  const handleVehicleTypeSelect = (vtId) => {
    if (vtId === 'custom') {
      setNewStaff((s) => ({
        ...s,
        vehicleTypeId: 'custom',
        vehicleTypeName: vehicleTypes.some((v) => v.name === s.vehicleTypeName) ? '' : s.vehicleTypeName
      }));
      return;
    }
    const vt = vehicleTypes.find((v) => v._id === vtId);
    if (!vt) {
      setNewStaff((s) => ({ ...s, vehicleTypeId: '', vehicleTypeName: '' }));
      return;
    }
    setNewStaff((s) => ({
      ...s,
      vehicleTypeId: vt._id,
      vehicleTypeName: vt.name,
      maxWeightKg: String(vt.maxWeightKg ?? ''),
      lengthCm: String(vt.loadingDimensions?.lengthCm ?? ''),
      widthCm: String(vt.loadingDimensions?.widthCm ?? ''),
      heightCm: String(vt.loadingDimensions?.heightCm ?? ''),
      baseFare: String(vt.baseFare ?? ''),
      baseDistanceKm: String(vt.baseDistanceKm ?? ''),
      perKmRate: String(vt.perKmRate ?? ''),
      minimumFare: String(vt.minimumFare ?? '')
    }));
  };

  const validateStaffForm = (data) => {
    const errors = {};
    const cleanName = (data.name || '').trim();
    const cleanPhone = (data.phone || '').replace(/\D/g, '');
    const cleanVehicleNo = (data.vehicleNumber || '').replace(/[\s-]/g, '').toUpperCase();
    const cleanDL = (data.drivingLicense || '').trim().toUpperCase();

    if (!cleanName || !/^[A-Za-z][A-Za-z\s.'-]{1,59}$/.test(cleanName)) {
      errors.name = 'Enter a valid name (letters only, 2–60 chars)';
    }
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      errors.phone = 'Enter a valid 10-digit mobile number (starts with 6–9)';
    }
    if (cleanVehicleNo && !/^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}$/.test(cleanVehicleNo)) {
      errors.vehicleNumber = 'Invalid format (e.g. MP09AB1234)';
    }
    if (cleanDL && !/^[A-Z]{2}[0-9]{2}[\s-]?[0-9]{4,11}$/.test(cleanDL)) {
      errors.drivingLicense = 'Invalid DL format (e.g. MP09 20200012345)';
    }
    if (!data.vehicleTypeId) {
      errors.vehicleTypeId = 'Select a vehicle type for fare calculation';
    } else if (data.vehicleTypeId === 'custom' && !(data.vehicleTypeName || '').trim()) {
      errors.vehicleTypeName = 'Enter custom vehicle name';
    }
    return errors;
  };

  const openAddStaffForm = () => {
    setEditingStaffId(null);
    setNewStaff(EMPTY_STAFF);
    setFormErrors({});
    setShowAddForm(true);
  };

  const openEditStaffForm = (staff) => {
    const matchedVt = staff.vehicleTypeId
      ? vehicleTypes.find((v) => String(v._id) === String(staff.vehicleTypeId))
      : null;
    setEditingStaffId(staff.id);
    setNewStaff({
      name: staff.name || '',
      phone: staff.phone || '',
      vehicleNumber: staff.vehicleNumber || '',
      drivingLicense: staff.drivingLicense || '',
      vehicleTypeId: matchedVt ? String(matchedVt._id) : (staff.vehicleTypeName ? 'custom' : ''),
      vehicleTypeName: staff.vehicleTypeName || '',
      maxWeightKg: staff.maxWeightKg > 0 ? String(staff.maxWeightKg) : '',
      lengthCm: staff.loadingDimensions?.lengthCm ? String(staff.loadingDimensions.lengthCm) : '',
      widthCm: staff.loadingDimensions?.widthCm ? String(staff.loadingDimensions.widthCm) : '',
      heightCm: staff.loadingDimensions?.heightCm ? String(staff.loadingDimensions.heightCm) : '',
      baseFare: staff.baseFare !== null && staff.baseFare !== undefined ? String(staff.baseFare) : '',
      baseDistanceKm: staff.baseDistanceKm !== null && staff.baseDistanceKm !== undefined ? String(staff.baseDistanceKm) : '',
      perKmRate: staff.perKmRate !== null && staff.perKmRate !== undefined ? String(staff.perKmRate) : '',
      minimumFare: staff.minimumFare !== null && staff.minimumFare !== undefined ? String(staff.minimumFare) : ''
    });
    setFormErrors({});
    setShowAddForm(true);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const handleAddStaff = async (e) => {
    e.preventDefault();
    const errors = validateStaffForm(newStaff);
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) {
      toast.error(Object.values(errors)[0]);
      return;
    }
    try {
      setSaving(true);
      const payload = {
        name: newStaff.name.trim(),
        phone: newStaff.phone.replace(/\D/g, ''),
        vehicleNumber: newStaff.vehicleNumber.replace(/[\s-]/g, '').toUpperCase(),
        drivingLicense: newStaff.drivingLicense.trim().toUpperCase(),
        vehicleTypeId: newStaff.vehicleTypeId === 'custom' ? null : newStaff.vehicleTypeId,
        vehicleTypeName: (newStaff.vehicleTypeName || '').trim(),
        maxWeightKg: newStaff.maxWeightKg !== '' ? Number(newStaff.maxWeightKg) : undefined,
        loadingDimensions: {
          lengthCm: Number(newStaff.lengthCm) || 0,
          widthCm: Number(newStaff.widthCm) || 0,
          heightCm: Number(newStaff.heightCm) || 0
        },
        baseFare: newStaff.baseFare !== '' ? Number(newStaff.baseFare) : undefined,
        baseDistanceKm: newStaff.baseDistanceKm !== '' ? Number(newStaff.baseDistanceKm) : undefined,
        perKmRate: newStaff.perKmRate !== '' ? Number(newStaff.perKmRate) : undefined,
        minimumFare: newStaff.minimumFare !== '' ? Number(newStaff.minimumFare) : undefined
      };
      const res = editingStaffId
        ? await api.put(`/seller/staff/${editingStaffId}`, payload)
        : await api.post('/seller/staff', payload);
      if (res.data?.success) {
        toast.success(editingStaffId ? 'Delivery staff updated successfully' : 'Delivery staff & vehicle added successfully');
        setNewStaff(EMPTY_STAFF);
        setEditingStaffId(null);
        setFormErrors({});
        setShowAddForm(false);
        await fetchOverview();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save delivery staff');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteStaff = async (staffId, name) => {
    const ok = await showConfirmModal(`Remove "${name}" from your delivery staff?`, {
      title: 'Remove Delivery Staff',
      confirmText: 'Remove',
      variant: 'danger'
    });
    if (!ok) return;
    try {
      await api.delete(`/seller/staff/${staffId}`);
      toast.success('Staff removed');
      if (selectedPartnerKey === `staff:${staffId}`) setSelectedPartnerKey('all');
      fetchOverview();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to remove staff');
    }
  };

  const dropdownPartners = useMemo(() => {
    const q = partnerSearch.trim().toLowerCase();
    return partners.filter((p) => {
      if (typeFilter !== 'all' && p.type !== typeFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q) ||
        (p.vehicleNumber || '').toLowerCase().includes(q)
      );
    });
  }, [partners, typeFilter, partnerSearch]);

  const sellerStaffList = useMemo(
    () => partners.filter((p) => p.type === 'seller-managed'),
    [partners]
  );

  const selectedPartner = useMemo(
    () => partners.find((p) => p.key === selectedPartnerKey) || null,
    [partners, selectedPartnerKey]
  );

  const detailPartner = useMemo(
    () => partners.find((p) => p.key === detailPartnerKey) || null,
    [partners, detailPartnerKey]
  );

  const visibleOrders = useMemo(() => {
    const sourcePartners = selectedPartner
      ? [selectedPartner]
      : partners.filter((p) => typeFilter === 'all' || p.type === typeFilter);

    const rows = [];
    sourcePartners.forEach((p) => {
      (p.orders || []).forEach((o) => {
        rows.push({ ...o, partnerName: p.name, partnerPhone: p.phone, partnerType: p.type, partnerKey: p.key });
      });
    });

    const q = orderSearch.trim().toLowerCase();
    return rows
      .filter((r) => {
        if (orderStatusFilter === 'delivered' && r.status !== 'Delivered') return false;
        if (orderStatusFilter === 'active' && (r.status === 'Delivered' || r.status === 'Cancelled')) return false;
        if (orderStatusFilter === 'returned' && !r.isReturned) return false;
        const pm = String(r.paymentMethod || '').toLowerCase();
        if (paymentFilter === 'cod' && !pm.includes('cod') && !pm.includes('cash')) return false;
        if (paymentFilter === 'online' && (pm.includes('cod') || pm.includes('cash'))) return false;
        if (!q) return true;
        return (
          r.orderNumber.toLowerCase().includes(q) ||
          r.customerName.toLowerCase().includes(q) ||
          r.partnerName.toLowerCase().includes(q) ||
          (r.city || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.assignedAt || 0) - new Date(a.assignedAt || 0));
  }, [partners, selectedPartner, typeFilter, orderStatusFilter, paymentFilter, orderSearch]);

  const { pageItems: pagedVisibleOrders, paginationProps: pagerVisibleOrders } = usePagination(
    visibleOrders,
    10,
    `${selectedPartnerKey}-${typeFilter}-${orderStatusFilter}-${paymentFilter}-${orderSearch}`
  );

  const modalFilteredOrders = useMemo(() => {
    const q = modalOrderSearch.trim().toLowerCase();
    return [...(detailPartner?.orders || [])]
      .filter((o) => {
        if (modalOrderStatus === 'delivered' && o.status !== 'Delivered') return false;
        if (modalOrderStatus === 'active' && (o.status === 'Delivered' || o.status === 'Cancelled')) return false;
        if (modalOrderStatus === 'returned' && !o.isReturned) return false;
        if (!q) return true;
        return (
          String(o.orderNumber || '').toLowerCase().includes(q) ||
          String(o.customerName || '').toLowerCase().includes(q) ||
          String(o.city || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.assignedAt || 0) - new Date(a.assignedAt || 0));
  }, [detailPartner, modalOrderSearch, modalOrderStatus]);

  const { pageItems: pagedModalOrders, paginationProps: pagerModalOrders } = usePagination(
    modalFilteredOrders,
    10,
    `${detailPartnerKey}-${modalOrderStatus}-${modalOrderSearch}`
  );

  return (
    <PageWrapper>
      <div className="w-full space-y-6 pb-16">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Delivery Staff &amp; Partner History</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Add your delivery staff, search all in-app &amp; own partners, and track assigned orders, distance, payments, returns &amp; wallet.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/seller/assign-delivery"
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold"
            >
              Assign Pending Orders
            </Link>
            <button
              type="button"
              onClick={() => (showAddForm && !editingStaffId ? setShowAddForm(false) : openAddStaffForm())}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#189D91] hover:bg-[#14847a] text-white text-xs font-bold shadow-sm cursor-pointer"
            >
              <LuPlus size={15} />
              Add Delivery Staff
            </button>
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
            <p className="text-[10px] font-bold uppercase text-slate-400">My Delivery Staff</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{summary.totalStaff || 0}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
            <p className="text-[10px] font-bold uppercase text-slate-400">In-App Delivery Boys</p>
            <p className="text-2xl font-black text-[#189D91] mt-1">{summary.totalInAppPartners || 0}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
            <p className="text-[10px] font-bold uppercase text-slate-400">Total Assigned Orders</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{summary.totalAssignedOrders || 0}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
            <p className="text-[10px] font-bold uppercase text-slate-400">Returned Orders</p>
            <p className="text-2xl font-black text-rose-600 mt-1">{summary.totalReturnedOrders || 0}</p>
          </div>
        </div>

        {/* Add Delivery Staff Form */}
        {showAddForm && (
          <form ref={formRef} onSubmit={handleAddStaff} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-5 scroll-mt-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {editingStaffId ? 'Edit Delivery Staff & Vehicle Details' : 'Add New Delivery Staff & Vehicle Details'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Provide the delivery boy&apos;s details and vehicle configuration so the system can calculate accurate logistics fares.
              </p>
            </div>

            {/* Staff Personal & License Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Full Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Rajesh Kumar"
                  maxLength={60}
                  value={newStaff.name}
                  onChange={(e) => {
                    const val = e.target.value.replace(/[^A-Za-z\s.'-]/g, '');
                    setNewStaff((s) => ({ ...s, name: val }));
                    if (formErrors.name) setFormErrors((er) => ({ ...er, name: undefined }));
                  }}
                  className={`w-full bg-slate-50 border rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none ${
                    formErrors.name ? 'border-rose-400 focus:border-rose-500' : 'border-slate-200 focus:border-[#189D91]'
                  }`}
                  required
                />
                {formErrors.name && <p className="text-[11px] text-rose-600 mt-1">{formErrors.name}</p>}
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Phone Number *</label>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="10-digit mobile number"
                  value={newStaff.phone}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                    setNewStaff((s) => ({ ...s, phone: val }));
                    if (formErrors.phone) setFormErrors((er) => ({ ...er, phone: undefined }));
                  }}
                  className={`w-full bg-slate-50 border rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none ${
                    formErrors.phone ? 'border-rose-400 focus:border-rose-500' : 'border-slate-200 focus:border-[#189D91]'
                  }`}
                  required
                />
                {formErrors.phone && <p className="text-[11px] text-rose-600 mt-1">{formErrors.phone}</p>}
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Vehicle Number</label>
                <input
                  type="text"
                  maxLength={13}
                  placeholder="e.g. MP09AB1234"
                  value={newStaff.vehicleNumber}
                  onChange={(e) => {
                    const val = e.target.value.toUpperCase().replace(/[^A-Z0-9\s-]/g, '');
                    setNewStaff((s) => ({ ...s, vehicleNumber: val }));
                    if (formErrors.vehicleNumber) setFormErrors((er) => ({ ...er, vehicleNumber: undefined }));
                  }}
                  className={`w-full bg-slate-50 border rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none ${
                    formErrors.vehicleNumber ? 'border-rose-400 focus:border-rose-500' : 'border-slate-200 focus:border-[#189D91]'
                  }`}
                />
                {formErrors.vehicleNumber && <p className="text-[11px] text-rose-600 mt-1">{formErrors.vehicleNumber}</p>}
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Driving License No.</label>
                <input
                  type="text"
                  maxLength={20}
                  placeholder="e.g. MP09 20200012345"
                  value={newStaff.drivingLicense}
                  onChange={(e) => {
                    const val = e.target.value.toUpperCase().replace(/[^A-Z0-9\s-]/g, '');
                    setNewStaff((s) => ({ ...s, drivingLicense: val }));
                    if (formErrors.drivingLicense) setFormErrors((er) => ({ ...er, drivingLicense: undefined }));
                  }}
                  className={`w-full bg-slate-50 border rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none ${
                    formErrors.drivingLicense ? 'border-rose-400 focus:border-rose-500' : 'border-slate-200 focus:border-[#189D91]'
                  }`}
                />
                {formErrors.drivingLicense && <p className="text-[11px] text-rose-600 mt-1">{formErrors.drivingLicense}</p>}
              </div>
            </div>

            {/* Vehicle Type, Capacity & Logistics Fare Details */}
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <p className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <LuTruck size={14} className="text-[#189D91]" />
                Vehicle Capacity &amp; Logistics Fare Rate Card
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div className="sm:col-span-2 lg:col-span-1">
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Vehicle Type *</label>
                  <select
                    value={newStaff.vehicleTypeId}
                    onChange={(e) => handleVehicleTypeSelect(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#189D91]"
                    required
                  >
                    <option value="">Select Vehicle...</option>
                    {vehicleTypes.map((vt) => (
                      <option key={vt._id} value={vt._id}>
                        {vt.name} (Up to {vt.maxWeightKg} kg)
                      </option>
                    ))}
                    <option value="custom">+ Other / Custom Vehicle</option>
                  </select>
                  {newStaff.vehicleTypeId === 'custom' && (
                    <div className="mt-2">
                      <input
                        type="text"
                        placeholder="Enter vehicle name (e.g. E-Rickshaw, Tempo)"
                        value={newStaff.vehicleTypeName}
                        onChange={(e) => {
                          const val = e.target.value;
                          setNewStaff((s) => ({ ...s, vehicleTypeName: val }));
                          setFormErrors((prev) => ({ ...prev, vehicleTypeName: undefined }));
                        }}
                        className={`w-full bg-slate-50 border rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none ${
                          formErrors.vehicleTypeName ? 'border-rose-400 focus:border-rose-500' : 'border-slate-200 focus:border-[#189D91]'
                        }`}
                        required
                      />
                      {formErrors.vehicleTypeName && (
                        <p className="text-[11px] text-rose-600 mt-1">{formErrors.vehicleTypeName}</p>
                      )}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Max Weight (kg)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 750"
                    value={newStaff.maxWeightKg}
                    onChange={(e) => setNewStaff((s) => ({ ...s, maxWeightKg: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#189D91]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Length (cm)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 215"
                    value={newStaff.lengthCm}
                    onChange={(e) => setNewStaff((s) => ({ ...s, lengthCm: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#189D91]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Width (cm)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 145"
                    value={newStaff.widthCm}
                    onChange={(e) => setNewStaff((s) => ({ ...s, widthCm: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#189D91]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Height (cm)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 125"
                    value={newStaff.heightCm}
                    onChange={(e) => setNewStaff((s) => ({ ...s, heightCm: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#189D91]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Base Fare (₹)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 300"
                    value={newStaff.baseFare}
                    onChange={(e) => setNewStaff((s) => ({ ...s, baseFare: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#189D91]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Base Distance (km)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 2"
                    value={newStaff.baseDistanceKm}
                    onChange={(e) => setNewStaff((s) => ({ ...s, baseDistanceKm: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#189D91]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Per-Km Rate (₹/km)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 24"
                    value={newStaff.perKmRate}
                    onChange={(e) => setNewStaff((s) => ({ ...s, perKmRate: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#189D91]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Minimum Fare (₹)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 300"
                    value={newStaff.minimumFare}
                    onChange={(e) => setNewStaff((s) => ({ ...s, minimumFare: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#189D91]"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => { setShowAddForm(false); setEditingStaffId(null); setFormErrors({}); }}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-[#189D91] hover:bg-[#14847a] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saving...' : editingStaffId ? 'Update Staff' : 'Save Staff'}
              </button>
            </div>
          </form>
        )}

        {/* Searchable Partner Dropdown + Filters */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          {/* Searchable Delivery Partner Dropdown */}
          <div className="md:col-span-4 relative">
            <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">
              Select Delivery Partner / Staff (Searchable)
            </label>
            <button
              type="button"
              onClick={() => setDropdownOpen((o) => !o)}
              className="w-full flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 cursor-pointer"
            >
              <span className="truncate">
                {selectedPartner
                  ? `${selectedPartner.name} (${selectedPartner.type === 'in-app' ? 'In-App' : 'My Staff'})`
                  : `All Delivery Partners (${partners.length})`}
              </span>
              <LuChevronDown size={14} className="shrink-0 text-slate-500" />
            </button>

            {dropdownOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setDropdownOpen(false)} />
                <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-2xl shadow-xl z-40 overflow-hidden">
                  <div className="p-2 border-b border-slate-100">
                    <div className="relative">
                      <LuSearch size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={partnerSearch}
                        onChange={(e) => setPartnerSearch(e.target.value)}
                        placeholder="Search by name, phone, vehicle..."
                        className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-[#189D91]"
                        autoFocus
                      />
                    </div>
                  </div>
                  <div className="max-h-60 overflow-y-auto divide-y divide-slate-50">
                    <button
                      type="button"
                      onClick={() => { setSelectedPartnerKey('all'); setDropdownOpen(false); }}
                      className="w-full px-3.5 py-2.5 text-left text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center justify-between cursor-pointer"
                    >
                      <span>All Delivery Partners</span>
                      {selectedPartnerKey === 'all' && <LuCheck size={14} className="text-[#189D91]" />}
                    </button>
                    {dropdownPartners.map((p) => (
                      <button
                        key={p.key}
                        type="button"
                        onClick={() => { setSelectedPartnerKey(p.key); setDropdownOpen(false); }}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">{p.name}</p>
                          <p className="text-[10px] text-slate-500">
                            {p.phone} · {p.type === 'in-app' ? 'In-App' : 'My Staff'} · {p.stats.totalAssigned} orders
                          </p>
                        </div>
                        {selectedPartnerKey === p.key && <LuCheck size={14} className="text-[#189D91] shrink-0" />}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="md:col-span-2">
            <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Partner Type</label>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-700"
            >
              <option value="all">All Types</option>
              <option value="seller-managed">My Delivery Staff</option>
              <option value="in-app">In-App Delivery Boys</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Order Filter</label>
            <select
              value={orderStatusFilter}
              onChange={(e) => setOrderStatusFilter(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-700"
            >
              <option value="all">All Assigned</option>
              <option value="active">Active / In Transit</option>
              <option value="delivered">Delivered</option>
              <option value="returned">Returned Orders</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Payment</label>
            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-700"
            >
              <option value="all">All Payments</option>
              <option value="cod">COD</option>
              <option value="online">Online / Prepaid</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Search Orders</label>
            <div className="relative">
              <LuSearch size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Order ID, customer, city..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#189D91]"
              />
            </div>
          </div>
        </div>

        {/* Selected Partner Details + Wallet */}
        {selectedPartner && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-slate-900">{selectedPartner.name}</h2>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    selectedPartner.type === 'in-app' ? 'bg-teal-50 text-[#189D91]' : 'bg-slate-100 text-slate-700'
                  }`}>
                    {selectedPartner.type === 'in-app' ? 'In-App Partner' : 'My Delivery Staff'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-4 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1"><LuPhone size={12} /> {selectedPartner.phone || '—'}</span>
                  {selectedPartner.vehicleTypeName && (
                    <span className="inline-flex items-center gap-1">
                      <LuTruck size={12} /> {selectedPartner.vehicleTypeName}
                      {selectedPartner.maxWeightKg > 0 ? ` (${selectedPartner.maxWeightKg} kg)` : ''}
                    </span>
                  )}
                  {selectedPartner.vehicleNumber && (
                    <span className="inline-flex items-center gap-1"><LuCar size={12} /> {selectedPartner.vehicleNumber}</span>
                  )}
                  {selectedPartner.baseFare !== null && selectedPartner.baseFare !== undefined && (
                    <span className="inline-flex items-center gap-1 text-[#189D91] font-semibold">
                      Fare: ₹{selectedPartner.baseFare} ({selectedPartner.baseDistanceKm ?? 2}km) + ₹{selectedPartner.perKmRate ?? 0}/km
                    </span>
                  )}
                  {selectedPartner.drivingLicense && <span>DL: {selectedPartner.drivingLicense}</span>}
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <div className="px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                  <span className="text-slate-400 block text-[10px] font-bold uppercase">Orders Assigned</span>
                  <strong className="text-slate-900">{selectedPartner.stats.totalAssigned}</strong>
                  <span className="text-slate-500 ml-1">({selectedPartner.stats.delivered} Delivered, {selectedPartner.stats.returned} Returned)</span>
                </div>
                <div className="px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                  <span className="text-slate-400 block text-[10px] font-bold uppercase">Order Payments</span>
                  <strong className="text-slate-900">{fmtCurrency(selectedPartner.stats.totalOrderValue)}</strong>
                  <span className="text-slate-500 ml-1">(COD: {fmtCurrency(selectedPartner.stats.totalCodCollected)})</span>
                </div>
                {selectedPartner.wallet && (
                  <div className="px-4 py-2 rounded-xl bg-teal-50 border border-teal-200 text-xs">
                    <span className="text-[#189D91] block text-[10px] font-bold uppercase">Partner Wallet</span>
                    <strong className="text-slate-900">{fmtCurrency(selectedPartner.wallet.earningsBalance)}</strong>
                    <span className="text-slate-600 ml-1">(Total Earned: {fmtCurrency(selectedPartner.wallet.totalEarned)})</span>
                  </div>
                )}
                {selectedPartner.type === 'seller-managed' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditStaffForm(selectedPartner)}
                      className="px-3 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <LuPencil size={13} /> Edit Staff
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteStaff(selectedPartner.id, selectedPartner.name)}
                      className="px-3 py-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <LuTrash2 size={13} /> Remove Staff
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* My Delivery Staff List (with Edit & Remove) */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                My Delivery Staff ({sellerStaffList.length})
              </h3>
              <p className="text-[11px] text-slate-500">
                Self-managed delivery boys with their vehicle configuration and logistics rate cards.
              </p>
            </div>
            <button
              type="button"
              onClick={openAddStaffForm}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#189D91]/10 text-[#189D91] hover:bg-[#189D91]/20 text-xs font-bold cursor-pointer shrink-0"
            >
              <LuPlus size={14} /> Add Staff
            </button>
          </div>
          {loading ? (
            <div className="py-10 text-center text-xs text-slate-400">Loading staff list...</div>
          ) : sellerStaffList.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              No self-managed delivery staff added yet. Click &ldquo;Add Delivery Staff&rdquo; to register your first driver &amp; vehicle.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Staff Name &amp; Phone</th>
                    <th className="px-4 py-3">Vehicle &amp; Reg. No</th>
                    <th className="px-4 py-3">Capacity &amp; Dimensions</th>
                    <th className="px-4 py-3">Fare Rate Card</th>
                    <th className="px-4 py-3 text-center">Orders</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sellerStaffList.map((staff) => (
                    <tr key={staff.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setDetailPartnerKey(staff.key)}
                          className="font-bold text-slate-900 hover:text-[#189D91] hover:underline text-left cursor-pointer"
                        >
                          {staff.name}
                        </button>
                        <p className="text-[11px] text-slate-500">{staff.phone}</p>
                        {staff.drivingLicense && (
                          <p className="text-[10px] text-slate-400">DL: {staff.drivingLicense}</p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-800">
                          {staff.vehicleTypeName || <span className="text-amber-600">Not configured</span>}
                        </p>
                        {staff.vehicleNumber && (
                          <p className="text-[11px] text-slate-500 font-mono">{staff.vehicleNumber}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <p className="font-semibold text-slate-800">
                          {staff.maxWeightKg > 0 ? `Up to ${staff.maxWeightKg} kg` : '—'}
                        </p>
                        {staff.loadingDimensions?.lengthCm > 0 && (
                          <p className="text-[10px] text-slate-400">
                            {staff.loadingDimensions.lengthCm}×{staff.loadingDimensions.widthCm}×{staff.loadingDimensions.heightCm} cm
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {staff.baseFare !== null && staff.baseFare !== undefined ? (
                          <div>
                            <p className="font-semibold text-[#189D91]">
                              ₹{staff.baseFare} ({staff.baseDistanceKm ?? 2} km) + ₹{staff.perKmRate ?? 0}/km
                            </p>
                            {staff.minimumFare != null && (
                              <p className="text-[10px] text-slate-400">Min fare: ₹{staff.minimumFare}</p>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="font-bold text-slate-800">{staff.stats?.totalAssigned || 0}</span>
                        <span className="text-[10px] text-slate-400 block">
                          {staff.stats?.delivered || 0} delivered
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditStaffForm(staff)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <LuPencil size={12} /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteStaff(staff.id, staff.name)}
                            className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <LuTrash2 size={12} /> Remove
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Order Assignment History Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Assigned Orders History ({visibleOrders.length})
            </h3>
          </div>
          {loading ? (
            <div className="py-16 text-center text-xs text-slate-400">Loading delivery history...</div>
          ) : visibleOrders.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-500">No assigned orders match your filters.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Order ID</th>
                    <th className="px-4 py-3">Delivery Boy</th>
                    <th className="px-4 py-3">Customer &amp; City</th>
                    <th className="px-4 py-3 text-center">Distance</th>
                    <th className="px-4 py-3 text-right">Payment</th>
                    <th className="px-4 py-3">Pickup Date</th>
                    <th className="px-4 py-3">Delivery Date</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedVisibleOrders.map((row) => (
                    <tr key={`${row.partnerKey}-${row._id}`} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-bold text-slate-900">
                        <Link to={`/seller/orders/${row._id}`} className="hover:text-[#189D91] hover:underline">
                          #{row.orderNumber}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setDetailPartnerKey(row.partnerKey)}
                          className="font-bold text-slate-800 hover:text-[#189D91] hover:underline text-left cursor-pointer"
                        >
                          {row.partnerName}
                        </button>
                        <p className="text-[10px] text-slate-500">
                          {row.partnerPhone} · {row.partnerType === 'in-app' ? 'In-App' : 'My Staff'}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <p className="font-semibold text-slate-800">{row.customerName}</p>
                        <p className="text-[10px] text-slate-500">{row.city}{row.pincode ? ` - ${row.pincode}` : ''}</p>
                      </td>
                      <td className="px-4 py-3 text-center font-semibold text-slate-700">
                        {row.distanceKm != null ? `${row.distanceKm} km` : '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <p className="font-bold text-slate-900">{fmtCurrency(row.totalPrice)}</p>
                        <p className="text-[10px] text-slate-500">{row.paymentMethod}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-600 text-[11px]">{fmtDateTime(row.pickupDate)}</td>
                      <td className="px-4 py-3 text-slate-600 text-[11px]">{fmtDateTime(row.deliveredDate)}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          row.isReturned
                            ? 'bg-rose-50 text-rose-700'
                            : row.status === 'Delivered'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-blue-50 text-blue-700'
                        }`}>
                          {row.isReturned ? `Returned${row.returnReason ? ` (${row.returnReason})` : ''}` : row.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pagination {...pagerVisibleOrders} />
        </div>
      </div>

      {/* Delivery Boy Details Modal */}
      {detailPartner && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDetailPartnerKey(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/70 flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg font-bold text-slate-900">{detailPartner.name}</h2>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    detailPartner.type === 'in-app' ? 'bg-teal-50 text-[#189D91]' : 'bg-slate-200 text-slate-700'
                  }`}>
                    {detailPartner.type === 'in-app' ? 'In-App Partner' : 'My Delivery Staff'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1"><LuPhone size={12} /> {detailPartner.phone || '—'}</span>
                  {detailPartner.vehicleNumber && (
                    <span className="inline-flex items-center gap-1"><LuCar size={12} /> {detailPartner.vehicleNumber}</span>
                  )}
                  {detailPartner.drivingLicense && <span>DL: {detailPartner.drivingLicense}</span>}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailPartnerKey(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <LuX size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-5">
              {/* Summary KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Total Assigned</p>
                  <p className="text-lg font-extrabold text-slate-900 mt-0.5">{detailPartner.stats?.totalAssigned || 0}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                  <p className="text-[10px] font-bold uppercase text-emerald-700">Orders Done</p>
                  <p className="text-lg font-extrabold text-emerald-800 mt-0.5">{detailPartner.stats?.delivered || 0}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200">
                  <p className="text-[10px] font-bold uppercase text-rose-700">Returned</p>
                  <p className="text-lg font-extrabold text-rose-800 mt-0.5">{detailPartner.stats?.returned || 0}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Total Payment</p>
                  <p className="text-lg font-extrabold text-slate-900 mt-0.5">{fmtCurrency(detailPartner.stats?.totalOrderValue)}</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">COD: {fmtCurrency(detailPartner.stats?.totalCodCollected)}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-200">
                  <p className="text-[10px] font-bold uppercase text-[#189D91]">
                    {detailPartner.wallet ? 'Wallet Balance' : 'Online Paid'}
                  </p>
                  <p className="text-lg font-extrabold text-slate-900 mt-0.5">
                    {detailPartner.wallet
                      ? fmtCurrency(detailPartner.wallet.earningsBalance)
                      : fmtCurrency(Math.max(0, (detailPartner.stats?.totalOrderValue || 0) - (detailPartner.stats?.totalCodCollected || 0)))}
                  </p>
                  {detailPartner.wallet && (
                    <p className="text-[10px] text-slate-600 mt-0.5">Earned: {fmtCurrency(detailPartner.wallet.totalEarned)}</p>
                  )}
                </div>
              </div>

              {/* Orders List for this Delivery Boy */}
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Assigned Orders ({modalFilteredOrders.length})
                  </h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={modalOrderSearch}
                      onChange={(e) => setModalOrderSearch(e.target.value)}
                      placeholder="Search order, customer, city..."
                      className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-[#189D91]"
                    />
                    <select
                      value={modalOrderStatus}
                      onChange={(e) => setModalOrderStatus(e.target.value)}
                      className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#189D91]"
                    >
                      <option value="all">All Status</option>
                      <option value="active">Active</option>
                      <option value="delivered">Delivered</option>
                      <option value="returned">Returned</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPartnerKey(detailPartner.key);
                        setDetailPartnerKey(null);
                      }}
                      className="text-[11px] font-bold text-[#189D91] hover:underline cursor-pointer"
                    >
                      Filter main table by {detailPartner.name}
                    </button>
                  </div>
                </div>
                {modalFilteredOrders.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-500">No assigned orders matching filter.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase text-slate-500">
                        <tr>
                          <th className="px-3.5 py-2.5">Order ID</th>
                          <th className="px-3.5 py-2.5">Customer &amp; City</th>
                          <th className="px-3.5 py-2.5 text-center">Distance</th>
                          <th className="px-3.5 py-2.5 text-right">Payment</th>
                          <th className="px-3.5 py-2.5">Pickup</th>
                          <th className="px-3.5 py-2.5">Delivery</th>
                          <th className="px-3.5 py-2.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {pagedModalOrders.map((o) => (
                            <tr key={o._id} className="hover:bg-slate-50/70">
                              <td className="px-3.5 py-2.5 font-bold text-slate-900">
                                <Link
                                  to={`/seller/orders/${o._id}`}
                                  onClick={() => setDetailPartnerKey(null)}
                                  className="hover:text-[#189D91] hover:underline"
                                >
                                  #{o.orderNumber}
                                </Link>
                              </td>
                              <td className="px-3.5 py-2.5">
                                <p className="font-semibold text-slate-800">{o.customerName}</p>
                                <p className="text-[10px] text-slate-500">{o.city}{o.pincode ? ` - ${o.pincode}` : ''}</p>
                              </td>
                              <td className="px-3.5 py-2.5 text-center text-slate-700">
                                {o.distanceKm != null ? `${o.distanceKm} km` : '—'}
                              </td>
                              <td className="px-3.5 py-2.5 text-right">
                                <p className="font-bold text-slate-900">{fmtCurrency(o.totalPrice)}</p>
                                <p className="text-[10px] text-slate-500">{o.paymentMethod}</p>
                              </td>
                              <td className="px-3.5 py-2.5 text-[11px] text-slate-600">{fmtDateTime(o.pickupDate)}</td>
                              <td className="px-3.5 py-2.5 text-[11px] text-slate-600">{fmtDateTime(o.deliveredDate)}</td>
                              <td className="px-3.5 py-2.5">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  o.isReturned
                                    ? 'bg-rose-50 text-rose-700'
                                    : o.status === 'Delivered'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-blue-50 text-blue-700'
                                }`}>
                                  {o.isReturned ? `Returned${o.returnReason ? ` (${o.returnReason})` : ''}` : o.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <Pagination {...pagerModalOrders} />
              </div>
            </div>
          </div>
        </div>
      )}
    </PageWrapper>
  );
};

export default DeliveryStaffPage;
