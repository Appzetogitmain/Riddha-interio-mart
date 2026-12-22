import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  FiBox,
  FiTruck,
  FiSearch,
  FiCheckCircle,
  FiCalendar,
  FiDownload,
  FiEye,
  FiMoreHorizontal,
  FiUser,
  FiPhone,
  FiChevronLeft,
  FiChevronRight,
  FiChevronsLeft,
  FiChevronsRight,
  FiPackage,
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

const getOrderDisplayId = (ret) => {
  if (ret?.order?.orderNumber) return ret.order.orderNumber;
  const raw = ret?.order?._id ? String(ret.order._id) : String(ret?.order || '');
  return raw ? `#${raw.slice(-8).toUpperCase()}` : 'N/A';
};

const getInspectionCaseId = (ret) => {
  if (ret?.inspectionCaseNumber) return ret.inspectionCaseNumber;
  if (ret?.inspection?.status && ret.inspection.status !== 'None') {
    return `INS-${String(ret?._id || '').slice(-4).toUpperCase()}`;
  }
  return null;
};

/**
 * Derive the Approved Returns lifecycle stage for display and filtering:
 * - inspection_completed: status === 'Completed' || status === 'Received' || inspection.status === 'Passed' (post-delivery)
 * - inspection_pending: (status === 'Approved' && deliveryStatus === 'Returned') || (status === 'Under Inspection' && deliveryStatus === 'Returned')
 * - in_transit: status === 'Approved' && ['Picked', 'Out for Return Delivery'].includes(deliveryStatus)
 * - awaiting_pickup: status === 'Approved' && ['None', 'Pending', 'Accepted', undefined].includes(deliveryStatus)
 */
