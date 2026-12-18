import React, { useState, useMemo } from 'react';
import {
  FiTruck,
  FiCreditCard,
  FiCheckCircle,
  FiClock,
  FiSlash,
  FiSettings,
  FiSearch,
  FiCalendar,
  FiDownload,
  FiFilter,
  FiEye,
  FiFileText,
  FiMoreHorizontal,
  FiUser,
  FiPhone,
  FiChevronLeft,
  FiChevronRight,
  FiChevronsLeft,
  FiChevronsRight,
  FiX,
  FiPrinter,
} from 'react-icons/fi';
import TableSkeleton from '../../../shared/components/skeletons/TableSkeleton';

const getReturnDisplayId = (ret) =>
  ret?.returnNumber || `RET-${String(ret?._id || '').slice(-4).toUpperCase()}`;

const getOrderDisplayId = (ret) => {
  if (ret?.order?.orderNumber) return ret.order.orderNumber;
  const raw = ret?.order?._id ? String(ret.order._id) : String(ret?.order || '');
  return raw ? `ORD-${raw.slice(-5).toUpperCase()}` : 'N/A';
};

const getChargeBreakdown = (ret) => {
  const ch = ret?.charges || {};
  const shipping = Number(ch.shipping ?? ret?.returnDeliveryCharge ?? 0);
  const inspection = Number(ch.inspection || 0);
  const restocking = Number(ch.restocking || 0);
  const other = Number(ch.other || 0);
  const total = Number(ch.total ?? (shipping + inspection + restocking + other));
  const status = ch.status || 'Pending';
  return { shipping, inspection, restocking, other, total, status };
};

const matchesDateRange = (dateValue, rangeKey) => {
  if (!rangeKey || rangeKey === 'all') return true;
  const dt = new Date(dateValue);
  if (Number.isNaN(dt.getTime())) return true;
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (rangeKey === 'today') return dt >= startOfToday;
  if (rangeKey === '7d') return dt >= new Date(now.getTime() - 7 * 86400000);
  if (rangeKey === '30d') return dt >= new Date(now.getTime() - 30 * 86400000);
  if (rangeKey === 'month') {
    return dt.getFullYear() === now.getFullYear() && dt.getMonth() === now.getMonth();
  }
  return true;
};

