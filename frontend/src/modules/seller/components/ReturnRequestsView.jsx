import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  FiSearch,
  FiFilter,
  FiCheckCircle,
  FiEye,
  FiMoreHorizontal,
  FiUser,
  FiPhone,
  FiCalendar,
  FiChevronLeft,
  FiChevronRight,
  FiChevronsLeft,
  FiChevronsRight,
  FiBox,
  FiClock,
  FiXCircle,
  FiArrowUp,
  FiArrowDown,
  FiX,
} from 'react-icons/fi';
import TableSkeleton from '../../../shared/components/skeletons/TableSkeleton';

const RETURN_REASONS = [
  'Damaged Product',
  'Wrong Product',
  'Defective or Damaged',
  'Wrong Item Delivered',
  'Missing Parts or Accessories',
  'Item does not match description',
  'Changed Mind',
  'Other',
];

const getReturnDisplayId = (ret) =>
  ret?.returnNumber || `RET-${String(ret?._id || '').slice(-4).toUpperCase()}`;

const getOrderCode = (ret) => {
  if (ret?.order?.orderNumber) return ret.order.orderNumber;
  const raw = ret?.order?._id ? String(ret.order._id) : String(ret?.order || '');
  return raw ? `#${raw.slice(-8).toUpperCase()}` : 'N/A';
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

const ReturnRequestsView = ({
  returns = [],
  loading = false,
  processingId = null,
  onUpdateStatus,
  onView,
}) => {
  // Draft filter inputs (applied on "Apply Filters" or instant search)
  const [searchInput, setSearchInput] = useState('');
  const [statusInput, setStatusInput] = useState('All');
  const [reasonInput, setReasonInput] = useState('all');
  const [dateRangeInput, setDateRangeInput] = useState('all');

  const [appliedFilters, setAppliedFilters] = useState({
    search: '',
    status: 'All',
    reason: 'all',
    dateRange: 'all',
  });

  const [sortAsc, setSortAsc] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [openMenu, setOpenMenu] = useState(null);
  const pageSize = 5;

  useEffect(() => {
    if (!openMenu) return;
    const close = () => setOpenMenu(null);
    window.addEventListener('click', close);
    window.addEventListener('scroll', close, true);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [openMenu]);

  const stats = useMemo(() => {
    const newRequests = returns.filter((r) => r.status === 'Pending').length;
    const underReview = returns.filter((r) => r.status === 'Under Inspection').length;
    const approved = returns.filter((r) => r.status === 'Approved').length;
    const rejected = returns.filter((r) => r.status === 'Rejected').length;
    return { newRequests, underReview, approved, rejected };
  }, [returns]);

  const handleApplyFilters = (e) => {
    if (e) e.preventDefault();
    setAppliedFilters({
      search: searchInput,
      status: statusInput,
      reason: reasonInput,
      dateRange: dateRangeInput,
    });
    setCurrentPage(1);
  };

  const filtered = useMemo(() => {
    const q = (appliedFilters.search || searchInput).trim().toLowerCase();
    const list = returns.filter((ret) => {
      if (appliedFilters.status === 'All') {
        if (!['Pending', 'Under Inspection'].includes(ret.status)) return false;
      } else if (appliedFilters.status !== 'Everything') {
        if (ret.status !== appliedFilters.status) return false;
      }

      if (appliedFilters.reason !== 'all' && ret.reason !== appliedFilters.reason) return false;
      if (!matchesDateRange(ret.createdAt, appliedFilters.dateRange)) return false;

      if (q) {
        const retId = getReturnDisplayId(ret).toLowerCase();
        const orderCode = getOrderCode(ret).toLowerCase();
        const prodName = String(ret.product?.name || '').toLowerCase();
        const sku = String(ret.product?.sku || '').toLowerCase();
        const custName = String(ret.user?.fullName || '').toLowerCase();
        const custEmail = String(ret.user?.email || '').toLowerCase();
        return (
          retId.includes(q) ||
          orderCode.includes(q) ||
          prodName.includes(q) ||
          sku.includes(q) ||
          custName.includes(q) ||
          custEmail.includes(q)
        );
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const ta = new Date(a.createdAt || 0).getTime();
      const tb = new Date(b.createdAt || 0).getTime();
      return sortAsc ? ta - tb : tb - ta;
    });
  }, [returns, appliedFilters, searchInput, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const startIdx = filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(safePage * pageSize, filtered.length);

  const renderStatusPill = (status) => {
    if (status === 'Pending') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-600 border border-rose-100">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
          Pending Review
        </span>
      );
    }
    if (status === 'Under Inspection') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-600 border border-amber-100">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
          Under Review
        </span>
      );
    }
    if (status === 'Approved') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          Approved
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
        <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
        {status}
      </span>
    );
  };

  return (
    <div className="w-full font-sans space-y-5 pb-10">
      {/* Header */}
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-rose-600">
          RETURNS &amp; REFUNDS &bull; RETURN REQUESTS
        </p>
        <h1 className="text-2xl font-bold text-slate-900 mt-1">Return Requests</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Review incoming customer return requests and take action. Approve or send the item to Inspection.
        </p>
      </div>

      {/* 4 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <FiBox size={20} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">New Requests</p>
            <p className="text-2xl font-bold text-slate-900 leading-tight mt-0.5">{stats.newRequests}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-100 text-amber-500 flex items-center justify-center shrink-0">
            <FiClock size={20} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Under Review</p>
            <p className="text-2xl font-bold text-slate-900 leading-tight mt-0.5">{stats.underReview}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <FiCheckCircle size={20} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Approved</p>
            <p className="text-2xl font-bold text-slate-900 leading-tight mt-0.5">{stats.approved}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-rose-50 border border-rose-100 text-rose-500 flex items-center justify-center shrink-0">
            <FiXCircle size={20} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Rejected</p>
            <p className="text-2xl font-bold text-slate-900 leading-tight mt-0.5">{stats.rejected}</p>
          </div>
        </div>
      </div>

      {/* Filter Bar Card */}
      <form
        onSubmit={handleApplyFilters}
        className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <div className="md:col-span-4">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
            SEARCH (ORDER / PRODUCT / CUSTOMER)
          </label>
          <div className="relative">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search by order ID, product name or customer..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-xs text-slate-700 placeholder:text-slate-400 outline-none focus:bg-white focus:border-teal-500"
            />
          </div>
        </div>

        <div className="md:col-span-2">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
            STATUS
          </label>
          <select
            value={statusInput}
            onChange={(e) => setStatusInput(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none focus:border-teal-500"
          >
            <option value="All">All Status</option>
            <option value="Pending">Pending Review</option>
            <option value="Under Inspection">Under Review</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
            <option value="Everything">All (Include Processed)</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
            RETURN REASON
          </label>
          <select
            value={reasonInput}
            onChange={(e) => setReasonInput(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none focus:border-teal-500"
          >
            <option value="all">All Return Reasons</option>
            {RETURN_REASONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
            DATE RANGE
          </label>
          <div className="relative">
            <FiCalendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={14} />
            <select
              value={dateRangeInput}
              onChange={(e) => setDateRangeInput(e.target.value)}
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none focus:border-teal-500"
            >
              <option value="all">Select date range</option>
              <option value="today">Today</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="month">This Month</option>
            </select>
          </div>
        </div>

        <div className="md:col-span-2 flex justify-end">
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
          >
            <FiFilter size={13} />
            Apply Filters
          </button>
        </div>
      </form>

      {/* Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-4">
            <TableSkeleton />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-slate-500 text-sm font-medium">
            No return requests match your current filters.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs whitespace-nowrap">
                <thead className="bg-slate-50/80 border-b border-slate-200/80 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3.5">RETURN ID</th>
                    <th className="px-4 py-3.5">ORDER / PRODUCT</th>
                    <th className="px-4 py-3.5">CUSTOMER</th>
                    <th className="px-4 py-3.5">RETURN REASON</th>
                    <th
                      className="px-4 py-3.5 cursor-pointer select-none hover:text-slate-700"
                      onClick={() => setSortAsc((prev) => !prev)}
                    >
                      <span className="inline-flex items-center gap-1">
                        REQUEST DATE
                        {sortAsc ? <FiArrowUp size={11} /> : <FiArrowDown size={11} />}
                      </span>
                    </th>
                    <th className="px-4 py-3.5">REFUND AMOUNT</th>
                    <th className="px-4 py-3.5">STATUS</th>
                    <th className="px-4 py-3.5">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paged.map((ret) => {
                    const retId = getReturnDisplayId(ret);
                    const orderCode = getOrderCode(ret);
                    const { date, time } = formatDateParts(ret.createdAt);
                    const isBusy = processingId === ret._id;
                    const canAct = ret.status === 'Pending' || ret.status === 'Under Inspection';
                    const isUnderInspection = ret.status === 'Under Inspection';

                    return (
                      <tr key={ret._id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-4 py-3.5">
                          <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold text-[11px]">
                            {retId}
                          </span>
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            <img
                              src={
                                ret.product?.images?.[0] ||
                                'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=200'
                              }
                              alt={ret.product?.name || 'Product'}
                              className="w-11 h-11 rounded-lg object-cover border border-slate-200 bg-slate-50 shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 text-xs">Order #{orderCode}</p>
                              <p className="text-slate-600 text-[11px] max-w-[180px] truncate">
                                {ret.product?.name || 'Product'}
                              </p>
                              <p className="text-slate-400 text-[10px]">
                                SKU: {ret.product?.sku || 'N/A'}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="space-y-0.5">
                            <p className="font-semibold text-slate-800 inline-flex items-center gap-1.5">
                              <FiUser size={12} className="text-slate-400" />
                              {ret.user?.fullName || 'Customer'}
                            </p>
                            {ret.user?.email && (
                              <p className="text-[11px] text-slate-500 pl-4">{ret.user.email}</p>
                            )}
                            <p className="text-[11px] text-slate-500 inline-flex items-center gap-1.5">
                              <FiPhone size={11} className="text-slate-400" />
                              {ret.user?.phone || ret.order?.shippingAddress?.mobileNumber || 'N/A'}
                            </p>
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium text-[11px]">
                            {ret.reason}
                          </span>
                        </td>

                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-slate-800">{date}</p>
                          <p className="text-[11px] text-slate-400">{time}</p>
                        </td>

                        <td className="px-4 py-3.5 font-bold text-slate-900 text-sm">
                          ₹{Number(ret.refundAmount || 0).toLocaleString('en-IN')}
                        </td>

                        <td className="px-4 py-3.5">{renderStatusPill(ret.status)}</td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1.5 relative">
                            {canAct && (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    onUpdateStatus(ret._id, 'Approved', {
                                      comment: 'Approved directly without pre-inspection',
                                    })
                                  }
                                  title="Approve return directly without inspection"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-50 text-emerald-700 font-semibold text-xs transition-colors disabled:opacity-50 cursor-pointer"
                                >
                                  <FiCheckCircle size={13} />
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy || isUnderInspection}
                                  onClick={() =>
                                    onUpdateStatus(ret._id, 'Under Inspection', {})
                                  }
                                  title={
                                    isUnderInspection
                                      ? 'Already in Inspection queue'
                                      : 'Send request to Inspection team'
                                  }
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-semibold text-xs transition-colors ${
                                    isUnderInspection
                                      ? 'border-blue-200 bg-blue-50 text-blue-500 cursor-default'
                                      : 'border-blue-300 bg-white hover:bg-blue-50 text-blue-700 cursor-pointer'
                                  } disabled:opacity-60`}
                                >
                                  <FiSearch size={13} />
                                  {isUnderInspection ? 'In Inspection' : 'Inspection'}
                                </button>
                              </>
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
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (openMenu?.id === ret._id) {
                                    setOpenMenu(null);
                                    return;
                                  }
                                  const rect = e.currentTarget.getBoundingClientRect();
                                  const openUp = window.innerHeight - rect.bottom < 140;
                                  setOpenMenu({
                                    id: ret._id,
                                    top: openUp ? rect.top - 6 : rect.bottom + 6,
                                    right: Math.max(8, window.innerWidth - rect.right),
                                    openUp,
                                  });
                                }}
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 transition-colors cursor-pointer"
                              >
                                <FiMoreHorizontal size={15} />
                              </button>

                              {openMenu?.id === ret._id &&
                                createPortal(
                                  <div
                                    onClick={(e) => e.stopPropagation()}
                                    style={{
                                      position: 'fixed',
                                      top: openMenu.top,
                                      right: openMenu.right,
                                      transform: openMenu.openUp ? 'translateY(-100%)' : 'none',
                                    }}
                                    className="w-40 bg-white rounded-xl shadow-xl border border-slate-200 py-1 z-[9999]"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMenu(null);
                                        onView(ret);
                                      }}
                                      className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                                    >
                                      <FiEye size={13} /> View Details
                                    </button>
                                    {canAct && (
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => {
                                          setOpenMenu(null);
                                          onUpdateStatus(ret._id, 'Rejected', {
                                            comment: 'Rejected by seller',
                                          });
                                        }}
                                        className="w-full text-left px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                                      >
                                        <FiX size={13} /> Reject Request
                                      </button>
                                    )}
                                  </div>,
                                  document.body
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
                Showing {startIdx} &ndash; {endIdx} of {filtered.length} requests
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
                        ? 'bg-[#0D9488] text-white'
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
    </div>
  );
};

export default ReturnRequestsView;
