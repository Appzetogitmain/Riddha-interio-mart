import React, { useState, useMemo } from 'react';
import {
  FiShield,
  FiClock,
  FiUsers,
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
  FiEdit2,
  FiRotateCcw,
  FiBox,
  FiUploadCloud,
  FiX,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import api from '../../../shared/utils/api';
import TableSkeleton from '../../../shared/components/skeletons/TableSkeleton';

const DISPUTE_TYPES = [
  'Refund Not Received',
  'Wrong Product',
  'Product Damaged',
  'Return Charges Dispute',
  'Replacement Delay',
  'Inspection Dispute',
  'Other',
];

const getDisputeId = (ret) =>
  ret?.dispute?.disputeId || `DIS-${String(ret?._id || '').slice(-4).toUpperCase()}`;

const getReturnDisplayId = (ret) =>
  ret?.returnNumber || `RET-${String(ret?._id || '').slice(-4).toUpperCase()}`;

const getOrderDisplayId = (ret) => {
  if (ret?.order?.orderNumber) return ret.order.orderNumber;
  const raw = ret?.order?._id ? String(ret.order._id) : String(ret?.order || '');
  return raw ? `ORD-${raw.slice(-5).toUpperCase()}` : 'N/A';
};

const getDisputeType = (ret) => {
  if (ret?.dispute?.type) return ret.dispute.type;
  if (ret?.refundStatus === 'Failed') return 'Refund Not Received';
  if (ret?.inspection?.status === 'Failed') return 'Inspection Dispute';
  const r = String(ret?.reason || '').toLowerCase();
  if (r.includes('wrong')) return 'Wrong Product';
  if (r.includes('damage')) return 'Product Damaged';
  return 'Other';
};

const getRaisedBy = (ret) => {
  if (ret?.dispute?.raisedBy) return ret.dispute.raisedBy;
  if (ret?.inspection?.status === 'Failed') return 'Seller';
  return 'Customer';
};

const getDisputeStatus = (ret) => {
  const st = ret?.dispute?.status;
  if (st && st !== 'None') return st;
  return 'Open';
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

const DisputesView = ({
  returns = [],
  loading = false,
  processingId = null,
  onView,
  onRaiseDispute,
  onUpdateDispute,
}) => {
  const [activeTab, setActiveTab] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [typeInput, setTypeInput] = useState('all');
  const [raisedByInput, setRaisedByInput] = useState('all');
  const [statusInput, setStatusInput] = useState('all');
  const [dateRangeInput, setDateRangeInput] = useState('all');

  const [appliedFilters, setAppliedFilters] = useState({
    search: '',
    type: 'all',
    raisedBy: 'all',
    status: 'all',
    dateRange: 'all',
  });

  const [currentPage, setCurrentPage] = useState(1);
  const [openMenuId, setOpenMenuId] = useState(null);

  // Raise Dispute Modal
  const [showRaiseModal, setShowRaiseModal] = useState(false);
  const [raiseReturnId, setRaiseReturnId] = useState('');
  const [raiseType, setRaiseType] = useState('Return Charges Dispute');
  const [raiseDesc, setRaiseDesc] = useState('');
  const [raiseImages, setRaiseImages] = useState([]);
  const [uploadingMedia, setUploadingMedia] = useState(false);

  // Dispute Workspace / Resolution Modal
  const [activeDispute, setActiveDispute] = useState(null);
  const [readOnlyDetails, setReadOnlyDetails] = useState(false);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [evidenceImages, setEvidenceImages] = useState([]);

  const pageSize = 5;

  const disputePool = useMemo(() => {
    return returns.filter(
      (r) =>
        (r.dispute?.status && r.dispute.status !== 'None') ||
        r.status === 'Rejected' ||
        r.refundStatus === 'Failed' ||
        r.deliveryStatus === 'Rejected' ||
        r.inspection?.status === 'Failed'
    );
  }, [returns]);

  const eligibleForDispute = useMemo(() => {
    return returns.filter((r) => !r.dispute?.status || r.dispute.status === 'None');
  }, [returns]);

  const counts = useMemo(() => {
    let open = 0;
    let underReview = 0;
    let resPending = 0;
    let resolved = 0;
    let rejected = 0;
    disputePool.forEach((r) => {
      const st = getDisputeStatus(r);
      if (st === 'Open') open += 1;
      else if (st === 'Under Review') underReview += 1;
      else if (st === 'Resolution Pending') resPending += 1;
      else if (st === 'Resolved') resolved += 1;
      else if (st === 'Rejected') rejected += 1;
    });
    return {
      total: disputePool.length,
      open,
      underReview,
      resPending,
      resolved,
      rejected,
    };
  }, [disputePool]);

  const handleApplyFilters = (e) => {
    if (e) e.preventDefault();
    setAppliedFilters({
      search: searchInput,
      type: typeInput,
      raisedBy: raisedByInput,
      status: statusInput,
      dateRange: dateRangeInput,
    });
    setCurrentPage(1);
  };

  const filtered = useMemo(() => {
    const q = (appliedFilters.search || searchInput).trim().toLowerCase();
    return disputePool.filter((ret) => {
      const st = getDisputeStatus(ret);
      if (activeTab !== 'all' && st !== activeTab) return false;
      if (appliedFilters.status !== 'all' && st !== appliedFilters.status) return false;
      if (appliedFilters.type !== 'all' && getDisputeType(ret) !== appliedFilters.type) {
        return false;
      }
      if (appliedFilters.raisedBy !== 'all' && getRaisedBy(ret) !== appliedFilters.raisedBy) {
        return false;
      }
      if (!matchesDateRange(ret.dispute?.raisedAt || ret.updatedAt || ret.createdAt, appliedFilters.dateRange)) {
        return false;
      }

      if (q) {
        const disId = getDisputeId(ret).toLowerCase();
        const retId = getReturnDisplayId(ret).toLowerCase();
        const ordId = getOrderDisplayId(ret).toLowerCase();
        const cust = String(ret.user?.fullName || '').toLowerCase();
        const prod = String(ret.product?.name || '').toLowerCase();
        return (
          disId.includes(q) ||
          retId.includes(q) ||
          ordId.includes(q) ||
          cust.includes(q) ||
          prod.includes(q)
        );
      }
      return true;
    });
  }, [disputePool, activeTab, appliedFilters, searchInput]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const startIdx = filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(safePage * pageSize, filtered.length);

  const openWorkspace = (ret, isReadOnly = false) => {
    setActiveDispute(ret);
    setReadOnlyDetails(isReadOnly);
    setResolutionNotes(ret.dispute?.resolutionNotes || '');
    setEvidenceImages(ret.dispute?.evidenceImages || []);
  };

  const handleUploadEvidence = async (files, target) => {
    if (!files || files.length === 0) return;
    setUploadingMedia(true);
    const toastId = toast.loading('Uploading evidence photos...');
    try {
      const formData = new FormData();
      Array.from(files).forEach((f) => formData.append('images', f));
      const res = await api.post('/upload/bulk', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data?.success && Array.isArray(res.data.images)) {
        if (target === 'raise') {
          setRaiseImages((prev) => [...prev, ...res.data.images].slice(0, 5));
        } else {
          setEvidenceImages((prev) => [...prev, ...res.data.images].slice(0, 5));
        }
        toast.success('Evidence uploaded', { id: toastId });
      } else {
        toast.error('Upload failed', { id: toastId });
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to upload evidence', { id: toastId });
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleRaiseSubmit = async (e) => {
    e.preventDefault();
    if (!raiseReturnId) {
      toast.error('Please select a return request');
      return;
    }
    await onRaiseDispute(raiseReturnId, {
      type: raiseType,
      description: raiseDesc.trim(),
      evidenceImages: raiseImages,
    });
    setShowRaiseModal(false);
    setRaiseReturnId('');
    setRaiseDesc('');
    setRaiseImages([]);
  };

  const handleDisputeAction = async (nextStatus) => {
    if (!activeDispute) return;
    await onUpdateDispute(activeDispute._id, {
      status: nextStatus,
      resolutionNotes: resolutionNotes.trim(),
      evidenceImages,
    });
    setActiveDispute(null);
  };

  const handleExportCsv = () => {
    const headers = [
      'Dispute ID',
      'Return ID',
      'Order ID',
      'Product',
      'Dispute Type',
      'Raised By',
      'Customer',
      'Raised On',
      'Last Update',
      'Status',
    ];
    const rows = filtered.map((ret) => {
      const raised = formatDateParts(ret.dispute?.raisedAt || ret.createdAt);
      const updated = formatDateParts(ret.dispute?.updatedAt || ret.updatedAt);
      return [
        getDisputeId(ret),
        getReturnDisplayId(ret),
        getOrderDisplayId(ret),
        ret.product?.name || 'Product',
        getDisputeType(ret),
        getRaisedBy(ret),
        ret.user?.fullName || 'Customer',
        `${raised.date} ${raised.time}`,
        `${updated.date} ${updated.time}`,
        getDisputeStatus(ret),
      ];
    });
    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `disputes-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderTypePill = (type) => {
    if (type === 'Wrong Product') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-100">
          <FiBox size={12} /> {type}
        </span>
      );
    }
    if (type === 'Product Damaged') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-100">
          <FiBox size={12} /> {type}
        </span>
      );
    }
    if (type === 'Return Charges Dispute') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-100">
          <FiFileText size={12} /> {type}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-50 text-rose-600 border border-rose-100">
        <FiRotateCcw size={12} /> {type}
      </span>
    );
  };

  const renderStatusPill = (status) => {
    if (status === 'Under Review') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-50 text-blue-600 border border-blue-100">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
          Under Review
        </span>
      );
    }
    if (status === 'Resolution Pending') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-100">
          <FiClock size={12} /> Resolution Pending
        </span>
      );
    }
    if (status === 'Resolved') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100">
          <FiCheckCircle size={12} /> Resolved
        </span>
      );
    }
    if (status === 'Rejected') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-50 text-rose-600 border border-rose-100">
          <FiXCircle size={12} /> Rejected
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-600 border border-amber-100">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
        Open
      </span>
    );
  };

  const tabs = [
    { id: 'all', label: `All Disputes (${counts.total})` },
    { id: 'Open', label: `Open (${counts.open})` },
    { id: 'Under Review', label: `Under Review (${counts.underReview})` },
    { id: 'Resolution Pending', label: `Resolution Pending (${counts.resPending})` },
    { id: 'Resolved', label: `Resolved (${counts.resolved})` },
    { id: 'Rejected', label: `Rejected (${counts.rejected})` },
  ];

  const lifecycleSteps = [
    { title: 'Dispute Raised', sub: 'By customer / seller', icon: FiFileText, state: 'done' },
    { title: 'Under Review', sub: 'Verify details & evidence', icon: FiSearch, state: 'done' },
    { title: 'Resolution', sub: 'Decision by admin', icon: FiShield, state: 'active' },
    { title: 'Closed', sub: 'Resolved or Rejected', icon: FiCheckCircle, state: 'done' },
  ];

  return (
    <div className="w-full font-sans space-y-5 pb-10">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-rose-600">
            RETURNS &amp; REFUNDS &bull; DISPUTES
          </p>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">Disputes</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Handle return, refund, replacement or charge disputes raised by customers or sellers.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowRaiseModal(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 text-xs font-semibold shadow-sm transition-colors cursor-pointer"
        >
          <FiPlus size={15} />
          Raise Dispute
        </button>
      </div>

      {/* 6 KPI Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 text-rose-500 flex items-center justify-center shrink-0">
            <FiShield size={18} />
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-500">Total Disputes</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{counts.total}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-100 text-amber-500 flex items-center justify-center shrink-0">
            <FiClock size={18} />
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-500">Open</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{counts.open}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <FiUsers size={18} />
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-500">Under Review</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{counts.underReview}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 text-rose-500 flex items-center justify-center shrink-0">
            <FiShield size={18} />
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-500">Resolution Pending</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{counts.resPending}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <FiCheckCircle size={18} />
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-500">Resolved</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{counts.resolved}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 text-rose-500 flex items-center justify-center shrink-0">
            <FiXCircle size={18} />
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-500">Rejected</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{counts.rejected}</p>
          </div>
        </div>
      </div>

      {/* 4-Step Lifecycle Banner */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm px-5 py-4 overflow-x-auto">
        <div className="flex items-center justify-between min-w-[700px] gap-2">
          {lifecycleSteps.map((step, idx) => {
            const Icon = step.icon;
            const isActive = step.state === 'active';
            const isDone = step.state === 'done';
            return (
              <React.Fragment key={step.title}>
                <div
                  className={`flex items-center gap-3 px-4 py-2 rounded-xl ${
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
        <div className="relative flex-1 min-w-[210px]">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search by Dispute ID, Return ID, Order ID, Customer or Product..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-xs text-slate-700 placeholder:text-slate-400 outline-none focus:bg-white focus:border-rose-400"
          />
        </div>

        <select
          value={typeInput}
          onChange={(e) => setTypeInput(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none focus:border-rose-400"
        >
          <option value="all">All Dispute Types</option>
          {DISPUTE_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <select
          value={raisedByInput}
          onChange={(e) => setRaisedByInput(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none focus:border-rose-400"
        >
          <option value="all">All Raised By</option>
          <option value="Customer">Customer</option>
          <option value="Seller">Seller</option>
        </select>

        <select
          value={statusInput}
          onChange={(e) => setStatusInput(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none focus:border-rose-400"
        >
          <option value="all">All Status</option>
          <option value="Open">Open</option>
          <option value="Under Review">Under Review</option>
          <option value="Resolution Pending">Resolution Pending</option>
          <option value="Resolved">Resolved</option>
          <option value="Rejected">Rejected</option>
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
            No disputes found for the selected filters.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs whitespace-nowrap">
                <thead className="bg-slate-50/80 border-b border-slate-200/80 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3.5">DISPUTE ID</th>
                    <th className="px-4 py-3.5">RETURN ID</th>
                    <th className="px-4 py-3.5">ORDER ID</th>
                    <th className="px-4 py-3.5">PRODUCT</th>
                    <th className="px-4 py-3.5">DISPUTE TYPE</th>
                    <th className="px-4 py-3.5">RAISED BY</th>
                    <th className="px-4 py-3.5">CUSTOMER / SELLER</th>
                    <th className="px-4 py-3.5">RAISED ON</th>
                    <th className="px-4 py-3.5">LAST UPDATE</th>
                    <th className="px-4 py-3.5">STATUS</th>
                    <th className="px-4 py-3.5">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paged.map((ret) => {
                    const disId = getDisputeId(ret);
                    const retId = getReturnDisplayId(ret);
                    const orderId = getOrderDisplayId(ret);
                    const type = getDisputeType(ret);
                    const raisedBy = getRaisedBy(ret);
                    const status = getDisputeStatus(ret);
                    const raised = formatDateParts(ret.dispute?.raisedAt || ret.createdAt);
                    const updated = formatDateParts(ret.dispute?.updatedAt || ret.updatedAt);

                    return (
                      <tr key={ret._id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-4 py-3.5">
                          <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold text-[11px]">
                            {disId}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 font-semibold text-slate-700">{retId}</td>

                        <td className="px-4 py-3.5 font-medium text-slate-600">{orderId}</td>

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
                              <p className="font-semibold text-slate-900 max-w-[155px] truncate">
                                {ret.product?.name || 'Product'}
                              </p>
                              <p className="text-[10px] text-slate-400">
                                SKU: {ret.product?.sku || 'N/A'}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3.5">{renderTypePill(type)}</td>

                        <td className="px-4 py-3.5">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                            <FiUser size={12} className="text-slate-400" />
                            {raisedBy}
                          </span>
                        </td>

                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-slate-800">
                            {ret.user?.fullName || 'Customer'}
                          </p>
                          <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                            <FiPhone size={10} className="text-slate-400" />
                            {ret.user?.phone || ret.order?.shippingAddress?.mobileNumber || 'N/A'}
                          </p>
                        </td>

                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-slate-800">{raised.date}</p>
                          <p className="text-[11px] text-slate-400">{raised.time}</p>
                        </td>

                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-slate-800">{updated.date}</p>
                          <p className="text-[11px] text-slate-400">{updated.time}</p>
                        </td>

                        <td className="px-4 py-3.5">{renderStatusPill(status)}</td>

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

                            {status === 'Open' && (
                              <button
                                type="button"
                                onClick={() => openWorkspace(ret, false)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-300 bg-white hover:bg-rose-50 text-rose-600 font-semibold text-xs transition-colors cursor-pointer"
                              >
                                <FiShield size={12} />
                                Resolve
                              </button>
                            )}

                            {status === 'Under Review' && (
                              <button
                                type="button"
                                onClick={() => openWorkspace(ret, false)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
                              >
                                <FiEdit2 size={12} />
                                Update
                              </button>
                            )}

                            {status === 'Resolution Pending' && (
                              <button
                                type="button"
                                onClick={() => openWorkspace(ret, false)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-300 bg-white hover:bg-rose-50 text-rose-600 font-semibold text-xs transition-colors cursor-pointer"
                              >
                                <FiShield size={12} />
                                Decide
                              </button>
                            )}

                            {(status === 'Resolved' || status === 'Rejected') && (
                              <button
                                type="button"
                                onClick={() => openWorkspace(ret, true)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
                              >
                                <FiFileText size={12} />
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
                                      openWorkspace(
                                        ret,
                                        status === 'Resolved' || status === 'Rejected'
                                      );
                                    }}
                                    className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                                  >
                                    <FiFileText size={13} /> Open Dispute Case
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      onView(ret);
                                    }}
                                    className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                                  >
                                    <FiEye size={13} /> View Return Details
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

      {/* + Raise Dispute Modal */}
      {showRaiseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-100 font-sans">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Raise Dispute</h3>
              <button
                type="button"
                onClick={() => setShowRaiseModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
              >
                <FiX size={18} />
              </button>
            </div>
            <form onSubmit={handleRaiseSubmit} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Select Return Request
                </label>
                <select
                  value={raiseReturnId}
                  onChange={(e) => setRaiseReturnId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 outline-none focus:border-rose-400"
                >
                  <option value="">Choose a return request...</option>
                  {eligibleForDispute.map((r) => (
                    <option key={r._id} value={r._id}>
                      {getReturnDisplayId(r)} &bull; {r.product?.name || 'Product'} ({r.status})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Dispute Type
                </label>
                <select
                  value={raiseType}
                  onChange={(e) => setRaiseType(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 outline-none focus:border-rose-400"
                >
                  {DISPUTE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={raiseDesc}
                  onChange={(e) => setRaiseDesc(e.target.value)}
                  placeholder="Describe the dispute reason and details..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-800 outline-none focus:bg-white focus:border-rose-400 resize-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Evidence Photos (Optional)
                </label>
                <div className="flex flex-wrap gap-2">
                  {raiseImages.map((url, idx) => (
                    <div key={idx} className="relative w-14 h-14 rounded-xl overflow-hidden border border-slate-200">
                      <img src={url} alt="" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setRaiseImages(raiseImages.filter((_, i) => i !== idx))}
                        className="absolute top-0.5 right-0.5 bg-rose-600 text-white rounded-full p-0.5"
                      >
                        <FiX size={9} />
                      </button>
                    </div>
                  ))}
                  {raiseImages.length < 5 && (
                    <label className="w-14 h-14 rounded-xl border-2 border-dashed border-slate-300 flex items-center justify-center cursor-pointer text-slate-400 hover:text-slate-600">
                      <FiUploadCloud size={18} />
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        disabled={uploadingMedia}
                        className="hidden"
                        onChange={(e) => handleUploadEvidence(e.target.files, 'raise')}
                      />
                    </label>
                  )}
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRaiseModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploadingMedia}
                  className="px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  Submit Dispute
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Dispute Resolution / Details Modal */}
      {activeDispute && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-100 font-sans">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
                  {readOnlyDetails ? 'Dispute Resolution Details' : 'Manage Dispute Case'}
                </p>
                <h3 className="text-base font-bold text-slate-900">
                  {getDisputeId(activeDispute)} &bull; {getReturnDisplayId(activeDispute)} &bull;{' '}
                  {getOrderDisplayId(activeDispute)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveDispute(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
              >
                <FiX size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto text-xs">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-slate-900 text-sm">
                    {activeDispute.product?.name || 'Product'}
                  </p>
                  <p className="text-slate-500 mt-0.5">
                    Type: <span className="font-semibold text-slate-800">{getDisputeType(activeDispute)}</span> &bull; Raised By:{' '}
                    <span className="font-semibold text-slate-800">{getRaisedBy(activeDispute)}</span>
                  </p>
                </div>
                {renderStatusPill(getDisputeStatus(activeDispute))}
              </div>

              {activeDispute.dispute?.description && (
                <div className="p-3.5 rounded-2xl bg-amber-50/50 border border-amber-200/70">
                  <p className="text-[10px] font-bold uppercase text-amber-800">Dispute Description</p>
                  <p className="text-slate-700 mt-1 leading-relaxed">
                    {activeDispute.dispute.description}
                  </p>
                </div>
              )}

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Evidence Photos ({evidenceImages.length}/5)
                </label>
                <div className="flex flex-wrap gap-2">
                  {evidenceImages.map((url, idx) => (
                    <div key={idx} className="relative w-16 h-16 rounded-xl overflow-hidden border border-slate-200">
                      <a href={url} target="_blank" rel="noopener noreferrer">
                        <img src={url} alt="" className="w-full h-full object-cover" />
                      </a>
                      {!readOnlyDetails && (
                        <button
                          type="button"
                          onClick={() =>
                            setEvidenceImages(evidenceImages.filter((_, i) => i !== idx))
                          }
                          className="absolute top-0.5 right-0.5 bg-rose-600 text-white rounded-full p-0.5"
                        >
                          <FiX size={9} />
                        </button>
                      )}
                    </div>
                  ))}
                  {!readOnlyDetails && evidenceImages.length < 5 && (
                    <label className="w-16 h-16 rounded-xl border-2 border-dashed border-slate-300 flex items-center justify-center cursor-pointer text-slate-400 hover:text-slate-600">
                      <FiUploadCloud size={18} />
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        disabled={uploadingMedia}
                        className="hidden"
                        onChange={(e) => handleUploadEvidence(e.target.files, 'resolve')}
                      />
                    </label>
                  )}
                  {readOnlyDetails && evidenceImages.length === 0 && (
                    <p className="text-slate-400 italic">No evidence photos attached.</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Resolution Notes
                </label>
                <textarea
                  rows={3}
                  disabled={readOnlyDetails}
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  placeholder="Enter review findings or final resolution decision..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-800 outline-none focus:bg-white focus:border-rose-400 resize-none disabled:opacity-70"
                />
              </div>

              <div className="pt-2 flex flex-wrap justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setActiveDispute(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Close
                </button>
                {!readOnlyDetails && (
                  <>
                    <button
                      type="button"
                      disabled={processingId === activeDispute._id || uploadingMedia}
                      onClick={() => handleDisputeAction('Under Review')}
                      className="px-3.5 py-2 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Under Review
                    </button>
                    <button
                      type="button"
                      disabled={processingId === activeDispute._id || uploadingMedia}
                      onClick={() => handleDisputeAction('Resolution Pending')}
                      className="px-3.5 py-2 rounded-xl border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Resolution Pending
                    </button>
                    <button
                      type="button"
                      disabled={processingId === activeDispute._id || uploadingMedia}
                      onClick={() => handleDisputeAction('Rejected')}
                      className="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={processingId === activeDispute._id || uploadingMedia}
                      onClick={() => handleDisputeAction('Resolved')}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Resolve Dispute
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DisputesView;
