import React, { useState, useMemo } from 'react';
import {
  FiRotateCcw,
  FiCreditCard,
  FiCheckCircle,
  FiClock,
  FiXCircle,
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
  FiSmartphone,
  FiHome,
  FiBriefcase,
  FiX,
  FiPrinter,
} from 'react-icons/fi';
import TableSkeleton from '../../../shared/components/skeletons/TableSkeleton';

const getRefundDisplayId = (ret) =>
  ret?.refundNumber || `REF-${String(ret?._id || '').slice(-4).toUpperCase()}`;

const getReturnDisplayId = (ret) =>
  ret?.returnNumber || `RET-${String(ret?._id || '').slice(-4).toUpperCase()}`;

const getOrderDisplayId = (ret) => {
  if (ret?.order?.orderNumber) return ret.order.orderNumber;
  const raw = ret?.order?._id ? String(ret.order._id) : String(ret?.order || '');
  return raw ? `ORD-${raw.slice(-5).toUpperCase()}` : 'N/A';
};

const getRefundMethod = (ret) => {
  const raw = String(ret?.refundMethod || ret?.order?.paymentMethod || '').toLowerCase();
  if (raw.includes('upi')) return 'UPI';
  if (raw.includes('bank') || raw.includes('netbanking') || raw.includes('neft')) return 'Bank Transfer';
  if (raw.includes('card') || raw.includes('razorpay')) return 'Card';
  if (raw.includes('wallet') || raw.includes('cod')) return 'Wallet';
  return 'Wallet';
};

/**
 * Map backend refundStatus ('Pending', 'Processed', 'Failed') to UI status:
 * - Processed -> completed
 * - Failed -> failed
 * - Pending -> in_process
 */
