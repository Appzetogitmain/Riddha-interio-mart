import React, { useState, useMemo } from 'react';
import {
  FiRotateCcw,
  FiBox,
  FiTruck,
  FiMapPin,
  FiCheckCircle,
  FiXCircle,
  FiPlus,
  FiSearch,
  FiCalendar,
  FiDownload,
  FiFilter,
  FiEye,
  FiFileText,
  FiMoreHorizontal,
  FiUser,
  FiPhone,
  FiArrowRight,
  FiChevronLeft,
  FiChevronRight,
  FiChevronsLeft,
  FiChevronsRight,
  FiX,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import TableSkeleton from '../../../shared/components/skeletons/TableSkeleton';

const getReplacementId = (ret) =>
  ret?.replacement?.replacementId || `REP-${String(ret?._id || '').slice(-4).toUpperCase()}`;

const getReplacementOrderNo = (ret) =>
  ret?.replacement?.replacementOrderNumber || `ORD-R${String(ret?._id || '').slice(-4).toUpperCase()}`;

const getReturnDisplayId = (ret) =>
  ret?.returnNumber || `RET-${String(ret?._id || '').slice(-4).toUpperCase()}`;

const getOrderDisplayId = (ret) => {
  if (ret?.order?.orderNumber) return ret.order.orderNumber;
  const raw = ret?.order?._id ? String(ret.order._id) : String(ret?.order || '');
  return raw ? `ORD-${raw.slice(-5).toUpperCase()}` : 'N/A';
};

const getReplacementProduct = (ret) => ret?.replacement?.product || ret?.product || {};

const getReplacementStatus = (ret) => {
  const st = ret?.replacement?.status;
  if (st && st !== 'None') return st;
  return 'Approved';
};

const formatDateOnly = (dateValue) => {
  if (!dateValue) return '—';
  const dt = new Date(dateValue);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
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

const REPLACEMENT_REASONS = [
  'Damaged Product',
  'Wrong Product',
  'Defective or Damaged',
  'Wrong Item Delivered',
  'Missing Parts or Accessories',
];

const ReplacementView = ({
  returns = [],
  loading = false,
  processingId = null,
  onView,
  onUpdateReplacement,
}) => {
  const [activeTab, setActiveTab] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [statusInput, setStatusInput] = useState('all');
  const [productInput, setProductInput] = useState('all');
  const [dateRangeInput, setDateRangeInput] = useState('all');

  const [appliedFilters, setAppliedFilters] = useState({
    search: '',
    status: 'all',
    product: 'all',
    dateRange: 'all',
  });

  const [currentPage, setCurrentPage] = useState(1);
  const [openMenuId, setOpenMenuId] = useState(null);

  // Create Replacement Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedReturnId, setSelectedReturnId] = useState('');
  const [createNotes, setCreateNotes] = useState('');

  // Ship Now Modal
  const [shipReturn, setShipReturn] = useState(null);
  const [courierName, setCourierName] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');

  // Track Modal
  const [trackReturn, setTrackReturn] = useState(null);

  const pageSize = 5;

  // Include returns with an active replacement record OR inspection decision === 'Replacement' OR replacement-eligible approved returns
  const replacementPool = useMemo(() => {
    return returns.filter(
      (r) =>
        (r.replacement?.status && r.replacement.status !== 'None') ||
        r.inspection?.decision === 'Replacement' ||
        (r.status === 'Approved' && REPLACEMENT_REASONS.includes(r.reason))
    );
  }, [returns]);

  const eligibleForNewReplacement = useMemo(() => {
    return returns.filter(
      (r) =>
        (!r.replacement?.status || r.replacement.status === 'None') &&
        ['Approved', 'Received', 'Under Inspection', 'Completed'].includes(r.status)
    );
  }, [returns]);

  const productOptions = useMemo(() => {
    const set = new Set();
    replacementPool.forEach((r) => {
      const name = getReplacementProduct(r)?.name;
      if (name) set.add(name);
    });
    return Array.from(set);
  }, [replacementPool]);

  const counts = useMemo(() => {
    let approved = 0;
    let shipped = 0;
    let inTransit = 0;
    let completed = 0;
    let cancelled = 0;
    replacementPool.forEach((r) => {
      const st = getReplacementStatus(r);
      if (st === 'Approved') approved += 1;
      else if (st === 'Shipped') shipped += 1;
      else if (st === 'In Transit') inTransit += 1;
      else if (st === 'Completed') completed += 1;
      else if (st === 'Cancelled') cancelled += 1;
    });
    return {
      total: replacementPool.length,
      approved,
      shipped,
      inTransit,
      completed,
      cancelled,
    };
  }, [replacementPool]);

  const handleApplyFilters = (e) => {
    if (e) e.preventDefault();
    setAppliedFilters({
      search: searchInput,
      status: statusInput,
      product: productInput,
      dateRange: dateRangeInput,
    });
    setCurrentPage(1);
  };

  const filtered = useMemo(() => {
    const q = (appliedFilters.search || searchInput).trim().toLowerCase();
    return replacementPool.filter((ret) => {
      const st = getReplacementStatus(ret);
      if (activeTab !== 'all' && st !== activeTab) return false;
      if (appliedFilters.status !== 'all' && st !== appliedFilters.status) return false;
      if (
        appliedFilters.product !== 'all' &&
        getReplacementProduct(ret)?.name !== appliedFilters.product
      ) {
        return false;
      }
      if (!matchesDateRange(ret.replacement?.createdAt || ret.createdAt, appliedFilters.dateRange)) {
        return false;
      }

      if (q) {
        const repId = getReplacementId(ret).toLowerCase();
        const retId = getReturnDisplayId(ret).toLowerCase();
        const ordId = getOrderDisplayId(ret).toLowerCase();
        const repOrd = getReplacementOrderNo(ret).toLowerCase();
        const cust = String(ret.user?.fullName || '').toLowerCase();
        const prod = String(getReplacementProduct(ret)?.name || '').toLowerCase();
        return (
          repId.includes(q) ||
          retId.includes(q) ||
          ordId.includes(q) ||
          repOrd.includes(q) ||
          cust.includes(q) ||
          prod.includes(q)
        );
      }
      return true;
    });
  }, [replacementPool, activeTab, appliedFilters, searchInput]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const startIdx = filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(safePage * pageSize, filtered.length);

  const handleCreateReplacement = async (e) => {
    e.preventDefault();
    if (!selectedReturnId) {
      toast.error('Please select a return request');
      return;
    }
    await onUpdateReplacement(selectedReturnId, {
      status: 'Approved',
      notes: createNotes.trim() || 'Replacement order created',
    });
    setShowCreateModal(false);
    setSelectedReturnId('');
    setCreateNotes('');
  };

  const handleShipSubmit = async (e) => {
    e.preventDefault();
    if (!shipReturn) return;
    await onUpdateReplacement(shipReturn._id, {
      status: 'Shipped',
      courierName: courierName.trim() || 'Riddha Express',
      trackingNumber:
        trackingNumber.trim() || `TRK-REP-${String(shipReturn._id).slice(-5).toUpperCase()}`,
    });
    setShipReturn(null);
    setCourierName('');
    setTrackingNumber('');
  };

  const handleExportCsv = () => {
    const headers = [
      'Replacement ID',
      'Return ID',
      'Order ID',
      'Product',
      'SKU',
      'Customer',
      'Replacement Order',
      'Created On',
      'Status',
    ];
    const rows = filtered.map((ret) => [
      getReplacementId(ret),
      getReturnDisplayId(ret),
      getOrderDisplayId(ret),
      getReplacementProduct(ret)?.name || 'Product',
      getReplacementProduct(ret)?.sku || 'N/A',
      ret.user?.fullName || 'Customer',
      getReplacementOrderNo(ret),
      formatDateOnly(ret.replacement?.createdAt || ret.approvedAt || ret.createdAt),
      getReplacementStatus(ret),
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `replacements-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderStatusPill = (status) => {
    if (status === 'Completed') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100">
          <FiCheckCircle size={12} /> Completed
        </span>
      );
    }
    if (status === 'In Transit') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-50 text-blue-600 border border-blue-100">
          <FiTruck size={12} /> In Transit
        </span>
      );
    }
    if (status === 'Shipped') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-600 border border-amber-100">
          <FiTruck size={12} /> Shipped
        </span>
      );
    }
    if (status === 'Cancelled') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-50 text-rose-600 border border-rose-100">
          <FiXCircle size={12} /> Cancelled
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-600 border border-amber-100">
        <FiCheckCircle size={12} /> Approved
      </span>
    );
  };

  const tabs = [
    { id: 'all', label: `All Replacements (${counts.total})` },
    { id: 'Approved', label: `Approved (${counts.approved})` },
    { id: 'Shipped', label: `Shipped (${counts.shipped})` },
    { id: 'In Transit', label: `In Transit (${counts.inTransit})` },
    { id: 'Completed', label: `Completed (${counts.completed})` },
    { id: 'Cancelled', label: `Cancelled (${counts.cancelled})` },
  ];

  const lifecycleSteps = [
    { title: 'Return Approved', sub: 'Eligible for replacement', icon: FiCheckCircle, state: 'done' },
    { title: 'Replacement Created', sub: 'New order generated', icon: FiBox, state: 'done' },
    { title: 'Replacement Shipped', sub: 'Dispatched to customer', icon: FiTruck, state: 'active' },
    { title: 'In Transit', sub: 'Track replacement', icon: FiMapPin, state: 'pending' },
    { title: 'Completed', sub: 'Replacement delivered', icon: FiCheckCircle, state: 'done' },
  ];

  return (
    <div className="w-full font-sans space-y-5 pb-10">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-rose-600">
            RETURNS &amp; REFUNDS &bull; REPLACEMENT
          </p>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">Replacement</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage product replacements for approved return requests. Process, ship and track replacement orders.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 text-xs font-semibold shadow-sm transition-colors cursor-pointer"
        >
          <FiPlus size={15} />
          Create Replacement
        </button>
      </div>

      {/* 6 KPI Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 text-rose-500 flex items-center justify-center shrink-0">
            <FiRotateCcw size={18} />
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-500">Total Requests</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{counts.total}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-100 text-amber-500 flex items-center justify-center shrink-0">
            <FiBox size={18} />
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-500">Approved</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{counts.approved}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <FiTruck size={18} />
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-500">Shipped</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{counts.shipped}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-50 border border-purple-100 text-purple-600 flex items-center justify-center shrink-0">
            <FiMapPin size={18} />
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-500">In Transit</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{counts.inTransit}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <FiCheckCircle size={18} />
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-500">Completed</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{counts.completed}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 text-rose-500 flex items-center justify-center shrink-0">
            <FiXCircle size={18} />
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-500">Cancelled</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{counts.cancelled}</p>
          </div>
        </div>
      </div>

      {/* 5-Step Lifecycle Banner */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm px-5 py-4 overflow-x-auto">
        <div className="flex items-center justify-between min-w-[780px] gap-2">
          {lifecycleSteps.map((step, idx) => {
            const Icon = step.icon;
            const isActive = step.state === 'active';
            const isDone = step.state === 'done';
            return (
              <React.Fragment key={step.title}>
                <div
                  className={`flex items-center gap-3 px-3.5 py-2 rounded-xl ${
                    isActive ? 'bg-rose-50 border border-rose-200' : ''
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                      isActive
                        ? 'bg-rose-100 text-rose-600'
                        : isDone
                        ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                        : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    <Icon size={16} />
                  </div>
                  <div>
                    <p
                      className={`text-xs font-bold ${
                        isActive ? 'text-rose-600' : isDone ? 'text-slate-900' : 'text-slate-600'
                      }`}
                    >
                      {step.title}
                    </p>
                    <p className={`text-[10px] ${isActive ? 'text-rose-500' : 'text-slate-400'}`}>
                      {step.sub}
                    </p>
                  </div>
                </div>
                {idx < lifecycleSteps.length - 1 && (
                  <FiArrowRight className="text-slate-300 shrink-0" size={16} />
                )}
              </React.Fragment>
            );
          })}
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
            placeholder="Search by Replacement ID, Return ID, Order ID or Customer..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-xs text-slate-700 placeholder:text-slate-400 outline-none focus:bg-white focus:border-rose-400"
          />
        </div>

        <select
          value={statusInput}
          onChange={(e) => setStatusInput(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none focus:border-rose-400"
        >
          <option value="all">All Status</option>
          <option value="Approved">Approved</option>
          <option value="Shipped">Shipped</option>
          <option value="In Transit">In Transit</option>
          <option value="Completed">Completed</option>
          <option value="Cancelled">Cancelled</option>
        </select>

        <select
          value={productInput}
          onChange={(e) => setProductInput(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none focus:border-rose-400"
        >
          <option value="all">All Products</option>
          {productOptions.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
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
            No replacement orders found for the selected filters.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs whitespace-nowrap">
                <thead className="bg-slate-50/80 border-b border-slate-200/80 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3.5">REPLACEMENT ID</th>
                    <th className="px-4 py-3.5">RETURN ID</th>
                    <th className="px-4 py-3.5">ORDER ID</th>
                    <th className="px-4 py-3.5">PRODUCT (REPLACEMENT)</th>
                    <th className="px-4 py-3.5">CUSTOMER</th>
                    <th className="px-4 py-3.5">REPLACEMENT ORDER</th>
                    <th className="px-4 py-3.5">STATUS</th>
                    <th className="px-4 py-3.5">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paged.map((ret) => {
                    const repId = getReplacementId(ret);
                    const retId = getReturnDisplayId(ret);
                    const orderId = getOrderDisplayId(ret);
                    const prod = getReplacementProduct(ret);
                    const repOrdNo = getReplacementOrderNo(ret);
                    const createdOn = formatDateOnly(
                      ret.replacement?.createdAt || ret.approvedAt || ret.createdAt
                    );
                    const status = getReplacementStatus(ret);
                    const isBusy = processingId === ret._id;

                    return (
                      <tr key={ret._id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-4 py-3.5">
                          <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold text-[11px]">
                            {repId}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 font-semibold text-slate-700">{retId}</td>

                        <td className="px-4 py-3.5 font-medium text-slate-600">{orderId}</td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            <img
                              src={
                                prod?.images?.[0] ||
                                'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=200'
                              }
                              alt={prod?.name || 'Product'}
                              className="w-10 h-10 rounded-lg object-cover border border-slate-200 bg-slate-50 shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 max-w-[165px] truncate">
                                {prod?.name || 'Product'}
                              </p>
                              <p className="text-[10px] text-slate-400">
                                SKU: {prod?.sku || 'N/A'}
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
                          <button
                            type="button"
                            onClick={() => setTrackReturn(ret)}
                            className="inline-flex items-center gap-1.5 text-blue-600 hover:underline font-semibold cursor-pointer"
                          >
                            <FiFileText size={13} />
                            {repOrdNo}
                          </button>
                          <p className="text-[10px] text-slate-400 mt-0.5">Created: {createdOn}</p>
                        </td>

                        <td className="px-4 py-3.5">{renderStatusPill(status)}</td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1.5 relative">
                            {status === 'Approved' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setShipReturn(ret)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-300 bg-white hover:bg-rose-50 text-rose-600 font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <FiTruck size={12} />
                                Ship Now
                              </button>
                            )}

                            {(status === 'Shipped' || status === 'In Transit') && (
                              <button
                                type="button"
                                onClick={() => setTrackReturn(ret)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-300 bg-white hover:bg-rose-50 text-rose-600 font-semibold text-xs transition-colors cursor-pointer"
                              >
                                <FiMapPin size={12} />
                                Track
                              </button>
                            )}

                            {(status === 'Completed' || status === 'Cancelled') && (
                              <button
                                type="button"
                                onClick={() => onView(ret)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
                              >
                                <FiEye size={12} />
                                View
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => setTrackReturn(ret)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
                            >
                              <FiFileText size={12} />
                              Details
                            </button>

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
                                  {status === 'Shipped' && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        onUpdateReplacement(ret._id, { status: 'In Transit' });
                                      }}
                                      className="w-full text-left px-3 py-2 text-xs font-medium text-blue-600 hover:bg-blue-50 flex items-center gap-2"
                                    >
                                      <FiTruck size={13} /> Mark In Transit
                                    </button>
                                  )}
                                  {(status === 'Shipped' || status === 'In Transit') && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        onUpdateReplacement(ret._id, { status: 'Completed' });
                                      }}
                                      className="w-full text-left px-3 py-2 text-xs font-medium text-emerald-700 hover:bg-emerald-50 flex items-center gap-2"
                                    >
                                      <FiCheckCircle size={13} /> Mark Completed
                                    </button>
                                  )}
                                  {status !== 'Completed' && status !== 'Cancelled' && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        onUpdateReplacement(ret._id, { status: 'Cancelled' });
                                      }}
                                      className="w-full text-left px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-2"
                                    >
                                      <FiXCircle size={13} /> Cancel Replacement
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

      {/* + Create Replacement Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-100 font-sans">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Create Replacement Order</h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
              >
                <FiX size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateReplacement} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Select Return Request
                </label>
                <select
                  value={selectedReturnId}
                  onChange={(e) => setSelectedReturnId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 outline-none focus:border-rose-400"
                >
                  <option value="">Choose an eligible return...</option>
                  {eligibleForNewReplacement.map((r) => (
                    <option key={r._id} value={r._id}>
                      {getReturnDisplayId(r)} &bull; {r.product?.name || 'Product'} ({r.status})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Replacement Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={createNotes}
                  onChange={(e) => setCreateNotes(e.target.value)}
                  placeholder="e.g. Sending brand new replacement unit after inspection."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-800 outline-none focus:bg-white focus:border-rose-400 resize-none"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
                >
                  Create Replacement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Ship Now Modal */}
      {shipReturn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-100 font-sans">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
                  Ship Replacement Product
                </p>
                <h3 className="text-base font-bold text-slate-900">
                  {getReplacementId(shipReturn)} &bull; {getReplacementOrderNo(shipReturn)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShipReturn(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
              >
                <FiX size={18} />
              </button>
            </div>
            <form onSubmit={handleShipSubmit} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Courier / Delivery Partner
                </label>
                <input
                  type="text"
                  value={courierName}
                  onChange={(e) => setCourierName(e.target.value)}
                  placeholder="e.g. BlueDart / Delhivery / Riddha Express"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-800 outline-none focus:bg-white focus:border-rose-400"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Tracking Number
                </label>
                <input
                  type="text"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  placeholder="e.g. BD123456789IN"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-800 outline-none focus:bg-white focus:border-rose-400"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShipReturn(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={processingId === shipReturn._id}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <FiTruck size={13} /> Confirm Dispatch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Track / Details Replacement Modal */}
      {trackReturn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-100 font-sans">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
                  Replacement Order Tracking
                </p>
                <h3 className="text-base font-bold text-slate-900">
                  {getReplacementId(trackReturn)} &bull; {getReplacementOrderNo(trackReturn)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTrackReturn(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
              >
                <FiX size={18} />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 text-sm truncate">
                    {getReplacementProduct(trackReturn)?.name || 'Product'}
                  </p>
                  <p className="text-slate-500 mt-0.5">
                    Customer: {trackReturn.user?.fullName || 'Customer'} &bull; Return:{' '}
                    {getReturnDisplayId(trackReturn)}
                  </p>
                </div>
                {renderStatusPill(getReplacementStatus(trackReturn))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl border border-slate-200/70">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Courier</p>
                  <p className="font-bold text-slate-800 mt-1">
                    {trackReturn.replacement?.courierName || 'Riddha Express'}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl border border-slate-200/70">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Tracking Number</p>
                  <p className="font-bold text-slate-800 font-mono mt-1">
                    {trackReturn.replacement?.trackingNumber || 'Pending Dispatch'}
                  </p>
                </div>
              </div>

              {trackReturn.replacement?.notes && (
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Notes</p>
                  <p className="text-slate-700 mt-1">{trackReturn.replacement.notes}</p>
                </div>
              )}

              <div className="pt-2 flex flex-wrap justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setTrackReturn(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Close
                </button>
                {getReplacementStatus(trackReturn) === 'Shipped' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await onUpdateReplacement(trackReturn._id, { status: 'In Transit' });
                      setTrackReturn(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Mark In Transit
                  </button>
                )}
                {(getReplacementStatus(trackReturn) === 'Shipped' ||
                  getReplacementStatus(trackReturn) === 'In Transit') && (
                  <button
                    type="button"
                    onClick={async () => {
                      await onUpdateReplacement(trackReturn._id, { status: 'Completed' });
                      setTrackReturn(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Mark Delivered / Completed
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReplacementView;
