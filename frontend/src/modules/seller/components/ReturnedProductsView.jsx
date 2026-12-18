import React, { useState, useMemo } from 'react';
import {
  FiBox,
  FiShield,
  FiClock,
  FiCheckCircle,
  FiRotateCcw,
  FiTruck,
  FiSearch,
  FiFileText,
  FiCalendar,
  FiDownload,
  FiFilter,
  FiEye,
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
import TableSkeleton from '../../../shared/components/skeletons/TableSkeleton';

const getReturnDisplayId = (ret) =>
  ret?.returnNumber || `RET-${String(ret?._id || '').slice(-4).toUpperCase()}`;

const getOrderDisplayId = (ret) => {
  if (ret?.order?.orderNumber) return ret.order.orderNumber;
  const raw = ret?.order?._id ? String(ret.order._id) : String(ret?.order || '');
  return raw ? `ORD-${raw.slice(-5).toUpperCase()}` : 'N/A';
};

const getProductCategory = (ret) => {
  const cat = ret?.product?.category;
  if (!cat) return 'Uncategorized';
  if (typeof cat === 'object') return cat.name || cat.title || 'Uncategorized';
  return String(cat);
};

const getReceivedCondition = (ret) => {
  if (ret?.receivedCondition) return ret.receivedCondition;
  const reason = String(ret?.reason || '').toLowerCase();
  if (reason.includes('missing')) return 'Missing Parts';
  if (reason.includes('damage') || reason.includes('defective')) return 'Damaged';
  if (reason.includes('wrong') || reason.includes('description')) return 'Needs Check';
  return 'Good Condition';
};

/**
 * Derive Inspection Stage for Returned Products:
 * - inspection_completed: status === 'Completed' || inspection.status === 'Passed' || inspection.status === 'Failed'
 * - inspection_in_progress: status === 'Under Inspection'
 * - action_required: condition is 'Missing Parts' or 'Damaged' and not yet under inspection/completed
 * - ready_for_inspection: status === 'Received' or deliveryStatus === 'Returned'
 */
const getInspectionStage = (ret) => {
  if (
    ret?.status === 'Completed' ||
    ret?.inspection?.status === 'Passed' ||
    ret?.inspection?.status === 'Failed'
  ) {
    return 'inspection_completed';
  }
  if (ret?.status === 'Under Inspection') {
    return 'inspection_in_progress';
  }
  const cond = getReceivedCondition(ret);
  if (cond === 'Missing Parts') {
    return 'action_required';
  }
  return 'ready_for_inspection';
};

const formatDateParts = (dateValue) => {
  if (!dateValue) return { date: '—', time: '' };
  const dt = new Date(dateValue);
  if (Number.isNaN(dt.getTime())) return { date: '—', time: '' };
  return {
    date: dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
    time: dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }),
  };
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

