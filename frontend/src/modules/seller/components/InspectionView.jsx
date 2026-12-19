import React, { useState, useMemo } from 'react';
import {
  FiBox,
  FiTruck,
  FiSearch,
  FiCheckCircle,
  FiRotateCcw,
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
  FiPlus,
  FiPlay,
  FiUploadCloud,
  FiVideo,
  FiX,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import api from '../../../shared/utils/api';
import TableSkeleton from '../../../shared/components/skeletons/TableSkeleton';

const CONDITIONS = ['Good Condition', 'Damaged', 'Missing Parts', 'Not Working'];

const getInspectionId = (ret) =>
  ret?.inspectionCaseNumber || `INS-${String(ret?._id || '').slice(-4).toUpperCase()}`;

const getReturnDisplayId = (ret) =>
  ret?.returnNumber || `RET-${String(ret?._id || '').slice(-4).toUpperCase()}`;

const getOrderDisplayId = (ret) => {
  if (ret?.order?.orderNumber) return ret.order.orderNumber;
  const raw = ret?.order?._id ? String(ret.order._id) : String(ret?.order || '');
  return raw ? `#${raw.slice(-8).toUpperCase()}` : 'N/A';
};

const getProductCondition = (ret) => {
  if (ret?.inspection?.condition) return ret.inspection.condition;
  const reason = String(ret?.reason || '').toLowerCase();
  if (reason.includes('missing')) return 'Missing Parts';
  if (reason.includes('not working') || reason.includes('defective')) return 'Not Working';
  if (reason.includes('damage')) return 'Damaged';
  return 'Good Condition';
};

/**
 * Derive Inspection tab/status:
 * - completed: status === 'Completed' || inspection.status === 'Passed' || inspection.status === 'Failed'
 * - reinspection: status === 'Under Inspection' && inspection.status === 'Reinspection'
 * - in_progress: status === 'Under Inspection' && inspection.status === 'In Progress'
 * - received: (status === 'Received') || (status === 'Approved' && deliveryStatus === 'Returned')
 * - pending: status === 'Under Inspection' && (!inspection.status || inspection.status === 'Pending' || inspection.status === 'None')
 */
const getInspectionStage = (ret) => {
  if (
    ret?.status === 'Completed' ||
    ret?.inspection?.status === 'Passed' ||
    ret?.inspection?.status === 'Failed'
  ) {
    return 'completed';
  }
  if (ret?.status === 'Under Inspection') {
    if (ret?.inspection?.status === 'Reinspection') return 'reinspection';
    if (ret?.inspection?.status === 'In Progress') return 'in_progress';
    return 'pending';
  }
  if (ret?.status === 'Received' || (ret?.status === 'Approved' && ret?.deliveryStatus === 'Returned')) {
    return 'received';
  }
  return 'pending';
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

const InspectionView = ({
  returns = [],
  loading = false,
  processingId = null,
  onView,
  onUpdateStatus,
}) => {
  const [activeTab, setActiveTab] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [conditionInput, setConditionInput] = useState('all');
  const [inspectorInput, setInspectorInput] = useState('all');
  const [statusInput, setStatusInput] = useState('all');
  const [dateRangeInput, setDateRangeInput] = useState('all');

  const [appliedFilters, setAppliedFilters] = useState({
    search: '',
    condition: 'all',
    inspector: 'all',
    status: 'all',
    dateRange: 'all',
  });

  const [currentPage, setCurrentPage] = useState(1);
  const [openMenuId, setOpenMenuId] = useState(null);

  // Inspection Workspace Modal State
  const [activeInspection, setActiveInspection] = useState(null);
  const [readOnlyReport, setReadOnlyReport] = useState(false);
  const [assignedTo, setAssignedTo] = useState('');
  const [inspectionMode, setInspectionMode] = useState('Physical Inspection');
  const [inspectionDate, setInspectionDate] = useState('');
  const [inspectionTime, setInspectionTime] = useState('');
  const [condition, setCondition] = useState('Good Condition');
  const [decision, setDecision] = useState('Refund');
  const [notes, setNotes] = useState('');
  const [images, setImages] = useState([]);
  const [videoUrl, setVideoUrl] = useState(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);

  // New Inspection Modal State
  const [showNewModal, setShowNewModal] = useState(false);
  const [newReturnId, setNewReturnId] = useState('');
  const [newInspector, setNewInspector] = useState('');

  const pageSize = 5;

  const inspectionPool = useMemo(() => {
    return returns.filter(
      (ret) =>
        ret.status === 'Under Inspection' ||
        ret.status === 'Received' ||
        ret.status === 'Completed' ||
        (ret.status === 'Approved' && ret.deliveryStatus === 'Returned') ||
        (ret.inspection?.status && ret.inspection.status !== 'None')
    );
  }, [returns]);

  const eligibleForNewInspection = useMemo(() => {
    return returns.filter((ret) => ret.status === 'Pending' || ret.status === 'Received');
  }, [returns]);

  const inspectorOptions = useMemo(() => {
    const set = new Set();
    inspectionPool.forEach((r) => {
      if (r.inspection?.assignedTo) set.add(r.inspection.assignedTo);
    });
    return Array.from(set);
  }, [inspectionPool]);

  const counts = useMemo(() => {
    let pending = 0;
    let received = 0;
    let inProgress = 0;
    let completed = 0;
    let reinspection = 0;
    inspectionPool.forEach((r) => {
      const stage = getInspectionStage(r);
      if (stage === 'pending') pending += 1;
      else if (stage === 'received') received += 1;
      else if (stage === 'in_progress') inProgress += 1;
      else if (stage === 'completed') completed += 1;
      else if (stage === 'reinspection') reinspection += 1;
    });
    return {
      all: inspectionPool.length,
      pending,
      received,
      inProgress,
      completed,
      reinspection,
    };
  }, [inspectionPool]);

  const handleApplyFilters = (e) => {
    if (e) e.preventDefault();
    setAppliedFilters({
      search: searchInput,
      condition: conditionInput,
      inspector: inspectorInput,
      status: statusInput,
      dateRange: dateRangeInput,
    });
    setCurrentPage(1);
  };

  const filtered = useMemo(() => {
    const q = (appliedFilters.search || searchInput).trim().toLowerCase();
    return inspectionPool.filter((ret) => {
      const stage = getInspectionStage(ret);
      if (activeTab !== 'all' && stage !== activeTab) return false;
      if (appliedFilters.status !== 'all' && stage !== appliedFilters.status) return false;
      if (
        appliedFilters.condition !== 'all' &&
        getProductCondition(ret) !== appliedFilters.condition
      ) {
        return false;
      }
      if (
        appliedFilters.inspector !== 'all' &&
        (ret.inspection?.assignedTo || 'Unassigned') !== appliedFilters.inspector
      ) {
        return false;
      }
      if (
        !matchesDateRange(
          ret.inspection?.sentAt || ret.receivedAt || ret.updatedAt || ret.createdAt,
          appliedFilters.dateRange
        )
      ) {
        return false;
      }

      if (q) {
        const insId = getInspectionId(ret).toLowerCase();
        const retId = getReturnDisplayId(ret).toLowerCase();
        const orderId = getOrderDisplayId(ret).toLowerCase();
        const prodName = String(ret.product?.name || '').toLowerCase();
        const custName = String(ret.user?.fullName || '').toLowerCase();
        return (
          insId.includes(q) ||
          retId.includes(q) ||
          orderId.includes(q) ||
          prodName.includes(q) ||
          custName.includes(q)
        );
      }
      return true;
    });
  }, [inspectionPool, activeTab, appliedFilters, searchInput]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const startIdx = filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(safePage * pageSize, filtered.length);

  const openWorkspace = (ret, isReport = false) => {
    setActiveInspection(ret);
    setReadOnlyReport(isReport);
    setAssignedTo(ret.inspection?.assignedTo || '');
    setInspectionMode(ret.inspection?.mode || 'Physical Inspection');
    setInspectionDate(ret.inspection?.scheduledDate || '');
    setInspectionTime(ret.inspection?.scheduledTime || '');
    setCondition(getProductCondition(ret));
    setDecision(ret.inspection?.decision || 'Refund');
    const rawNotes = ret.inspection?.notes || '';
    const isAutoNote =
      rawNotes === 'Sent to inspection team for review' ||
      rawNotes === 'New inspection case created';
    setNotes(!isReport && isAutoNote ? '' : rawNotes);
    setImages(ret.inspection?.images || ret.dropoffProofImages || []);
    setVideoUrl(ret.inspection?.video || null);
  };

  const handleUploadMedia = async (files, type) => {
    if (!files || files.length === 0) return;
    setUploadingMedia(true);
    const toastId = toast.loading(
      type === 'video' ? 'Uploading inspection video...' : 'Uploading inspection photos...'
    );
    try {
      const formData = new FormData();
      if (type === 'video') {
        formData.append('video', files[0]);
      } else {
        Array.from(files).forEach((f) => formData.append('images', f));
      }
      const res = await api.post('/upload/bulk', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data?.success) {
        if (type === 'video' && res.data.videoUrl) {
          setVideoUrl(res.data.videoUrl);
        }
        if (type === 'images' && Array.isArray(res.data.images)) {
          setImages((prev) => [...prev, ...res.data.images].slice(0, 10));
        }
        toast.success(
          type === 'video' ? 'Inspection video uploaded' : 'Inspection photos uploaded',
          { id: toastId }
        );
      } else {
        toast.error('Upload failed', { id: toastId });
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to upload media', { id: toastId });
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleSaveProgress = async (nextInspectionStatus = 'In Progress') => {
    if (!activeInspection) return;
    await onUpdateStatus(activeInspection._id, 'Under Inspection', {
      inspectionStatus: nextInspectionStatus,
      assignedTo: assignedTo.trim(),
      inspectionMode,
      inspectionDate,
      inspectionTime,
      condition,
      decision,
      comment: notes.trim(),
      inspectionImages: images,
      inspectionVideo: videoUrl,
    });
    setActiveInspection(null);
  };

  const handleSubmitFinalDecision = async (e) => {
    e.preventDefault();
    if (!activeInspection) return;

    const isPostDelivery =
      activeInspection.deliveryStatus === 'Returned' || activeInspection.status === 'Received';

    if (decision === 'Reject') {
      await onUpdateStatus(activeInspection._id, 'Rejected', {
        inspectionResult: 'Failed',
        assignedTo: assignedTo.trim(),
        inspectionMode,
        inspectionDate,
        inspectionTime,
        condition,
        decision: 'Reject',
        comment: notes.trim() || 'Rejected after team inspection',
        inspectionImages: images,
        inspectionVideo: videoUrl,
        dropoffProofImages: images,
      });
      setActiveInspection(null);
      return;
    }

    if (isPostDelivery) {
      await onUpdateStatus(activeInspection._id, 'Completed', {
        inspectionResult: 'Passed',
        assignedTo: assignedTo.trim(),
        inspectionMode,
        inspectionDate,
        inspectionTime,
        condition,
        decision,
        comment: notes.trim() || `Inspection completed (${decision})`,
        inspectionImages: images,
        inspectionVideo: videoUrl,
        dropoffProofImages: images,
      });
    } else {
      await onUpdateStatus(activeInspection._id, 'Approved', {
        inspectionResult: 'Passed',
        assignedTo: assignedTo.trim(),
        inspectionMode,
        inspectionDate,
        inspectionTime,
        condition,
        decision,
        comment: notes.trim() || `Approved after team inspection (${decision})`,
        inspectionImages: images,
        inspectionVideo: videoUrl,
      });
    }
    setActiveInspection(null);
  };

  const handleCreateNewInspection = async (e) => {
    e.preventDefault();
    if (!newReturnId) {
      toast.error('Please select a return request');
      return;
    }
    await onUpdateStatus(newReturnId, 'Under Inspection', {
      inspectionStatus: 'Pending',
      assignedTo: newInspector.trim(),
    });
    setShowNewModal(false);
    setNewReturnId('');
    setNewInspector('');
  };

  const handleExportCsv = () => {
    const headers = [
      'Inspection ID',
      'Return ID',
      'Order ID',
      'Product',
      'Customer',
      'Received On',
      'Assigned To',
      'Product Condition',
      'Status',
      'Photos Count',
      'Video Attached',
    ];
    const stageLabels = {
      pending: 'Pending',
      received: 'Received',
      in_progress: 'In Progress',
      completed: 'Completed',
      reinspection: 'Reinspection',
    };
    const rows = filtered.map((ret) => {
      const stage = getInspectionStage(ret);
      const { date, time } = formatDateParts(
        ret.inspection?.sentAt || ret.receivedAt || ret.updatedAt || ret.createdAt
      );
      return [
        getInspectionId(ret),
        getReturnDisplayId(ret),
        getOrderDisplayId(ret),
        ret.product?.name || 'Product',
        ret.user?.fullName || 'Customer',
        `${date} ${time}`,
        ret.inspection?.assignedTo || 'Unassigned',
        getProductCondition(ret),
        stageLabels[stage] || stage,
        (ret.inspection?.images || []).length,
        ret.inspection?.video ? 'Yes' : 'No',
      ];
    });
    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `inspections-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderConditionPill = (cond) => {
    if (cond === 'Good Condition') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100">
          <FiCheckCircle size={12} /> Good Condition
        </span>
      );
    }
    if (cond === 'Missing Parts') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-600 border border-amber-100">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
          Missing Parts
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-50 text-rose-600 border border-rose-100">
        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
        {cond}
      </span>
    );
  };

  const renderStatusPill = (stage) => {
    if (stage === 'in_progress') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-50 text-blue-600 border border-blue-100">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
          In Progress
        </span>
      );
    }
    if (stage === 'completed') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          Completed
        </span>
      );
    }
    if (stage === 'reinspection') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-100">
          <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
          Reinspection
        </span>
      );
    }
    if (stage === 'received') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-100">
          <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
          Received
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-600 border border-amber-100">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
        Pending
      </span>
    );
  };

  const tabs = [
    { id: 'all', label: `All Inspections (${counts.all})` },
    { id: 'pending', label: `Pending (${counts.pending})` },
    { id: 'received', label: `Received (${counts.received})` },
    { id: 'in_progress', label: `In Progress (${counts.inProgress})` },
    { id: 'completed', label: `Completed (${counts.completed})` },
    { id: 'reinspection', label: `Reinspection (${counts.reinspection})` },
  ];

  const lifecycleSteps = [
    { title: 'Return Approved', sub: 'Request accepted', icon: FiCheckCircle, state: 'done' },
    { title: 'Product Received', sub: 'Returned product at warehouse', icon: FiBox, state: 'done' },
    { title: 'Inspection', sub: 'Check product condition', icon: FiSearch, state: 'active' },
    { title: 'Inspection Report', sub: 'Submit result & recommendation', icon: FiFileText, state: 'pending' },
    { title: 'Final Decision', sub: 'Refund / Replacement / Reject', icon: FiBox, state: 'pending' },
  ];

  return (
    <div className="w-full font-sans space-y-5 pb-10">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-rose-600">
            RETURNS &amp; REFUNDS &bull; INSPECTION
          </p>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">Inspection</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Inspect returned products, record condition, and submit inspection report for final decision (Refund / Replacement).
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNewModal(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
        >
          <FiPlus size={15} />
          New Inspection
        </button>
      </div>

      {/* 5 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 text-rose-500 flex items-center justify-center shrink-0">
            <FiBox size={18} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Pending Inspection</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{counts.pending}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-100 text-amber-500 flex items-center justify-center shrink-0">
            <FiTruck size={18} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Product Received</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{counts.received}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <FiSearch size={18} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">In Progress</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{counts.inProgress}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <FiCheckCircle size={18} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Completed</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{counts.completed}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 text-rose-500 flex items-center justify-center shrink-0">
            <FiRotateCcw size={18} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Reinspection</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{counts.reinspection}</p>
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
        <div className="relative flex-1 min-w-[210px]">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search by Inspection ID, Return ID, Order ID or Product..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-xs text-slate-700 placeholder:text-slate-400 outline-none focus:bg-white focus:border-rose-400"
          />
        </div>

        <select
          value={conditionInput}
          onChange={(e) => setConditionInput(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none focus:border-rose-400"
        >
          <option value="all">All Conditions</option>
          {CONDITIONS.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={inspectorInput}
          onChange={(e) => setInspectorInput(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none focus:border-rose-400"
        >
          <option value="all">All Inspectors</option>
          {inspectorOptions.map((ins) => (
            <option key={ins} value={ins}>
              {ins}
            </option>
          ))}
        </select>

        <select
          value={statusInput}
          onChange={(e) => setStatusInput(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none focus:border-rose-400"
        >
          <option value="all">All Status</option>
          <option value="pending">Pending</option>
          <option value="received">Received</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
          <option value="reinspection">Reinspection</option>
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
            No inspection cases found for the selected filters.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs whitespace-nowrap">
                <thead className="bg-slate-50/80 border-b border-slate-200/80 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3.5">INSPECTION ID</th>
                    <th className="px-4 py-3.5">RETURN ID</th>
                    <th className="px-4 py-3.5">ORDER ID</th>
                    <th className="px-4 py-3.5">PRODUCT</th>
                    <th className="px-4 py-3.5">CUSTOMER</th>
                    <th className="px-4 py-3.5">RECEIVED ON</th>
                    <th className="px-4 py-3.5">ASSIGNED TO</th>
                    <th className="px-4 py-3.5">PRODUCT CONDITION</th>
                    <th className="px-4 py-3.5">STATUS</th>
                    <th className="px-4 py-3.5">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paged.map((ret) => {
                    const insId = getInspectionId(ret);
                    const retId = getReturnDisplayId(ret);
                    const orderId = getOrderDisplayId(ret);
                    const { date, time } = formatDateParts(
                      ret.inspection?.sentAt || ret.receivedAt || ret.updatedAt || ret.createdAt
                    );
                    const cond = getProductCondition(ret);
                    const stage = getInspectionStage(ret);
                    const hasMedia =
                      (ret.inspection?.images?.length || 0) > 0 || Boolean(ret.inspection?.video);

                    return (
                      <tr key={ret._id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-4 py-3.5">
                          <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold text-[11px]">
                            {insId}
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
                              <p className="font-semibold text-slate-900 max-w-[160px] truncate">
                                {ret.product?.name || 'Product'}
                              </p>
                              <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                                <span>SKU: {ret.product?.sku || 'N/A'}</span>
                                {hasMedia && (
                                  <span className="text-blue-600 font-semibold">&bull; Media attached</span>
                                )}
                              </div>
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
                          <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                            <FiUser size={12} className="text-slate-400" />
                            {ret.inspection?.assignedTo || 'Unassigned'}
                          </span>
                          {(ret.inspection?.mode || ret.inspection?.scheduledDate) && (
                            <p className="text-[10px] text-slate-500 mt-0.5">
                              {ret.inspection?.mode || 'Inspection'}
                              {ret.inspection?.scheduledDate ? ` • ${ret.inspection.scheduledDate}` : ''}
                              {ret.inspection?.scheduledTime ? ` ${ret.inspection.scheduledTime}` : ''}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3.5">{renderConditionPill(cond)}</td>

                        <td className="px-4 py-3.5">{renderStatusPill(stage)}</td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1.5 relative">
                            {(stage === 'pending' || stage === 'received') && (
                              <button
                                type="button"
                                onClick={() => openWorkspace(ret, false)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-300 bg-white hover:bg-rose-50 text-rose-600 font-semibold text-xs transition-colors cursor-pointer"
                              >
                                <FiSearch size={12} />
                                Start Inspection
                              </button>
                            )}

                            {stage === 'in_progress' && (
                              <button
                                type="button"
                                onClick={() => openWorkspace(ret, false)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-300 bg-white hover:bg-rose-50 text-rose-600 font-semibold text-xs transition-colors cursor-pointer"
                              >
                                <FiPlay size={12} />
                                Continue
                              </button>
                            )}

                            {stage === 'completed' && (
                              <button
                                type="button"
                                onClick={() => openWorkspace(ret, true)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-50 text-emerald-700 font-semibold text-xs transition-colors cursor-pointer"
                              >
                                <FiFileText size={12} />
                                View Report
                              </button>
                            )}

                            {stage === 'reinspection' && (
                              <button
                                type="button"
                                onClick={() => openWorkspace(ret, false)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-300 bg-white hover:bg-rose-50 text-rose-600 font-semibold text-xs transition-colors cursor-pointer"
                              >
                                <FiRotateCcw size={12} />
                                Reinspect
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
                                      openWorkspace(ret, stage === 'completed');
                                    }}
                                    className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                                  >
                                    <FiFileText size={13} />
                                    {stage === 'completed' ? 'View Inspection Report' : 'Open Inspection'}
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

      {/* Inspection Workspace / Report Modal (with Images & Video Upload) */}
      {activeInspection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden border border-slate-100 font-sans">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
                  {readOnlyReport ? 'Completed Inspection Report' : 'Team Inspection Workspace'}
                </p>
                <h3 className="text-base font-bold text-slate-900">
                  {getInspectionId(activeInspection)} &bull; {getReturnDisplayId(activeInspection)} &bull;{' '}
                  {getOrderDisplayId(activeInspection)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveInspection(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
              >
                <FiX size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitFinalDecision} className="p-6 space-y-5 overflow-y-auto flex-1 text-xs">
              {/* Product Summary */}
              <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200/70 flex items-center gap-3.5">
                <img
                  src={
                    activeInspection.product?.images?.[0] ||
                    'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=200'
                  }
                  alt=""
                  className="w-14 h-14 rounded-xl object-cover border border-slate-200 bg-white shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-slate-900 text-sm truncate">
                    {activeInspection.product?.name || 'Product'}
                  </p>
                  <p className="text-slate-500 mt-0.5">
                    Customer: {activeInspection.user?.fullName || 'Customer'} &bull; Reason:{' '}
                    <span className="font-semibold text-rose-600">{activeInspection.reason}</span>
                  </p>
                </div>
              </div>

              {/* Inspector + Condition + Decision */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Assigned Inspector
                  </label>
                  <input
                    type="text"
                    disabled={readOnlyReport}
                    value={assignedTo}
                    onChange={(e) => setAssignedTo(e.target.value)}
                    placeholder="e.g. Rohit Das"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-800 outline-none focus:bg-white focus:border-rose-400 disabled:opacity-70"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Product Condition
                  </label>
                  <select
                    disabled={readOnlyReport}
                    value={condition}
                    onChange={(e) => setCondition(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 outline-none focus:border-rose-400 disabled:opacity-70"
                  >
                    {CONDITIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Final Decision
                  </label>
                  <select
                    disabled={readOnlyReport}
                    value={decision}
                    onChange={(e) => setDecision(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 outline-none focus:border-rose-400 disabled:opacity-70"
                  >
                    <option value="Refund">Approve / Refund</option>
                    <option value="Replacement">Approve / Replacement</option>
                    <option value="Reject">Reject Return</option>
                  </select>
                </div>
              </div>

              {/* Inspection Mode + Date + Time */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Inspection Mode
                  </label>
                  <select
                    disabled={readOnlyReport}
                    value={inspectionMode}
                    onChange={(e) => setInspectionMode(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 outline-none focus:border-rose-400 disabled:opacity-70"
                  >
                    <option value="Physical Inspection">Physical Inspection</option>
                    <option value="Video Conferencing">Video Conferencing</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Inspection Date
                  </label>
                  <input
                    type="date"
                    disabled={readOnlyReport}
                    value={inspectionDate}
                    onChange={(e) => setInspectionDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-800 outline-none focus:bg-white focus:border-rose-400 disabled:opacity-70"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Inspection Time
                  </label>
                  <input
                    type="time"
                    disabled={readOnlyReport}
                    value={inspectionTime}
                    onChange={(e) => setInspectionTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-800 outline-none focus:bg-white focus:border-rose-400 disabled:opacity-70"
                  />
                </div>
              </div>

              {/* Team Inspection Photos */}
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Team Inspection Photos ({images.length}/10)
                </label>
                <div className="flex flex-wrap gap-2.5">
                  {images.map((imgUrl, idx) => (
                    <div
                      key={idx}
                      className="relative w-20 h-20 rounded-xl overflow-hidden border border-slate-200 bg-slate-50"
                    >
                      <a href={imgUrl} target="_blank" rel="noopener noreferrer">
                        <img src={imgUrl} alt={`Inspection ${idx + 1}`} className="w-full h-full object-cover" />
                      </a>
                      {!readOnlyReport && (
                        <button
                          type="button"
                          onClick={() => setImages(images.filter((_, i) => i !== idx))}
                          className="absolute top-1 right-1 bg-rose-600 text-white rounded-full p-0.5 hover:bg-rose-700 cursor-pointer"
                        >
                          <FiX size={10} />
                        </button>
                      )}
                    </div>
                  ))}
                  {!readOnlyReport && images.length < 10 && (
                    <label className="w-20 h-20 rounded-xl border-2 border-dashed border-slate-300 flex flex-col items-center justify-center cursor-pointer hover:bg-slate-50 text-slate-400 hover:text-slate-600">
                      <FiUploadCloud size={18} />
                      <span className="text-[10px] font-semibold mt-1">Add Photos</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        disabled={uploadingMedia}
                        className="hidden"
                        onChange={(e) => handleUploadMedia(e.target.files, 'images')}
                      />
                    </label>
                  )}
                  {readOnlyReport && images.length === 0 && (
                    <p className="text-slate-400 italic">No inspection photos attached.</p>
                  )}
                </div>
              </div>

              {/* Team Inspection Video */}
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Team Inspection Video
                </label>
                {videoUrl ? (
                  <div className="space-y-2">
                    <video
                      src={videoUrl}
                      controls
                      className="w-full max-h-56 rounded-2xl border border-slate-200 bg-black"
                    />
                    {!readOnlyReport && (
                      <button
                        type="button"
                        onClick={() => setVideoUrl(null)}
                        className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                      >
                        Remove Video
                      </button>
                    )}
                  </div>
                ) : !readOnlyReport ? (
                  <label className="flex items-center justify-center gap-2 w-full py-4 rounded-2xl border-2 border-dashed border-slate-300 cursor-pointer hover:bg-slate-50 text-slate-500 hover:text-slate-700">
                    <FiVideo size={18} />
                    <span className="font-semibold">
                      {uploadingMedia ? 'Uploading...' : 'Upload Inspection Video (MP4 / WebM)'}
                    </span>
                    <input
                      type="file"
                      accept="video/*"
                      disabled={uploadingMedia}
                      className="hidden"
                      onChange={(e) => handleUploadMedia(e.target.files, 'video')}
                    />
                  </label>
                ) : (
                  <p className="text-slate-400 italic">No inspection video attached.</p>
                )}
              </div>

              {/* Inspection Notes */}
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Inspection Notes &amp; Findings
                </label>
                <textarea
                  rows={3}
                  disabled={readOnlyReport}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Record physical condition, missing parts, functionality check, and recommendation..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-800 outline-none focus:bg-white focus:border-rose-400 resize-none disabled:opacity-70"
                />
              </div>

              {/* Modal Footer Buttons */}
              <div className="pt-2 flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setActiveInspection(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Close
                </button>

                {!readOnlyReport && (
                  <>
                    <button
                      type="button"
                      disabled={processingId === activeInspection._id || uploadingMedia}
                      onClick={() => handleSaveProgress('Reinspection')}
                      className="px-3.5 py-2 rounded-xl border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Mark Reinspection
                    </button>
                    <button
                      type="button"
                      disabled={processingId === activeInspection._id || uploadingMedia}
                      onClick={() => handleSaveProgress('In Progress')}
                      className="px-3.5 py-2 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Save Progress
                    </button>
                    <button
                      type="submit"
                      disabled={processingId === activeInspection._id || uploadingMedia}
                      className="px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold shadow-sm cursor-pointer disabled:opacity-50"
                    >
                      Submit Report &amp; Finalize
                    </button>
                  </>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* + New Inspection Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-100 font-sans">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Start New Inspection</h3>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
              >
                <FiX size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateNewInspection} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Select Return Request
                </label>
                <select
                  value={newReturnId}
                  onChange={(e) => setNewReturnId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 outline-none focus:border-rose-400"
                >
                  <option value="">Choose a return request...</option>
                  {eligibleForNewInspection.map((r) => (
                    <option key={r._id} value={r._id}>
                      {getReturnDisplayId(r)} &bull; {r.product?.name || 'Product'} ({r.status})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Assign Inspector (Optional)
                </label>
                <input
                  type="text"
                  value={newInspector}
                  onChange={(e) => setNewInspector(e.target.value)}
                  placeholder="e.g. Rohit Das"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-800 outline-none focus:bg-white focus:border-rose-400"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
                >
                  Create Inspection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default InspectionView;