const getApprovedStage = (ret) => {
  if (ret?.status === 'Completed' || ret?.status === 'Received') {
    return 'inspection_completed';
  }
  if (
    ret?.deliveryStatus === 'Returned' ||
    (ret?.status === 'Under Inspection' && ret?.deliveryStatus === 'Returned')
  ) {
    return 'inspection_pending';
  }
  if (['Picked', 'Out for Return Delivery'].includes(ret?.deliveryStatus)) {
    return 'in_transit';
  }
  return 'awaiting_pickup';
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

const ApprovedReturnsView = ({
  returns = [],
  deliveryPartners = [],
  loading = false,
  processingId = null,
  onView,
  onUpdateStatus,
  onOpenReceiveModal,
  onAssignPartner,
  onAutoAssign,
}) => {
  const [activeTab, setActiveTab] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [reasonFilter, setReasonFilter] = useState('all');
  const [dateRange, setDateRange] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [openMenu, setOpenMenu] = useState(null); // { id, top, right, openUp }
  const [assignReturn, setAssignReturn] = useState(null);
  const [selectedPartnerId, setSelectedPartnerId] = useState('');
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

  // All approved returns (including those that moved through delivery & completion)
  const approvedPool = useMemo(() => {
    return returns.filter((r) =>
      ['Approved', 'Received', 'Completed'].includes(r.status) ||
      (r.status === 'Under Inspection' && Boolean(r.approvedAt))
    );
  }, [returns]);

  const counts = useMemo(() => {
    let awaiting = 0;
    let inTransit = 0;
    let inspPending = 0;
    let inspCompleted = 0;
    approvedPool.forEach((r) => {
      const stage = getApprovedStage(r);
      if (stage === 'awaiting_pickup') awaiting += 1;
      else if (stage === 'in_transit') inTransit += 1;
      else if (stage === 'inspection_pending') inspPending += 1;
      else if (stage === 'inspection_completed') inspCompleted += 1;
    });
    return {
      total: approvedPool.length,
      awaiting,
      inTransit,
      inspPending,
      inspCompleted,
    };
  }, [approvedPool]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return approvedPool.filter((ret) => {
      const stage = getApprovedStage(ret);
      if (activeTab !== 'all' && stage !== activeTab) return false;
      if (statusFilter !== 'all' && stage !== statusFilter) return false;
      if (reasonFilter !== 'all' && ret.reason !== reasonFilter) return false;
      if (!matchesDateRange(ret.approvedAt || ret.updatedAt || ret.createdAt, dateRange)) {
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
  }, [approvedPool, activeTab, statusFilter, reasonFilter, dateRange, searchTerm]);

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
      'Approved On',
      'Return Reason',
      'Inspection Case',
      'Current Status',
    ];
    const stageLabels = {
      awaiting_pickup: 'Awaiting Pickup',
      in_transit: 'In Transit',
      inspection_pending: 'Inspection Pending',
      inspection_completed: 'Inspection Completed',
    };
    const rows = filtered.map((ret) => {
      const stage = getApprovedStage(ret);
      const { date, time } = formatDateParts(ret.approvedAt || ret.updatedAt || ret.createdAt);
      return [
        getReturnDisplayId(ret),
        getOrderDisplayId(ret),
        ret.product?.name || 'Product',
        ret.product?.sku || 'N/A',
        ret.user?.fullName || 'Customer',
        ret.user?.phone || ret.order?.shippingAddress?.mobileNumber || 'N/A',
        `${date} ${time}`,
        ret.reason || '',
        getInspectionCaseId(ret) || '—',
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
    a.download = `approved-returns-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderStageBadge = (stage) => {
    if (stage === 'awaiting_pickup') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-50 text-blue-600 border border-blue-100">
          <FiTruck size={12} /> Awaiting Pickup
        </span>
      );
    }
    if (stage === 'in_transit') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-sky-50 text-sky-600 border border-sky-100">
          <FiTruck size={12} /> In Transit
        </span>
      );
    }
    if (stage === 'inspection_pending') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-600 border border-amber-100">
          <FiSearch size={12} /> Inspection Pending
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100">
        <FiCheckCircle size={12} /> Inspection Completed
      </span>
    );
  };

  const tabs = [
    { id: 'all', label: `All Approved (${counts.total})` },
    { id: 'awaiting_pickup', label: `Awaiting Pickup (${counts.awaiting})` },
    { id: 'in_transit', label: `In Transit (${counts.inTransit})` },
    { id: 'inspection_pending', label: `Inspection Pending (${counts.inspPending})` },
    { id: 'inspection_completed', label: `Inspection Completed (${counts.inspCompleted})` },
  ];

  return (
    <div className="w-full font-sans space-y-5 pb-10">
      {/* Header */}
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-rose-600">
          RETURNS &amp; REFUNDS &bull; APPROVED RETURNS
        </p>
        <h1 className="text-2xl font-bold text-slate-900 mt-1">Approved Returns</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          List of return requests approved by you. Track return movement, inspection and next action.
        </p>
      </div>

      {/* 5 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <FiBox size={18} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Total Approved</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{counts.total}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <FiTruck size={18} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Awaiting Pickup</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{counts.awaiting}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-100 text-amber-500 flex items-center justify-center shrink-0">
            <FiTruck size={18} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">In Transit</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{counts.inTransit}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 text-rose-500 flex items-center justify-center shrink-0">
            <FiSearch size={18} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Inspection Pending</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{counts.inspPending}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <FiCheckCircle size={18} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Inspection Completed</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{counts.inspCompleted}</p>
          </div>
        </div>
      </div>

      {/* Quick Status Filter Tabs */}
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

      {/* Filter Bar Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-3.5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search by Return ID, Order ID, Product or Customer..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-xs text-slate-700 placeholder:text-slate-400 outline-none focus:bg-white focus:border-rose-400"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setCurrentPage(1);
          }}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none focus:border-rose-400"
        >
          <option value="all">All Status</option>
          <option value="awaiting_pickup">Awaiting Pickup</option>
          <option value="in_transit">In Transit</option>
          <option value="inspection_pending">Inspection Pending</option>
          <option value="inspection_completed">Inspection Completed</option>
        </select>

        <select
          value={reasonFilter}
          onChange={(e) => {
            setReasonFilter(e.target.value);
            setCurrentPage(1);
          }}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none focus:border-rose-400"
        >
          <option value="all">All Return Reasons</option>
          {RETURN_REASONS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>

        <div className="relative">
          <FiCalendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={14} />
          <select
            value={dateRange}
            onChange={(e) => {
              setDateRange(e.target.value);
              setCurrentPage(1);
            }}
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
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50/60 hover:bg-rose-100/70 text-rose-600 text-xs font-semibold transition-colors cursor-pointer"
        >
          <FiDownload size={13} />
          Export
        </button>
      </div>

      {/* Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-4">
            <TableSkeleton />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-slate-500 text-sm font-medium">
            No approved returns found for the selected filters.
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
                    <th className="px-4 py-3.5">APPROVED ON</th>
                    <th className="px-4 py-3.5">RETURN REASON</th>
                    <th className="px-4 py-3.5">INSPECTION CASE</th>
                    <th className="px-4 py-3.5">CURRENT STATUS</th>
                    <th className="px-4 py-3.5">REFUND</th>
                    <th className="px-4 py-3.5">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paged.map((ret) => {
                    const retId = getReturnDisplayId(ret);
                    const orderId = getOrderDisplayId(ret);
                    const inspId = getInspectionCaseId(ret);
                    const stage = getApprovedStage(ret);
                    const { date, time } = formatDateParts(
                      ret.approvedAt || ret.updatedAt || ret.createdAt
                    );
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

                        <td className="px-4 py-3.5">
                          <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium text-[11px]">
                            {ret.reason}
                          </span>
                        </td>

                        <td className="px-4 py-3.5">
                          {inspId ? (
                            <span className="inline-block px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 font-bold text-[11px]">
                              {inspId}
                            </span>
                          ) : (
                            <span className="text-slate-400 font-medium">&mdash;</span>
                          )}
                        </td>

                        <td className="px-4 py-3.5">{renderStageBadge(stage)}</td>

                        <td className="px-4 py-3.5">
                          {(() => {
                            const refStatus = ret.refundStatus || 'Pending';
                            const refundDone = [
                              'Processed',
                              'Refunded',
                              'Completed',
                              'Refunded to Wallet',
                            ].includes(refStatus);
                            return (
                              <div>
                                <p className="font-bold text-slate-900">
                                  ₹{Number(ret.refundAmount || 0).toLocaleString('en-IN')}
                                </p>
                                <span
                                  className={`mt-0.5 inline-block px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                                    refundDone
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      : refStatus === 'Failed'
                                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                                      : 'bg-amber-50 text-amber-700 border-amber-200'
                                  }`}
                                >
                                  {refundDone ? `Refund Done (${refStatus})` : refStatus}
                                </span>
                              </div>
                            );
                          })()}
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1.5 relative">
                            <button
                              type="button"
                              onClick={() => onView(ret)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-50 text-emerald-700 font-semibold text-xs transition-colors cursor-pointer"
                            >
                              <FiEye size={13} />
                              View
                            </button>

                            {stage === 'awaiting_pickup' && !ret.deliveryBoy && onAssignPartner && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedPartnerId('');
                                  setAssignReturn(ret);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-300 bg-white hover:bg-rose-50 text-rose-600 font-semibold text-xs transition-colors cursor-pointer"
                              >
                                <FiTruck size={12} />
                                Assign Partner
                              </button>
                            )}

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
                                  const openUp = window.innerHeight - rect.bottom < 160;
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
                                    className="w-44 bg-white rounded-xl shadow-xl border border-slate-200 py-1 z-[9999]"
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
                                    {stage === 'inspection_pending' && onOpenReceiveModal && (
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => {
                                          setOpenMenu(null);
                                          onOpenReceiveModal(ret);
                                        }}
                                        className="w-full text-left px-3 py-2 text-xs font-medium text-emerald-700 hover:bg-emerald-50 flex items-center gap-2 cursor-pointer"
                                      >
                                        <FiCheckCircle size={13} /> Confirm &amp; Restock
                                      </button>
                                    )}
                                    {stage === 'inspection_pending' && onUpdateStatus && (
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => {
                                          setOpenMenu(null);
                                          onUpdateStatus(ret._id, 'Under Inspection', {
                                            comment: 'Sent for post-delivery inspection',
                                          });
                                        }}
                                        className="w-full text-left px-3 py-2 text-xs font-medium text-purple-700 hover:bg-purple-50 flex items-center gap-2 cursor-pointer"
                                      >
                                        <FiPackage size={13} /> Send to Inspection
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

      {/* Assign Return Delivery Partner Modal */}
      {assignReturn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-100 font-sans">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
                  Reverse Pickup Dispatch
                </p>
                <h3 className="text-base font-bold text-slate-900">
                  Assign Partner &bull; {getReturnDisplayId(assignReturn)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAssignReturn(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
              >
                <FiX size={18} />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Select Delivery Partner
                </label>
                <select
                  value={selectedPartnerId}
                  onChange={(e) => setSelectedPartnerId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 outline-none focus:border-rose-400"
                >
                  <option value="">Choose delivery boy...</option>
                  {deliveryPartners.map((boy) => (
                    <option key={boy._id} value={boy._id}>
                      {boy.fullName} &bull; {boy.phone} ({boy.vehicleType || 'Bike'})
                    </option>
                  ))}
                </select>
              </div>
              <div className="pt-2 flex flex-wrap justify-end gap-2">
                {onAutoAssign && (
                  <button
                    type="button"
                    disabled={processingId === assignReturn._id}
                    onClick={async () => {
                      await onAutoAssign(assignReturn._id);
                      setAssignReturn(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Auto Assign Nearby
                  </button>
                )}
                <button
                  type="button"
                  disabled={!selectedPartnerId || processingId === assignReturn._id}
                  onClick={async () => {
                    await onAssignPartner(assignReturn._id, { deliveryBoyId: selectedPartnerId });
                    setAssignReturn(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  Assign Partner
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ApprovedReturnsView;