const ReturnedProductsView = ({
  returns = [],
  loading = false,
  processingId = null,
  onView,
  onUpdateStatus,
  onOpenReceiveModal,
}) => {
  const [activeTab, setActiveTab] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [categoryInput, setCategoryInput] = useState('all');
  const [statusInput, setStatusInput] = useState('all');
  const [dateRangeInput, setDateRangeInput] = useState('all');

  const [appliedFilters, setAppliedFilters] = useState({
    search: '',
    category: 'all',
    status: 'all',
    dateRange: 'all',
  });

  const [currentPage, setCurrentPage] = useState(1);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [reportReturn, setReportReturn] = useState(null);
  const pageSize = 5;

  // Products that have been returned/received by seller (or completed/post-delivery inspection)
  const returnedPool = useMemo(() => {
    return returns.filter(
      (ret) =>
        ret.deliveryStatus === 'Returned' ||
        ret.status === 'Received' ||
        ret.status === 'Completed' ||
        (ret.status === 'Under Inspection' && ret.deliveryStatus === 'Returned')
    );
  }, [returns]);

  const categoryOptions = useMemo(() => {
    const set = new Set(returnedPool.map((r) => getProductCategory(r)));
    return Array.from(set);
  }, [returnedPool]);

  const counts = useMemo(() => {
    let ready = 0;
    let inProgress = 0;
    let completed = 0;
    let actionReq = 0;
    returnedPool.forEach((r) => {
      const stage = getInspectionStage(r);
      if (stage === 'ready_for_inspection') ready += 1;
      else if (stage === 'inspection_in_progress') inProgress += 1;
      else if (stage === 'inspection_completed') completed += 1;
      else if (stage === 'action_required') actionReq += 1;
    });
    return {
      total: returnedPool.length,
      ready,
      inProgress,
      completed,
      actionReq,
    };
  }, [returnedPool]);

  const handleApplyFilters = (e) => {
    if (e) e.preventDefault();
    setAppliedFilters({
      search: searchInput,
      category: categoryInput,
      status: statusInput,
      dateRange: dateRangeInput,
    });
    setCurrentPage(1);
  };

  const filtered = useMemo(() => {
    const q = (appliedFilters.search || searchInput).trim().toLowerCase();
    return returnedPool.filter((ret) => {
      const stage = getInspectionStage(ret);
      if (activeTab !== 'all' && stage !== activeTab) return false;
      if (appliedFilters.status !== 'all' && stage !== appliedFilters.status) return false;
      if (
        appliedFilters.category !== 'all' &&
        getProductCategory(ret) !== appliedFilters.category
      ) {
        return false;
      }
      if (!matchesDateRange(ret.receivedAt || ret.updatedAt || ret.createdAt, appliedFilters.dateRange)) {
        return false;
      }

      if (q) {
        const retId = getReturnDisplayId(ret).toLowerCase();
        const orderId = getOrderDisplayId(ret).toLowerCase();
        const prodName = String(ret.product?.name || '').toLowerCase();
        const sku = String(ret.product?.sku || '').toLowerCase();
        const custName = String(ret.user?.fullName || '').toLowerCase();
        return (
          retId.includes(q) ||
          orderId.includes(q) ||
          prodName.includes(q) ||
          sku.includes(q) ||
          custName.includes(q)
        );
      }
      return true;
    });
  }, [returnedPool, activeTab, appliedFilters, searchInput]);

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
      'SKU',
      'Customer',
      'Phone',
      'Received On',
      'Condition (Received)',
      'Inspection Status',
    ];
    const stageLabels = {
      ready_for_inspection: 'Ready for Inspection',
      inspection_in_progress: 'Inspection In Progress',
      inspection_completed: 'Inspection Completed',
      action_required: 'Action Required',
    };
    const rows = filtered.map((ret) => {
      const stage = getInspectionStage(ret);
      const { date, time } = formatDateParts(ret.receivedAt || ret.updatedAt || ret.createdAt);
      return [
        getReturnDisplayId(ret),
        getOrderDisplayId(ret),
        ret.product?.name || 'Product',
        ret.product?.sku || 'N/A',
        ret.user?.fullName || 'Customer',
        ret.user?.phone || ret.order?.shippingAddress?.mobileNumber || 'N/A',
        `${date} ${time}`,
        getReceivedCondition(ret),
        stageLabels[stage] || stage,
      ];
    });
    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `returned-products-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderConditionPill = (condition) => {
    if (condition === 'Good Condition') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          Received in Good Condition
        </span>
      );
    }
    if (condition === 'Damaged') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-50 text-rose-600 border border-rose-100">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
          Received with Damage
        </span>
      );
    }
    if (condition === 'Needs Check') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-50 text-blue-600 border border-blue-100">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
          Received &ndash; Needs Check
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-50 text-rose-600 border border-rose-100">
        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
        Received with Missing Parts
      </span>
    );
  };

  const renderInspectionStatusPill = (stage) => {
    if (stage === 'ready_for_inspection') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-600 border border-amber-100">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
          Ready for Inspection
        </span>
      );
    }
    if (stage === 'inspection_in_progress') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-50 text-blue-600 border border-blue-100">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
          Inspection In Progress
        </span>
      );
    }
    if (stage === 'inspection_completed') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          Inspection Completed
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-600 border border-amber-100">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
        Action Required
      </span>
    );
  };

  const tabs = [
    { id: 'all', label: `All Received (${counts.total})` },
    { id: 'ready_for_inspection', label: `Ready for Inspection (${counts.ready})` },
    { id: 'inspection_in_progress', label: `Inspection In Progress (${counts.inProgress})` },
    { id: 'inspection_completed', label: `Inspection Completed (${counts.completed})` },
    { id: 'action_required', label: `Action Required (${counts.actionReq})` },
  ];

  const lifecycleSteps = [
    { title: 'Return Approved', sub: 'Request accepted', icon: FiCheckCircle, state: 'done' },
    { title: 'In Transit', sub: 'Product on the way', icon: FiTruck, state: 'done' },
    { title: 'Returned (Received)', sub: 'Product received by seller', icon: FiBox, state: 'active' },
    { title: 'Inspection', sub: 'Check product condition', icon: FiSearch, state: 'pending' },
    { title: 'Decision', sub: 'Refund / Replacement', icon: FiFileText, state: 'pending' },
  ];

  return (
    <div className="w-full font-sans space-y-5 pb-10">
      {/* Header */}
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-rose-600">
          RETURNS &amp; REFUNDS &bull; RETURNED PRODUCTS
        </p>
        <h1 className="text-2xl font-bold text-slate-900 mt-1">Returned Products</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Products received back from customers. Verify condition and send to Inspection.
        </p>
      </div>

      {/* 5 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <FiBox size={18} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Total Received</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{counts.total}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-100 text-amber-500 flex items-center justify-center shrink-0">
            <FiShield size={18} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Ready for Inspection</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{counts.ready}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-100 text-amber-500 flex items-center justify-center shrink-0">
            <FiClock size={18} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Inspection In Progress</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{counts.inProgress}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <FiCheckCircle size={18} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Inspection Completed</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{counts.completed}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 text-rose-500 flex items-center justify-center shrink-0">
            <FiRotateCcw size={18} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Action Required</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{counts.actionReq}</p>
          </div>
        </div>
      </div>

      {/* 5-Step Lifecycle Progress Banner */}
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
            placeholder="Search by Return ID, Order ID, Product or Customer..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-xs text-slate-700 placeholder:text-slate-400 outline-none focus:bg-white focus:border-rose-400"
          />
        </div>

        <select
          value={categoryInput}
          onChange={(e) => setCategoryInput(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none focus:border-rose-400"
        >
          <option value="all">All Categories</option>
          {categoryOptions.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={statusInput}
          onChange={(e) => setStatusInput(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none focus:border-rose-400"
        >
          <option value="all">All Status</option>
          <option value="ready_for_inspection">Ready for Inspection</option>
          <option value="inspection_in_progress">Inspection In Progress</option>
          <option value="inspection_completed">Inspection Completed</option>
          <option value="action_required">Action Required</option>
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
            No returned products found for the selected filters.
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
                    <th className="px-4 py-3.5">RECEIVED ON</th>
                    <th className="px-4 py-3.5">CONDITION (RECEIVED)</th>
                    <th className="px-4 py-3.5">INSPECTION STATUS</th>
                    <th className="px-4 py-3.5">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paged.map((ret) => {
                    const retId = getReturnDisplayId(ret);
                    const orderId = getOrderDisplayId(ret);
                    const { date, time } = formatDateParts(
                      ret.receivedAt || ret.updatedAt || ret.createdAt
                    );
                    const condition = getReceivedCondition(ret);
                    const stage = getInspectionStage(ret);
                    const isBusy = processingId === ret._id;

                    return (
                      <tr key={ret._id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-4 py-3.5">
                          <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold text-[11px]">
                            {retId}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 font-semibold text-slate-700">{orderId}</td>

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
                              <p className="font-semibold text-slate-900 max-w-[170px] truncate">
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
                          <p className="font-semibold text-slate-800">{date}</p>
                          <p className="text-[11px] text-slate-400">{time}</p>
                        </td>

                        <td className="px-4 py-3.5">{renderConditionPill(condition)}</td>

                        <td className="px-4 py-3.5">{renderInspectionStatusPill(stage)}</td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1.5 relative">
                            {(stage === 'ready_for_inspection' || stage === 'action_required') && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  onUpdateStatus(ret._id, 'Under Inspection', {
                                    comment: 'Sent to inspection from Returned Products',
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-300 bg-white hover:bg-rose-50 text-rose-600 font-semibold text-xs transition-colors disabled:opacity-50 cursor-pointer"
                              >
                                <FiSearch size={12} />
                                Send to Inspection
                              </button>
                            )}

                            {stage === 'inspection_in_progress' && (
                              <button
                                type="button"
                                onClick={() => onOpenReceiveModal(ret)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-blue-300 bg-white hover:bg-blue-50 text-blue-700 font-semibold text-xs transition-colors cursor-pointer"
                              >
                                <FiSearch size={12} />
                                View Inspection
                              </button>
                            )}

                            {stage === 'inspection_completed' && (
                              <button
                                type="button"
                                onClick={() => setReportReturn(ret)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-50 text-emerald-700 font-semibold text-xs transition-colors cursor-pointer"
                              >
                                <FiFileText size={12} />
                                View Report
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => onView(ret)}
                              title="View Return Details"
                              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                              <FiEye size={14} />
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
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      onView(ret);
                                    }}
                                    className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                                  >
                                    <FiEye size={13} /> View Details
                                  </button>
                                  {stage !== 'inspection_completed' && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        onOpenReceiveModal(ret);
                                      }}
                                      className="w-full text-left px-3 py-2 text-xs font-medium text-emerald-700 hover:bg-emerald-50 flex items-center gap-2"
                                    >
                                      <FiCheckCircle size={13} /> Complete &amp; Restock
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

      {/* Inspection Report Modal */}
      {reportReturn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden border border-slate-100 font-sans">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                  Inspection Report
                </p>
                <h3 className="text-base font-bold text-slate-900">
                  {getReturnDisplayId(reportReturn)} &bull; {getOrderDisplayId(reportReturn)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReportReturn(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
              >
                <FiX size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto text-xs">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 flex items-center gap-3">
                <img
                  src={
                    reportReturn.product?.images?.[0] ||
                    'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=200'
                  }
                  alt=""
                  className="w-12 h-12 rounded-xl object-cover border border-slate-200 bg-white"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-slate-900 text-sm truncate">
                    {reportReturn.product?.name || 'Product'}
                  </p>
                  <p className="text-slate-500">
                    Refund: <span className="font-bold text-slate-800">₹{Number(reportReturn.refundAmount || 0).toLocaleString('en-IN')}</span> ({reportReturn.refundStatus || 'Pending'})
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl border border-slate-200/70">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Inspection Result</p>
                  <p className="font-bold text-emerald-700 mt-1">
                    {reportReturn.inspection?.status || 'Passed'}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl border border-slate-200/70">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Condition Received</p>
                  <p className="font-bold text-slate-800 mt-1">{getReceivedCondition(reportReturn)}</p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-200/70 space-y-1.5">
                <p className="text-[10px] font-bold uppercase text-emerald-700">Inspector Notes</p>
                <p className="text-slate-700 leading-relaxed">
                  {reportReturn.inspection?.notes ||
                    reportReturn.sellerComment ||
                    'Product inspected and verified for restock & refund.'}
                </p>
              </div>

              {(reportReturn.dropoffProofImages?.length > 0 ||
                reportReturn.inspection?.images?.length > 0) && (
                <div className="space-y-2">
                  <p className="text-[10px] font-bold uppercase text-slate-500">Inspection Photos</p>
                  <div className="flex flex-wrap gap-2">
                    {(reportReturn.inspection?.images?.length > 0
                      ? reportReturn.inspection.images
                      : reportReturn.dropoffProofImages
                    ).map((url, idx) => (
                      <a
                        key={idx}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-16 h-16 rounded-xl overflow-hidden border border-slate-200 block"
                      >
                        <img src={url} alt={`Inspection ${idx + 1}`} className="w-full h-full object-cover" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReturnedProductsView;