const getRefundStage = (ret) => {
  if (ret?.refundStatus === 'Processed') return 'completed';
  if (ret?.refundStatus === 'Failed') return 'failed';
  return 'in_process';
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

const RefundHistoryView = ({
  returns = [],
  loading = false,
  onView,
}) => {
  const [activeTab, setActiveTab] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [methodInput, setMethodInput] = useState('all');
  const [statusInput, setStatusInput] = useState('all');
  const [dateRangeInput, setDateRangeInput] = useState('all');

  const [appliedFilters, setAppliedFilters] = useState({
    search: '',
    method: 'all',
    status: 'all',
    dateRange: 'all',
  });

  const [currentPage, setCurrentPage] = useState(1);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [receiptReturn, setReceiptReturn] = useState(null);
  const pageSize = 5;

  // Include all returns that are approved/in-process/processed/failed for refund tracking
  const refundPool = useMemo(() => {
    return returns.filter(
      (r) =>
        r.status !== 'Pending' &&
        (r.refundStatus === 'Processed' ||
          r.refundStatus === 'Failed' ||
          r.status === 'Approved' ||
          r.status === 'Received' ||
          r.status === 'Under Inspection' ||
          r.status === 'Completed' ||
          Number(r.refundAmount || 0) > 0)
    );
  }, [returns]);

  const stats = useMemo(() => {
    let completed = 0;
    let inProcess = 0;
    let failed = 0;
    let totalRefundedAmount = 0;

    refundPool.forEach((r) => {
      const stage = getRefundStage(r);
      if (stage === 'completed') {
        completed += 1;
        totalRefundedAmount += Number(r.refundAmount || 0);
      } else if (stage === 'failed') {
        failed += 1;
      } else {
        inProcess += 1;
      }
    });

    return {
      totalRefunds: refundPool.length,
      totalRefundedAmount,
      completed,
      inProcess,
      failed,
    };
  }, [refundPool]);

  const handleApplyFilters = (e) => {
    if (e) e.preventDefault();
    setAppliedFilters({
      search: searchInput,
      method: methodInput,
      status: statusInput,
      dateRange: dateRangeInput,
    });
    setCurrentPage(1);
  };

  const filtered = useMemo(() => {
    const q = (appliedFilters.search || searchInput).trim().toLowerCase();
    return refundPool.filter((ret) => {
      const stage = getRefundStage(ret);
      if (activeTab !== 'all' && stage !== activeTab) return false;
      if (appliedFilters.status !== 'all' && stage !== appliedFilters.status) return false;
      if (appliedFilters.method !== 'all' && getRefundMethod(ret) !== appliedFilters.method) {
        return false;
      }
      if (!matchesDateRange(ret.approvedAt || ret.createdAt, appliedFilters.dateRange)) {
        return false;
      }

      if (q) {
        const refId = getRefundDisplayId(ret).toLowerCase();
        const retId = getReturnDisplayId(ret).toLowerCase();
        const orderId = getOrderDisplayId(ret).toLowerCase();
        const custName = String(ret.user?.fullName || '').toLowerCase();
        const prodName = String(ret.product?.name || '').toLowerCase();
        return (
          refId.includes(q) ||
          retId.includes(q) ||
          orderId.includes(q) ||
          custName.includes(q) ||
          prodName.includes(q)
        );
      }
      return true;
    });
  }, [refundPool, activeTab, appliedFilters, searchInput]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const startIdx = filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(safePage * pageSize, filtered.length);

  const handleExportCsv = () => {
    const headers = [
      'Refund ID',
      'Return ID',
      'Order ID',
      'Product',
      'Customer',
      'Phone',
      'Refund Amount',
      'Refund Method',
      'Initiated On',
      'Completed On',
      'Status',
    ];
    const stageLabels = {
      completed: 'Completed',
      in_process: 'In Process',
      failed: 'Failed',
    };
    const rows = filtered.map((ret) => {
      const stage = getRefundStage(ret);
      const initDt = formatDateParts(ret.approvedAt || ret.createdAt);
      const compDt =
        stage === 'completed' ? formatDateParts(ret.updatedAt) : { date: '—', time: '' };
      return [
        getRefundDisplayId(ret),
        getReturnDisplayId(ret),
        getOrderDisplayId(ret),
        ret.product?.name || 'Product',
        ret.user?.fullName || 'Customer',
        ret.user?.phone || ret.order?.shippingAddress?.mobileNumber || 'N/A',
        Number(ret.refundAmount || 0),
        getRefundMethod(ret),
        `${initDt.date} ${initDt.time}`,
        compDt.date === '—' ? '—' : `${compDt.date} ${compDt.time}`,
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
    a.download = `refund-history-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderMethodBadge = (method) => {
    if (method === 'UPI') {
      return (
        <span className="inline-flex items-center gap-1.5 font-bold text-slate-800">
          <FiSmartphone className="text-teal-600" size={14} /> UPI
        </span>
      );
    }
    if (method === 'Bank Transfer') {
      return (
        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
          <FiHome className="text-indigo-600" size={14} /> Bank Transfer
        </span>
      );
    }
    if (method === 'Card') {
      return (
        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
          <FiCreditCard className="text-blue-600" size={14} /> Card
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
        <FiBriefcase className="text-purple-600" size={14} /> Wallet
      </span>
    );
  };

  const renderStatusPill = (stage) => {
    if (stage === 'completed') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100">
          <FiCheckCircle size={12} /> Completed
        </span>
      );
    }
    if (stage === 'failed') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-50 text-rose-600 border border-rose-100">
          <FiXCircle size={12} /> Failed
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-600 border border-amber-100">
        <FiClock size={12} /> In Process
      </span>
    );
  };

  const tabs = [
    { id: 'all', label: `All Refunds (${stats.totalRefunds})` },
    { id: 'completed', label: `Completed (${stats.completed})` },
    { id: 'in_process', label: `In Process (${stats.inProcess})` },
    { id: 'failed', label: `Failed (${stats.failed})` },
  ];

  return (
    <div className="w-full font-sans space-y-5 pb-10">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-rose-600">
            RETURNS &amp; REFUNDS &bull; REFUND HISTORY
          </p>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">Refund History</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track all refunds issued for returned orders, with status, amount, method and settlement details.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 text-xs font-semibold transition-colors cursor-pointer"
        >
          <FiDownload size={14} />
          Export
        </button>
      </div>

      {/* 5 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 text-rose-500 flex items-center justify-center shrink-0">
            <FiRotateCcw size={18} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Total Refunds</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{stats.totalRefunds}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-100 text-amber-500 flex items-center justify-center shrink-0">
            <FiCreditCard size={18} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Total Refunded</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">
              ₹{stats.totalRefundedAmount.toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <FiCheckCircle size={18} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Completed</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{stats.completed}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-100 text-amber-500 flex items-center justify-center shrink-0">
            <FiClock size={18} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">In Process</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{stats.inProcess}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 text-rose-500 flex items-center justify-center shrink-0">
            <FiXCircle size={18} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Failed</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{stats.failed}</p>
          </div>
        </div>
      </div>

      {/* Quick Filter Tabs */}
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
            placeholder="Search by Refund ID, Return ID, Order ID or Customer..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-xs text-slate-700 placeholder:text-slate-400 outline-none focus:bg-white focus:border-rose-400"
          />
        </div>

        <select
          value={methodInput}
          onChange={(e) => setMethodInput(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none focus:border-rose-400"
        >
          <option value="all">All Refund Methods</option>
          <option value="UPI">UPI</option>
          <option value="Bank Transfer">Bank Transfer</option>
          <option value="Wallet">Wallet</option>
          <option value="Card">Card</option>
        </select>

        <select
          value={statusInput}
          onChange={(e) => setStatusInput(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none focus:border-rose-400"
        >
          <option value="all">All Status</option>
          <option value="completed">Completed</option>
          <option value="in_process">In Process</option>
          <option value="failed">Failed</option>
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
            No refund records found for the selected filters.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs whitespace-nowrap">
                <thead className="bg-slate-50/80 border-b border-slate-200/80 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3.5">REFUND ID</th>
                    <th className="px-4 py-3.5">RETURN ID</th>
                    <th className="px-4 py-3.5">ORDER ID</th>
                    <th className="px-4 py-3.5">CUSTOMER</th>
                    <th className="px-4 py-3.5">REFUND AMOUNT</th>
                    <th className="px-4 py-3.5">REFUND METHOD</th>
                    <th className="px-4 py-3.5">INITIATED ON</th>
                    <th className="px-4 py-3.5">COMPLETED ON</th>
                    <th className="px-4 py-3.5">STATUS</th>
                    <th className="px-4 py-3.5">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paged.map((ret) => {
                    const refId = getRefundDisplayId(ret);
                    const retId = getReturnDisplayId(ret);
                    const orderId = getOrderDisplayId(ret);
                    const method = getRefundMethod(ret);
                    const stage = getRefundStage(ret);
                    const initiated = formatDateParts(ret.approvedAt || ret.createdAt);
                    const completed =
                      stage === 'completed'
                        ? formatDateParts(ret.updatedAt)
                        : { date: '—', time: '' };

                    return (
                      <tr key={ret._id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-4 py-3.5">
                          <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold text-[11px]">
                            {refId}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 font-semibold text-slate-700">{retId}</td>

                        <td className="px-4 py-3.5 font-medium text-slate-600">{orderId}</td>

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

                        <td className="px-4 py-3.5 font-bold text-slate-900 text-sm">
                          ₹{Number(ret.refundAmount || 0).toLocaleString('en-IN')}
                        </td>

                        <td className="px-4 py-3.5">{renderMethodBadge(method)}</td>

                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-slate-800">{initiated.date}</p>
                          <p className="text-[11px] text-slate-400">{initiated.time}</p>
                        </td>

                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-slate-800">{completed.date}</p>
                          {completed.time && (
                            <p className="text-[11px] text-slate-400">{completed.time}</p>
                          )}
                        </td>

                        <td className="px-4 py-3.5">{renderStatusPill(stage)}</td>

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

                            {stage === 'completed' && (
                              <button
                                type="button"
                                onClick={() => setReceiptReturn(ret)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
                              >
                                <FiFileText size={13} />
                                Receipt
                              </button>
                            )}

                            {stage === 'in_process' && (
                              <button
                                type="button"
                                disabled
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-400 font-semibold text-xs cursor-not-allowed"
                              >
                                <FiFileText size={13} />
                                Receipt
                              </button>
                            )}

                            {stage === 'failed' && (
                              <button
                                type="button"
                                onClick={() => setReceiptReturn(ret)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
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
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      onView(ret);
                                    }}
                                    className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                                  >
                                    <FiEye size={13} /> View Product &amp; Return
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      setReceiptReturn(ret);
                                    }}
                                    className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                                  >
                                    <FiFileText size={13} /> Settlement Details
                                  </button>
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

      {/* Refund Settlement Receipt / Failure Details Modal */}
      {receiptReturn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-100 font-sans">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
                  Refund Settlement {getRefundStage(receiptReturn) === 'failed' ? 'Details' : 'Receipt'}
                </p>
                <h3 className="text-base font-bold text-slate-900">
                  {getRefundDisplayId(receiptReturn)} &bull; {getReturnDisplayId(receiptReturn)}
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

            <div className="p-6 space-y-4 text-xs">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 flex items-center justify-between">
                <div>
                  <p className="text-slate-500">Refund Amount</p>
                  <p className="text-2xl font-bold text-slate-900 mt-0.5">
                    ₹{Number(receiptReturn.refundAmount || 0).toLocaleString('en-IN')}
                  </p>
                </div>
                {renderStatusPill(getRefundStage(receiptReturn))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl border border-slate-200/70">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Product</p>
                  <p className="font-bold text-slate-800 mt-1 truncate">
                    {receiptReturn.product?.name || 'Product'}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl border border-slate-200/70">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Refund Method</p>
                  <div className="mt-1">{renderMethodBadge(getRefundMethod(receiptReturn))}</div>
                </div>
                <div className="p-3.5 rounded-2xl border border-slate-200/70">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Customer</p>
                  <p className="font-bold text-slate-800 mt-1">
                    {receiptReturn.user?.fullName || 'Customer'}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl border border-slate-200/70">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Order ID</p>
                  <p className="font-bold text-slate-800 mt-1">{getOrderDisplayId(receiptReturn)}</p>
                </div>
              </div>

              {getRefundStage(receiptReturn) === 'failed' && (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700">
                  <p className="font-bold">Refund Failed</p>
                  <p className="mt-1">
                    {receiptReturn.adminComment ||
                      receiptReturn.sellerComment ||
                      'Payment gateway or bank settlement failed. Please retry or contact support.'}
                  </p>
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
                {getRefundStage(receiptReturn) === 'completed' && (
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
          </div>
        </div>
      )}
    </div>
  );
};

export default RefundHistoryView;