const ReturnChargesView = ({
  returns = [],
  returnSettings = {},
  isAdmin = false,
  loading = false,
  processingId = null,
  onView,
  onUpdateCharges,
  onSaveChargeSettings,
  onEditReturnCharges,
}) => {
  const [activeTab, setActiveTab] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [chargeTypeInput, setChargeTypeInput] = useState('all');
  const [statusInput, setStatusInput] = useState('all');
  const [dateRangeInput, setDateRangeInput] = useState('all');

  const [appliedFilters, setAppliedFilters] = useState({
    search: '',
    chargeType: 'all',
    status: 'all',
    dateRange: 'all',
  });

  const [currentPage, setCurrentPage] = useState(1);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [settingsDraft, setSettingsDraft] = useState({
    chargeMode: returnSettings.chargeMode || 'free',
    b2cCharge: Number(returnSettings.b2cCharge || 0),
    b2bCharge: Number(returnSettings.b2bCharge || 0),
    freeForDamagedOrWrong: returnSettings.freeForDamagedOrWrong ?? true,
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [receiptReturn, setReceiptReturn] = useState(null);
  const pageSize = 5;

  const openSettingsModal = () => {
    setSettingsDraft({
      chargeMode: returnSettings.chargeMode || 'free',
      b2cCharge: Number(returnSettings.b2cCharge || 0),
      b2bCharge: Number(returnSettings.b2bCharge || 0),
      freeForDamagedOrWrong: returnSettings.freeForDamagedOrWrong ?? true,
    });
    setShowSettingsModal(true);
  };

  const handleSaveSettingsSubmit = async (e) => {
    e.preventDefault();
    if (!onSaveChargeSettings) return;
    setSavingSettings(true);
    try {
      await onSaveChargeSettings({
        chargeMode: settingsDraft.chargeMode,
        b2cCharge: Math.max(0, Number(settingsDraft.b2cCharge) || 0),
        b2bCharge: Math.max(0, Number(settingsDraft.b2bCharge) || 0),
        freeForDamagedOrWrong: Boolean(settingsDraft.freeForDamagedOrWrong),
      });
      setShowSettingsModal(false);
    } finally {
      setSavingSettings(false);
    }
  };

  // Show returns that have charges (> 0) or were explicitly marked Collected / Waived
  const chargesPool = useMemo(() => {
    return returns.filter((r) => {
      const b = getChargeBreakdown(r);
      return b.total > 0 || b.status === 'Collected' || b.status === 'Waived';
    });
  }, [returns]);

  const stats = useMemo(() => {
    let totalCharges = 0;
    let collectedAmount = 0;
    let pendingAmount = 0;
    let waivedAmount = 0;
    let collectedCount = 0;
    let pendingCount = 0;
    let waivedCount = 0;

    chargesPool.forEach((r) => {
      const b = getChargeBreakdown(r);
      totalCharges += b.total;
      if (b.status === 'Collected') {
        collectedAmount += b.total;
        collectedCount += 1;
      } else if (b.status === 'Waived') {
        waivedAmount += b.total;
        waivedCount += 1;
      } else {
        pendingAmount += b.total;
        pendingCount += 1;
      }
    });

    return {
      totalReturns: chargesPool.length,
      totalCharges,
      collectedAmount,
      pendingAmount,
      waivedAmount,
      collectedCount,
      pendingCount,
      waivedCount,
    };
  }, [chargesPool]);

  const handleApplyFilters = (e) => {
    if (e) e.preventDefault();
    setAppliedFilters({
      search: searchInput,
      chargeType: chargeTypeInput,
      status: statusInput,
      dateRange: dateRangeInput,
    });
    setCurrentPage(1);
  };

  const filtered = useMemo(() => {
    const q = (appliedFilters.search || searchInput).trim().toLowerCase();
    return chargesPool.filter((ret) => {
      const b = getChargeBreakdown(ret);
      if (activeTab !== 'all' && b.status !== activeTab) return false;
      if (appliedFilters.status !== 'all' && b.status !== appliedFilters.status) return false;

      if (appliedFilters.chargeType === 'shipping' && b.shipping <= 0) return false;
      if (appliedFilters.chargeType === 'inspection' && b.inspection <= 0) return false;
      if (appliedFilters.chargeType === 'restocking' && b.restocking <= 0) return false;
      if (appliedFilters.chargeType === 'other' && b.other <= 0) return false;

      if (!matchesDateRange(ret.charges?.updatedAt || ret.createdAt, appliedFilters.dateRange)) {
        return false;
      }

      if (q) {
        const retId = getReturnDisplayId(ret).toLowerCase();
        const ordId = getOrderDisplayId(ret).toLowerCase();
        const prod = String(ret.product?.name || '').toLowerCase();
        const cust = String(ret.user?.fullName || '').toLowerCase();
        return retId.includes(q) || ordId.includes(q) || prod.includes(q) || cust.includes(q);
      }
      return true;
    });
  }, [chargesPool, activeTab, appliedFilters, searchInput]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const startIdx = filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(safePage * pageSize, filtered.length);

  const handleExportCsv = () => {
    const headers = [
      'Return ID',
      'Order ID',
      'Product',
      'Customer',
      'Shipping',
      'Inspection',
      'Restocking',
      'Other',
      'Total Charge',
      'Status',
    ];
    const rows = filtered.map((ret) => {
      const b = getChargeBreakdown(ret);
      return [
        getReturnDisplayId(ret),
        getOrderDisplayId(ret),
        ret.product?.name || 'Product',
        ret.user?.fullName || 'Customer',
        b.shipping,
        b.inspection,
        b.restocking,
        b.other,
        b.total,
        b.status,
      ];
    });
    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `return-charges-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderStatusPill = (status) => {
    if (status === 'Collected') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100">
          <FiCheckCircle size={12} /> Collected
        </span>
      );
    }
    if (status === 'Waived') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
          <FiSlash size={12} /> Waived
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-600 border border-amber-100">
        <span className="w-2 h-2 rounded-full border border-amber-500" />
        Pending
      </span>
    );
  };

  const tabs = [
    { id: 'all', label: `All Charges (${stats.totalReturns})` },
    { id: 'Collected', label: `Collected (${stats.collectedCount})` },
    { id: 'Pending', label: `Pending (${stats.pendingCount})` },
    { id: 'Waived', label: `Waived (${stats.waivedCount})` },
  ];

  return (
    <div className="w-full font-sans space-y-5 pb-10">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-rose-600">
            RETURNS &amp; REFUNDS &bull; RETURN CHARGES
          </p>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">Return Charges</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage return shipping, inspection, restocking and other applicable charges for returned orders.
          </p>
        </div>

        <button
          type="button"
          onClick={openSettingsModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 text-xs font-semibold shadow-sm transition-colors cursor-pointer"
        >
          <FiSettings size={14} />
          Charge Settings
        </button>
      </div>

      {/* 5 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 text-rose-500 flex items-center justify-center shrink-0">
            <FiTruck size={18} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Total Returns</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{stats.totalReturns}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-100 text-amber-500 flex items-center justify-center shrink-0">
            <FiCreditCard size={18} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Total Charges</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">
              ₹{stats.totalCharges.toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <FiCheckCircle size={18} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Collected</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">
              ₹{stats.collectedAmount.toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-100 text-amber-500 flex items-center justify-center shrink-0">
            <FiClock size={18} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Pending</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">
              ₹{stats.pendingAmount.toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 text-rose-500 flex items-center justify-center shrink-0">
            <FiSlash size={18} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Waived</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">
              ₹{stats.waivedAmount.toLocaleString('en-IN')}
            </p>
          </div>
        </div>
      </div>

      {/* Quick Filter Tabs + Export */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setCurrentPage(1);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#DC2626] text-white shadow-sm'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 text-xs font-semibold transition-colors cursor-pointer"
        >
          <FiDownload size={13} />
          Export
        </button>
      </div>

      {/* Filter Bar Card */}
      <form
        onSubmit={handleApplyFilters}
        className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-3.5 flex flex-wrap items-center gap-3"
      >
        <div className="relative flex-1 min-w-[220px]">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search by Return ID, Order ID, Customer or Product..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-xs text-slate-700 placeholder:text-slate-400 outline-none focus:bg-white focus:border-rose-400"
          />
        </div>

        <select
          value={chargeTypeInput}
          onChange={(e) => setChargeTypeInput(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none focus:border-rose-400"
        >
          <option value="all">All Charge Types</option>
          <option value="shipping">Shipping</option>
          <option value="inspection">Inspection</option>
          <option value="restocking">Restocking</option>
          <option value="other">Other</option>
        </select>

        <select
          value={statusInput}
          onChange={(e) => setStatusInput(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none focus:border-rose-400"
        >
          <option value="all">All Status</option>
          <option value="Collected">Collected</option>
          <option value="Pending">Pending</option>
          <option value="Waived">Waived</option>
        </select>

        <div className="relative">
          <FiCalendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={14} />
          <select
            value={dateRangeInput}
            onChange={(e) => setDateRangeInput(e.target.value)}
            className="pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none focus:border-rose-400"
          >
            <option value="all">Select date range</option>
            <option value="today">Today</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="month">This Month</option>
          </select>
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
        >
          <FiFilter size={13} />
          Apply Filters
        </button>
      </form>

      {/* Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-4">
            <TableSkeleton />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-slate-500 text-sm font-medium">
            No return charges found. Charges added by Admin on return requests will appear here.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs whitespace-nowrap">
                <thead className="bg-slate-50/80 border-b border-slate-200/80 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3.5">RETURN ID</th>
                    <th className="px-4 py-3.5">ORDER ID</th>
                    <th className="px-4 py-3.5">PRODUCT</th>
                    <th className="px-4 py-3.5">CUSTOMER</th>
                    <th className="px-4 py-3.5">CHARGE BREAKUP</th>
                    <th className="px-4 py-3.5">TOTAL CHARGE</th>
                    <th className="px-4 py-3.5">STATUS</th>
                    <th className="px-4 py-3.5">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paged.map((ret) => {
                    const retId = getReturnDisplayId(ret);
                    const ordId = getOrderDisplayId(ret);
                    const b = getChargeBreakdown(ret);
                    const isBusy = processingId === ret._id;

                    const breakupLines = [];
                    if (b.shipping > 0) breakupLines.push(`Shipping: ₹${b.shipping.toLocaleString('en-IN')}`);
                    if (b.inspection > 0) breakupLines.push(`Inspection: ₹${b.inspection.toLocaleString('en-IN')}`);
                    if (b.restocking > 0) breakupLines.push(`Restocking: ₹${b.restocking.toLocaleString('en-IN')}`);
                    if (b.other > 0) breakupLines.push(`Other: ₹${b.other.toLocaleString('en-IN')}`);
                    if (breakupLines.length === 0) breakupLines.push('No charges');

                    return (
                      <tr key={ret._id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-4 py-3.5">
                          <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold text-[11px]">
                            {retId}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 font-semibold text-slate-700">{ordId}</td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            <img
                              src={
                                ret.product?.images?.[0] ||
                                'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=200'
                              }
                              alt={ret.product?.name || 'Product'}
                              className="w-10 h-10 rounded-lg object-cover border border-slate-200 bg-slate-50 shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 max-w-[165px] truncate">
                                {ret.product?.name || 'Product'}
                              </p>
                              <p className="text-[10px] text-slate-400">
                                SKU: {ret.product?.sku || 'N/A'}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-slate-800 inline-flex items-center gap-1.5">
                            <FiUser size={12} className="text-slate-400" />
                            {ret.user?.fullName || 'Customer'}
                          </p>
                          <p className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                            <FiPhone size={11} className="text-slate-400" />
                            {ret.user?.phone || ret.order?.shippingAddress?.mobileNumber || 'N/A'}
                          </p>
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="inline-block px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-700 space-y-0.5">
                            {breakupLines.map((line) => (
                              <p key={line} className="font-medium leading-tight">
                                {line}
                              </p>
                            ))}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 font-bold text-slate-900 text-sm">
                          ₹{b.total.toLocaleString('en-IN')}
                        </td>

                        <td className="px-4 py-3.5">{renderStatusPill(b.status)}</td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1.5 relative">
                            <button
                              type="button"
                              onClick={() => onView(ret)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
                            >
                              <FiEye size={13} />
                              View
                            </button>

                            {b.status === 'Collected' ? (
                              <button
                                type="button"
                                onClick={() => setReceiptReturn(ret)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
                              >
                                <FiFileText size={13} />
                                Receipt
                              </button>
                            ) : b.status === 'Pending' ? (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => onUpdateCharges(ret._id, { status: 'Collected' })}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-300 bg-white hover:bg-rose-50 text-rose-600 font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <FiCreditCard size={13} />
                                Collect
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setReceiptReturn(ret)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 font-semibold text-xs transition-colors cursor-pointer"
                              >
                                <FiFileText size={13} />
                                Details
                              </button>
                            )}

                            <div className="relative">
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenMenuId(openMenuId === ret._id ? null : ret._id)
                                }
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 transition-colors cursor-pointer"
                              >
                                <FiMoreHorizontal size={15} />
                              </button>

                              {openMenuId === ret._id && (
                                <div className="absolute right-0 mt-1 w-44 bg-white rounded-xl shadow-lg border border-slate-200 py-1 z-20">
                                  {isAdmin && onEditReturnCharges && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        onEditReturnCharges(ret);
                                      }}
                                      className="w-full text-left px-3 py-2 text-xs font-medium text-amber-700 hover:bg-amber-50 flex items-center gap-2"
                                    >
                                      <FiSettings size={13} /> Edit Charges
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      setReceiptReturn(ret);
                                    }}
                                    className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                                  >
                                    <FiFileText size={13} /> View Breakup
                                  </button>
                                  {b.status === 'Pending' && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        onUpdateCharges(ret._id, { status: 'Waived' });
                                      }}
                                      className="w-full text-left px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-2"
                                    >
                                      <FiSlash size={13} /> Waive Charge
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="px-5 py-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
              <span>
                Showing {startIdx} &ndash; {endIdx} of {filtered.length} entries
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={safePage === 1}
                  onClick={() => setCurrentPage(1)}
                  className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  <FiChevronsLeft size={13} />
                </button>
                <button
                  type="button"
                  disabled={safePage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  <FiChevronLeft size={13} />
                </button>

                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                  <button
                    key={page}
                    type="button"
                    onClick={() => setCurrentPage(page)}
                    className={`w-7 h-7 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      page === safePage
                        ? 'bg-[#DC2626] text-white'
                        : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {page}
                  </button>
                ))}

                <button
                  type="button"
                  disabled={safePage === totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  <FiChevronRight size={13} />
                </button>
                <button
                  type="button"
                  disabled={safePage === totalPages}
                  onClick={() => setCurrentPage(totalPages)}
                  className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  <FiChevronsRight size={13} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Charge Settings Policy Modal */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-100 font-sans">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Super Admin Charge Settings</h3>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
              >
                <FiX size={18} />
              </button>
            </div>
            {isAdmin && onSaveChargeSettings ? (
              <form onSubmit={handleSaveSettingsSubmit} className="p-6 space-y-4 text-xs">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Return Charge Mode
                  </label>
                  <select
                    value={settingsDraft.chargeMode}
                    onChange={(e) => setSettingsDraft({ ...settingsDraft, chargeMode: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 outline-none focus:border-rose-400"
                  >
                    <option value="free">FREE</option>
                    <option value="paid">PAID</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                      Default B2C Charge (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={settingsDraft.b2cCharge}
                      onChange={(e) => setSettingsDraft({ ...settingsDraft, b2cCharge: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs font-semibold text-slate-800 outline-none focus:border-rose-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                      Default B2B Charge (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={settingsDraft.b2bCharge}
                      onChange={(e) => setSettingsDraft({ ...settingsDraft, b2bCharge: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs font-semibold text-slate-800 outline-none focus:border-rose-400"
                    />
                  </div>
                </div>

                <label className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 cursor-pointer">
                  <span className="font-semibold text-slate-700">Free for Damaged / Wrong Product</span>
                  <input
                    type="checkbox"
                    checked={settingsDraft.freeForDamagedOrWrong}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, freeForDamagedOrWrong: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#DC2626]"
                  />
                </label>

                <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowSettingsModal(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="px-5 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {savingSettings ? 'Saving...' : 'Save Settings'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="p-6 space-y-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 flex justify-between">
                  <span className="text-slate-500 font-medium">Return Charge Mode</span>
                  <span className="font-bold text-slate-900 uppercase">
                    {returnSettings.chargeMode || 'free'}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 flex justify-between">
                  <span className="text-slate-500 font-medium">Default B2C Return Charge</span>
                  <span className="font-bold text-slate-900">₹{returnSettings.b2cCharge || 0}</span>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 flex justify-between">
                  <span className="text-slate-500 font-medium">Default B2B Return Charge</span>
                  <span className="font-bold text-slate-900">₹{returnSettings.b2bCharge || 0}</span>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 flex justify-between">
                  <span className="text-slate-500 font-medium">Free for Damaged / Wrong</span>
                  <span className="font-bold text-slate-900">
                    {returnSettings.freeForDamagedOrWrong ? 'Yes' : 'No'}
                  </span>
                </div>
                <p className="text-slate-500 pt-1">
                  Per-return Shipping, Inspection, Restocking, and Other charges are configured by Admin on each return request.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Charge Receipt / Breakup Modal */}
      {receiptReturn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-100 font-sans">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
                  Return Charge Receipt
                </p>
                <h3 className="text-base font-bold text-slate-900">
                  {receiptReturn.charges?.receiptNumber || getReturnDisplayId(receiptReturn)} &bull;{' '}
                  {getOrderDisplayId(receiptReturn)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReceiptReturn(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
              >
                <FiX size={18} />
              </button>
            </div>

            {(() => {
              const b = getChargeBreakdown(receiptReturn);
              return (
                <div className="p-6 space-y-4 text-xs">
                  <div className="space-y-2 p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Shipping Charge</span>
                      <span className="font-semibold text-slate-900">₹{b.shipping.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Inspection Charge</span>
                      <span className="font-semibold text-slate-900">₹{b.inspection.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Restocking Charge</span>
                      <span className="font-semibold text-slate-900">₹{b.restocking.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Other Charge</span>
                      <span className="font-semibold text-slate-900">₹{b.other.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="border-t border-slate-200 pt-2 flex justify-between text-sm font-bold text-slate-900">
                      <span>Total Charge</span>
                      <span>₹{b.total.toLocaleString('en-IN')}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 font-medium">Charge Status</span>
                    {renderStatusPill(b.status)}
                  </div>

                  {receiptReturn.charges?.notes && (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-slate-700">
                      <span className="font-bold">Notes:</span> {receiptReturn.charges.notes}
                    </div>
                  )}

                  <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setReceiptReturn(null)}
                      className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                    >
                      Close
                    </button>
                    {b.status === 'Collected' && (
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
                      >
                        <FiPrinter size={13} /> Print Receipt
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};

export default ReturnChargesView;
