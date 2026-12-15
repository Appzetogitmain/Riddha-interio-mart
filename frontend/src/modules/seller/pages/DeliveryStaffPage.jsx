import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import PageWrapper from '../components/PageWrapper';
import api from '../../../shared/utils/api';
import toast from 'react-hot-toast';
import {
  LuTruck, LuPlus, LuSearch, LuPhone, LuCar, LuWallet,
  LuPackage, LuRotateCcw, LuCalendar, LuMapPin, LuTrash2, LuChevronDown, LuCheck, LuX
} from 'react-icons/lu';
import { showConfirmModal } from '../../../shared/components/GlobalDialogProvider';
import Pagination, { usePagination } from '../../../shared/components/Pagination';

const fmtCurrency = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const fmtDateTime = (d) =>
  d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

const DeliveryStaffPage = () => {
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

  // Add Staff Form
  const [showAddForm, setShowAddForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newStaff, setNewStaff] = useState({ name: '', phone: '', vehicleNumber: '', drivingLicense: '' });

  const fetchOverview = async () => {
    try {
      setLoading(true);
      const res = await api.get('/seller/staff/overview');
      if (res.data?.success) {
        setPartners(res.data.data?.partners || []);
        setSummary(res.data.data?.summary || {});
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

  const handleAddStaff = async (e) => {
    e.preventDefault();
    if (!newStaff.name.trim() || !newStaff.phone.trim()) {
      return toast.error('Staff name and phone number are required');
    }
    try {
      setSaving(true);
      const res = await api.post('/seller/staff', newStaff);
      if (res.data?.success) {
        toast.success('Delivery staff added successfully');
        setNewStaff({ name: '', phone: '', vehicleNumber: '', drivingLicense: '' });
        setShowAddForm(false);
        await fetchOverview();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to add delivery staff');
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
              onClick={() => setShowAddForm((v) => !v)}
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
          <form onSubmit={handleAddStaff} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Add New Delivery Staff</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                placeholder="Full Name *"
                value={newStaff.name}
                onChange={(e) => setNewStaff((s) => ({ ...s, name: e.target.value }))}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#189D91]"
                required
              />
              <input
                type="tel"
                placeholder="Phone Number *"
                value={newStaff.phone}
                onChange={(e) => setNewStaff((s) => ({ ...s, phone: e.target.value }))}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#189D91]"
                required
              />
              <input
                type="text"
                placeholder="Vehicle Number (e.g. MP09AB1234)"
                value={newStaff.vehicleNumber}
                onChange={(e) => setNewStaff((s) => ({ ...s, vehicleNumber: e.target.value }))}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#189D91]"
              />
              <input
                type="text"
                placeholder="Driving License No."
                value={newStaff.drivingLicense}
                onChange={(e) => setNewStaff((s) => ({ ...s, drivingLicense: e.target.value }))}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#189D91]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-[#189D91] hover:bg-[#14847a] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Staff'}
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
                  {selectedPartner.vehicleNumber && (
                    <span className="inline-flex items-center gap-1"><LuCar size={12} /> {selectedPartner.vehicleNumber}</span>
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
                  <button
                    type="button"
                    onClick={() => handleDeleteStaff(selectedPartner.id, selectedPartner.name)}
                    className="px-3 py-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <LuTrash2 size={13} /> Remove Staff
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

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
