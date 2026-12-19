import React, { useState, useEffect, useMemo } from 'react';
import {
  FiRefreshCcw,
  FiCheck,
  FiX,
  FiImage,
  FiEye,
  FiTruck,
  FiShield,
  FiCalendar,
  FiPackage,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import api from '../../../shared/utils/api';
import TableSkeleton from '../../../shared/components/skeletons/TableSkeleton';
import PageWrapper from '../components/PageWrapper';
import ReturnInspectionModal from '../components/ReturnInspectionModal';
import ReturnRequestsView from '../components/ReturnRequestsView';
import ApprovedReturnsView from '../components/ApprovedReturnsView';
import ReturnInTransitView from '../components/ReturnInTransitView';
import ReturnedProductsView from '../components/ReturnedProductsView';
import InspectionView from '../components/InspectionView';
import RefundHistoryView from '../components/RefundHistoryView';
import ReplacementView from '../components/ReplacementView';
import DisputesView from '../components/DisputesView';
import ReturnChargesView from '../components/ReturnChargesView';
import Pagination, { usePagination } from '../../../shared/components/Pagination';

const RETURN_MODE_META = {
  requests: {
    title: 'Return Requests',
    subtitle: 'Manage B2B and B2C return requests separately — approve, reject, or inspect',
  },
  approved: {
    title: 'Approved Returns',
    subtitle: 'Admin and store-approved return requests with full product details',
  },
  'in-transit': {
    title: 'Return In Transit',
    subtitle: 'Live reverse-logistics tracking for approved returns in transit',
  },
  returned: {
    title: 'Returned Products',
    subtitle: 'All returned products with month-wise filtering and restock status',
  },
  inspection: {
    title: 'Product Inspection',
    subtitle: 'Accept returned products or send them for seller quality inspection',
  },
  charges: {
    title: 'Return Charges',
    subtitle: 'Per-return and per-product return delivery charges configured by Super Admin',
  },
  'refund-history': {
    title: 'Refund History',
    subtitle: 'Track processed, pending, and failed customer refunds across returns',
  },
  replacement: {
    title: 'Replacement Requests',
    subtitle: 'Damaged Product, Wrong Product, and missing-parts return claims',
  },
  disputes: {
    title: 'Return Disputes',
    subtitle: 'Rejected returns, failed inspections, and contested refund cases',
  },
  all: {
    title: 'Manage Returns',
    subtitle: 'Review and process all customer return requests',
  },
};

const REPLACEMENT_REASONS = [
  'Damaged Product',
  'Wrong Product',
  'Defective or Damaged',
  'Wrong Item Delivered',
  'Missing Parts or Accessories',
];

const getCustomerSegment = (ret) => {
  if (ret?.customerType === 'B2B' || ret?.customerType === 'B2C') return ret.customerType;
  const ut = String(ret?.user?.userType || '').toLowerCase().trim();
  return ut === 'enterpriser' || ut === 'enterprise' ? 'B2B' : 'B2C';
};

const getOrderItemQty = (ret) => {
  const items = ret?.order?.orderItems || [];
  const matched = items.find((it) => String(it._id) === String(ret.orderItem));
  return Number(matched?.quantity || 1);
};

const ReturnOrders = ({ mode = 'requests' }) => {
  const [returns, setReturns] = useState([]);
  const [returnSettings, setReturnSettings] = useState({
    chargeMode: 'free',
    b2cCharge: 0,
    b2bCharge: 0,
    freeForDamagedOrWrong: true,
  });
  const [loading, setLoading] = useState(true);
  const [deliveryPartners, setDeliveryPartners] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [segmentFilter, setSegmentFilter] = useState('All'); // All | B2B | B2C
  const [reasonFilter, setReasonFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState(''); // YYYY-MM for Returned Products
  const [processingId, setProcessingId] = useState(null);
  const [isInspectionModalOpen, setIsInspectionModalOpen] = useState(false);
  const [selectedReturn, setSelectedReturn] = useState(null);
  const [viewReturn, setViewReturn] = useState(null);

  const meta = RETURN_MODE_META[mode] || RETURN_MODE_META.all;

  const fetchReturns = async () => {
    try {
      setLoading(true);
      const [retRes, settingsRes, deliveryRes] = await Promise.allSettled([
        api.get('/returns/seller'),
        api.get('/settings'),
        api.get('/delivery/available'),
      ]);
      if (retRes.status === 'fulfilled' && retRes.value?.data?.success) {
        setReturns(Array.isArray(retRes.value.data.data) ? retRes.value.data.data : []);
      }
      if (settingsRes.status === 'fulfilled' && settingsRes.value?.data?.data?.returnSettings) {
        setReturnSettings(settingsRes.value.data.data.returnSettings);
      }
      if (deliveryRes.status === 'fulfilled' && deliveryRes.value?.data?.success) {
        setDeliveryPartners(Array.isArray(deliveryRes.value.data.data) ? deliveryRes.value.data.data : []);
      }
    } catch (err) {
      toast.error('Failed to fetch returns');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReturns();
  }, []);

  const handleUpdateStatus = async (id, status, extra = {}) => {
    setProcessingId(id);
    try {
      const res = await api.put(`/returns/${id}/status`, { status, ...extra });
      if (res.data.success) {
        toast.success(`Return marked as ${status}`);
        fetchReturns();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update status');
    } finally {
      setProcessingId(null);
    }
  };

  const handleUpdateReplacement = async (id, payload = {}) => {
    setProcessingId(id);
    try {
      const res = await api.put(`/returns/${id}/replacement`, payload);
      if (res.data.success) {
        toast.success(`Replacement updated (${payload.status || 'Saved'})`);
        fetchReturns();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update replacement');
    } finally {
      setProcessingId(null);
    }
  };

  const handleRaiseDispute = async (id, payload = {}) => {
    setProcessingId(id);
    try {
      const res = await api.post(`/returns/${id}/dispute`, payload);
      if (res.data.success) {
        toast.success('Dispute raised successfully');
        fetchReturns();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to raise dispute');
    } finally {
      setProcessingId(null);
    }
  };

  const handleUpdateDispute = async (id, payload = {}) => {
    setProcessingId(id);
    try {
      const res = await api.put(`/returns/${id}/dispute`, payload);
      if (res.data.success) {
        toast.success(`Dispute marked as ${payload.status || 'Updated'}`);
        fetchReturns();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update dispute');
    } finally {
      setProcessingId(null);
    }
  };

  const handleUpdateCharges = async (id, payload = {}) => {
    setProcessingId(id);
    try {
      const res = await api.put(`/returns/${id}/charges`, payload);
      if (res.data.success) {
        toast.success(`Charge marked as ${payload.status || 'Updated'}`);
        fetchReturns();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update charges');
    } finally {
      setProcessingId(null);
    }
  };

  const handleAssignPartner = async (id, payload = {}) => {
    setProcessingId(id);
    try {
      const res = await api.put(`/returns/${id}/assign-delivery`, payload);
      if (res.data.success) {
        toast.success('Delivery partner assigned to return');
        fetchReturns();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to assign partner');
    } finally {
      setProcessingId(null);
    }
  };

  const handleOpenReceiveModal = (ret) => {
    setSelectedReturn(ret);
    setIsInspectionModalOpen(true);
  };

  const handleConfirmReceived = async ({ comment, images }) => {
    if (!selectedReturn) return;
    setProcessingId(selectedReturn._id);
    try {
      const payload = {
        status: 'Completed',
        inspectionResult: 'Passed',
        comment: comment || 'Return accepted and inspected by seller',
        dropoffProofImages: images || [],
      };
      const res = await api.put(`/returns/${selectedReturn._id}/status`, payload);
      if (res.data.success) {
        toast.success('Return accepted! Product restocked and refund processed.');
        setIsInspectionModalOpen(false);
        setSelectedReturn(null);
        fetchReturns();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to complete return');
    } finally {
      setProcessingId(null);
    }
  };

  const filteredReturns = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return returns
      .filter((ret) => {
        if (mode === 'requests') return ret.status === 'Pending';
        if (mode === 'approved') return ret.status === 'Approved';
        if (mode === 'in-transit') {
          return (
            ret.status === 'Approved' &&
            ['Pending', 'Accepted', 'Picked', 'Out for Return Delivery'].includes(ret.deliveryStatus)
          );
        }
        if (mode === 'returned') {
          return ret.status === 'Received' || ret.status === 'Completed' || ret.deliveryStatus === 'Returned';
        }
        if (mode === 'inspection') {
          return (
            (ret.status === 'Approved' && ret.deliveryStatus === 'Returned') ||
            ret.status === 'Received' ||
            ret.status === 'Under Inspection' ||
            ret.status === 'Completed'
          );
        }
        if (mode === 'replacement') {
          return REPLACEMENT_REASONS.includes(ret.reason);
        }
        if (mode === 'disputes') {
          return (
            ret.status === 'Rejected' ||
            ret.refundStatus === 'Failed' ||
            ret.deliveryStatus === 'Rejected' ||
            ret.inspection?.status === 'Failed'
          );
        }
        return true; // charges, refund-history, all
      })
      .filter((ret) => {
        if (segmentFilter !== 'All' && getCustomerSegment(ret) !== segmentFilter) return false;
        if (reasonFilter !== 'all' && ret.reason !== reasonFilter) return false;
        if (monthFilter) {
          const dt = new Date(ret.updatedAt || ret.createdAt);
          const ym = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
          if (ym !== monthFilter) return false;
        }
        if (q) {
          const orderCode = String(ret.order?.orderNumber || ret.order?._id || ret.order || '').toLowerCase();
          const productName = String(ret.product?.name || '').toLowerCase();
          const customerName = String(ret.user?.fullName || '').toLowerCase();
          const reason = String(ret.reason || '').toLowerCase();
          return orderCode.includes(q) || productName.includes(q) || customerName.includes(q) || reason.includes(q);
        }
        return true;
      });
  }, [returns, mode, segmentFilter, reasonFilter, monthFilter, searchTerm]);

  const refundStats = useMemo(() => {
    const processed = returns.filter((r) => r.refundStatus === 'Processed');
    const pending = returns.filter((r) => !r.refundStatus || r.refundStatus === 'Pending');
    const failed = returns.filter((r) => r.refundStatus === 'Failed');
    return {
      totalRefunded: processed.reduce((s, r) => s + Number(r.refundAmount || 0), 0),
      pendingAmount: pending.reduce((s, r) => s + Number(r.refundAmount || 0), 0),
      failedCount: failed.length,
      processedCount: processed.length,
    };
  }, [returns]);

  const chargeStats = useMemo(() => {
    const totalCharges = filteredReturns.reduce((s, r) => s + Number(r.returnDeliveryCharge || 0), 0);
    const paidCount = filteredReturns.filter((r) => (r.returnDeliveryCharge || 0) > 0 || r.chargeMode === 'paid').length;
    const freeCount = filteredReturns.length - paidCount;
    return { totalCharges, paidCount, freeCount };
  }, [filteredReturns]);

  const segmentCounts = useMemo(() => {
    const b2b = returns.filter((r) => getCustomerSegment(r) === 'B2B').length;
    const b2c = returns.length - b2b;
    return { all: returns.length, b2b, b2c };
  }, [returns]);

  const { pageItems: pagedReturns, paginationProps: pagerReturns } = usePagination(
    filteredReturns,
    10,
    `${mode}-${segmentFilter}-${reasonFilter}-${monthFilter}-${searchTerm}`
  );

  const getTrackingStepIndex = (ret) => {
    if (ret.deliveryStatus === 'Returned' || ret.status === 'Completed' || ret.status === 'Received') return 4;
    if (ret.deliveryStatus === 'Out for Return Delivery') return 3;
    if (ret.deliveryStatus === 'Picked') return 2;
    if (ret.deliveryStatus === 'Accepted' || ret.deliveryBoy) return 1;
    return 0;
  };

  return (
    <PageWrapper>
      {mode === 'requests' ? (
        <ReturnRequestsView
          returns={returns}
          loading={loading}
          processingId={processingId}
          onUpdateStatus={handleUpdateStatus}
          onView={setViewReturn}
        />
      ) : mode === 'approved' ? (
        <ApprovedReturnsView
          returns={returns}
          deliveryPartners={deliveryPartners}
          loading={loading}
          processingId={processingId}
          onView={setViewReturn}
          onUpdateStatus={handleUpdateStatus}
          onOpenReceiveModal={handleOpenReceiveModal}
          onAssignPartner={handleAssignPartner}
        />
      ) : mode === 'in-transit' ? (
        <ReturnInTransitView
          returns={returns}
          deliveryPartners={deliveryPartners}
          loading={loading}
          processingId={processingId}
          onView={setViewReturn}
          onOpenReceiveModal={handleOpenReceiveModal}
          onAssignPartner={handleAssignPartner}
        />
      ) : mode === 'returned' ? (
        <ReturnedProductsView
          returns={returns}
          loading={loading}
          processingId={processingId}
          onView={setViewReturn}
          onUpdateStatus={handleUpdateStatus}
          onOpenReceiveModal={handleOpenReceiveModal}
        />
      ) : mode === 'inspection' ? (
        <InspectionView
          returns={returns}
          loading={loading}
          processingId={processingId}
          onView={setViewReturn}
          onUpdateStatus={handleUpdateStatus}
        />
      ) : mode === 'refund-history' ? (
        <RefundHistoryView
          returns={returns}
          loading={loading}
          onView={setViewReturn}
        />
      ) : mode === 'replacement' ? (
        <ReplacementView
          returns={returns}
          loading={loading}
          processingId={processingId}
          onView={setViewReturn}
          onUpdateReplacement={handleUpdateReplacement}
        />
      ) : mode === 'disputes' ? (
        <DisputesView
          returns={returns}
          loading={loading}
          processingId={processingId}
          onView={setViewReturn}
          onRaiseDispute={handleRaiseDispute}
          onUpdateDispute={handleUpdateDispute}
        />
      ) : mode === 'charges' ? (
        <ReturnChargesView
          returns={returns}
          returnSettings={returnSettings}
          loading={loading}
          processingId={processingId}
          onView={setViewReturn}
          onUpdateCharges={handleUpdateCharges}
        />
      ) : (
      <div className="w-full font-sans space-y-6 pb-10">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-seller-primary">
              Returns &amp; Refunds • {meta.title}
            </p>
            <h1 className="text-xl md:text-2xl font-bold text-gray-900 mt-1">{meta.title}</h1>
            <p className="text-gray-500 text-sm mt-0.5">{meta.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              placeholder="Search order, product, customer..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 outline-none focus:border-seller-primary w-56"
            />
            <button
              type="button"
              onClick={fetchReturns}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <FiRefreshCcw size={13} /> Refresh
            </button>
          </div>
        </div>

        {/* Super Admin Return Charge Policy Banner */}
        {(mode === 'requests' || mode === 'charges') && (
          <div className="bg-teal-50/70 border border-teal-100 rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <FiShield size={18} className="text-[#189D91] shrink-0" />
              <p className="text-xs text-slate-700">
                <strong className="text-slate-900">Super Admin Return Charge Policy:</strong>{' '}
                {returnSettings.chargeMode === 'paid'
                  ? `Paid Returns active — B2C: ₹${returnSettings.b2cCharge || 0} / return, B2B: ₹${returnSettings.b2bCharge || 0} / return${returnSettings.freeForDamagedOrWrong ? ' (Free for Damaged/Wrong Product)' : ''}.`
                  : 'Free Returns active across B2B & B2C orders.'}
              </p>
            </div>
          </div>
        )}

        {/* B2B / B2C Workflow Split + Reason + Month Filter Bar */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
            {[
              { id: 'All', label: `All (${segmentCounts.all})` },
              { id: 'B2B', label: `B2B Returns (${segmentCounts.b2b})` },
              { id: 'B2C', label: `B2C Returns (${segmentCounts.b2c})` },
            ].map((seg) => (
              <button
                key={seg.id}
                type="button"
                onClick={() => setSegmentFilter(seg.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  segmentFilter === seg.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {seg.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={reasonFilter}
              onChange={(e) => setReasonFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-none focus:border-seller-primary"
            >
              <option value="all">All Reasons</option>
              <option value="Damaged Product">Damaged Product</option>
              <option value="Wrong Product">Wrong Product</option>
              <option value="Defective or Damaged">Defective or Damaged</option>
              <option value="Wrong Item Delivered">Wrong Item Delivered</option>
              <option value="Missing Parts or Accessories">Missing Parts or Accessories</option>
              <option value="Item does not match description">Item does not match description</option>
              <option value="Changed Mind">Changed Mind</option>
              <option value="Other">Other</option>
            </select>

            {(mode === 'returned' || mode === 'charges' || mode === 'all') && (
              <div className="flex items-center gap-1.5">
                <FiCalendar size={14} className="text-slate-400" />
                <input
                  type="month"
                  value={monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                  title="Filter by Month"
                  className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-none focus:border-seller-primary"
                />
                {monthFilter && (
                  <button
                    type="button"
                    onClick={() => setMonthFilter('')}
                    className="text-xs font-semibold text-rose-600 hover:underline px-1"
                  >
                    Clear
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Summary Cards for Refund History / Return Charges */}
        {mode === 'refund-history' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Refunds Processed</p>
              <p className="text-xl font-bold text-emerald-600 mt-1">
                ₹{refundStats.totalRefunded.toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">{refundStats.processedCount} completed refunds</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Pending Refunds</p>
              <p className="text-xl font-bold text-amber-600 mt-1">
                ₹{refundStats.pendingAmount.toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">Awaiting inspection / completion</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Failed / Disputed Refunds</p>
              <p className="text-xl font-bold text-rose-600 mt-1">{refundStats.failedCount}</p>
              <p className="text-xs text-slate-500 mt-0.5">Requires attention</p>
            </div>
          </div>
        )}

        {mode === 'charges' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Return Charges</p>
              <p className="text-xl font-bold text-slate-900 mt-1">
                ₹{chargeStats.totalCharges.toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">Across {filteredReturns.length} return(s)</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Paid Returns</p>
              <p className="text-xl font-bold text-amber-600 mt-1">{chargeStats.paidCount}</p>
              <p className="text-xs text-slate-500 mt-0.5">Per-return delivery fee applied</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Free Returns</p>
              <p className="text-xl font-bold text-emerald-600 mt-1">{chargeStats.freeCount}</p>
              <p className="text-xs text-slate-500 mt-0.5">₹0 return delivery charge</p>
            </div>
          </div>
        )}

        {/* Mode-specific Content */}
        {loading ? (
          <div className="bg-white rounded-2xl p-4 border border-gray-100"><TableSkeleton /></div>
        ) : filteredReturns.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center text-gray-500 font-medium border border-gray-100">
            No records found for {meta.title}.
          </div>
        ) : mode === 'in-transit' ? (
          /* Req 7: Return in Transit — Live Delivery Tracking Layout */
          <div className="space-y-4">
            {pagedReturns.map((ret) => {
              const stepIdx = getTrackingStepIndex(ret);
              const steps = ['Approved', 'Partner Assigned', 'Picked Up', 'Out for Return', 'Returned'];
              const orderCode = ret.order?.orderNumber || `#${String(ret.order?._id || ret.order || '').slice(-8).toUpperCase()}`;
              const seg = getCustomerSegment(ret);
              return (
                <div key={ret._id} className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={ret.product?.images?.[0] || 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=200'}
                        alt={ret.product?.name}
                        className="w-12 h-12 rounded-xl object-cover border border-slate-200"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">{ret.product?.name || 'Product'}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${seg === 'B2B' ? 'bg-purple-50 text-purple-700' : 'bg-blue-50 text-blue-700'}`}>
                            {seg}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">Order {orderCode} • Customer: {ret.user?.fullName || 'Customer'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                        <FiTruck size={13} /> {ret.deliveryStatus || 'Pending Pickup'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setViewReturn(ret)}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Details
                      </button>
                    </div>
                  </div>

                  {/* Stepper */}
                  <div className="grid grid-cols-5 gap-2">
                    {steps.map((label, idx) => {
                      const done = idx <= stepIdx;
                      return (
                        <div key={label} className="flex flex-col items-center text-center gap-1.5">
                          <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${done ? 'bg-[#189D91] text-white' : 'bg-slate-100 text-slate-400'}`}>
                            {done ? <FiCheck size={13} /> : idx + 1}
                          </div>
                          <span className={`text-[11px] font-semibold ${done ? 'text-slate-900' : 'text-slate-400'}`}>{label}</span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Partner & Address Strip */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 rounded-2xl p-4 text-xs">
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">Assigned Return Partner</p>
                      <p className="font-bold text-slate-900 mt-0.5">
                        {ret.deliveryBoy?.fullName || 'Awaiting Partner Acceptance'}
                      </p>
                      {ret.deliveryBoy?.phone && (
                        <p className="text-slate-600">{ret.deliveryBoy.phone} • {ret.deliveryBoy.vehicleType || 'Vehicle'} {ret.deliveryBoy.vehicleNumber || ''}</p>
                      )}
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">Pickup Location</p>
                      <p className="text-slate-700 mt-0.5">
                        {ret.order?.shippingAddress?.fullAddress || 'Customer Address'}, {ret.order?.shippingAddress?.city || ''}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <Pagination {...pagerReturns} />
            </div>
          </div>
        ) : mode === 'charges' ? (
          /* Req 9: Separate Per-Return & Per-Product Return Charges Table */
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="bg-gray-50 border-b border-gray-100 text-xs uppercase tracking-wider font-bold text-gray-500">
                  <tr>
                    <th className="px-6 py-4">Product</th>
                    <th className="px-6 py-4">Customer Type</th>
                    <th className="px-6 py-4">Reason</th>
                    <th className="px-6 py-4">Charge Type</th>
                    <th className="px-6 py-4 text-right">Per-Product Charge</th>
                    <th className="px-6 py-4 text-right">Total Return Charge</th>
                    <th className="px-6 py-4 text-right">Refund Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {pagedReturns.map((ret) => {
                    const seg = getCustomerSegment(ret);
                    const qty = getOrderItemQty(ret);
                    const totalCharge = Number(ret.returnDeliveryCharge || 0);
                    const perProductCharge = qty > 0 ? Number((totalCharge / qty).toFixed(2)) : totalCharge;
                    const isPaidCharge = totalCharge > 0 || ret.chargeMode === 'paid';
                    return (
                      <tr key={ret._id} className="hover:bg-gray-50/50">
                        <td className="px-6 py-4">
                          <p className="font-bold text-gray-900">{ret.product?.name || 'Product'}</p>
                          <p className="text-xs text-gray-400">Qty: {qty}</p>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${seg === 'B2B' ? 'bg-purple-50 text-purple-700' : 'bg-blue-50 text-blue-700'}`}>
                            {seg}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-xs font-semibold text-gray-700">{ret.reason}</td>
                        <td className="px-6 py-4">
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${isPaidCharge ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>
                            {isPaidCharge ? 'Paid Return' : 'Free Return'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right font-semibold text-gray-800">
                          ₹{perProductCharge.toLocaleString('en-IN')}
                        </td>
                        <td className="px-6 py-4 text-right font-bold text-gray-900">
                          ₹{totalCharge.toLocaleString('en-IN')}
                        </td>
                        <td className="px-6 py-4 text-right font-bold text-emerald-700">
                          ₹{Number(ret.refundAmount || 0).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination {...pagerReturns} />
          </div>
        ) : (
          /* Standard Table for Requests, Approved Returns, Returned Products, Inspection, Refund History, Replacement, Disputes */
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="bg-gray-50 border-b border-gray-100 text-xs uppercase tracking-wider font-bold text-gray-500">
                  <tr>
                    <th className="px-6 py-4">Product</th>
                    <th className="px-6 py-4">Customer &amp; Type</th>
                    <th className="px-6 py-4">Reason</th>
                    <th className="px-6 py-4">Refund &amp; Charge</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {pagedReturns.map((ret) => {
                    const orderId = ret.order?._id ? String(ret.order._id) : (typeof ret.order === 'string' ? ret.order : '');
                    const seg = getCustomerSegment(ret);
                    const qty = getOrderItemQty(ret);
                    const canAcceptOrInspect =
                      (ret.status === 'Approved' && ret.deliveryStatus === 'Returned') ||
                      ret.status === 'Received';
                    return (
                      <tr key={ret._id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <img
                              src={ret.product?.images?.[0] || 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=200'}
                              alt=""
                              className="w-12 h-12 rounded-xl object-cover bg-gray-100 border border-gray-100 shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="font-bold text-gray-900 max-w-[220px] truncate">{ret.product?.name || 'Product'}</p>
                              <p className="text-[11px] text-gray-400 font-medium">
                                Order: #{orderId ? orderId.slice(-8).toUpperCase() : 'N/A'} • Qty: {qty}
                                {ret.product?.sku ? ` • SKU: ${ret.product.sku}` : ''}
                              </p>
                              {ret.approvedByRole === 'admin' && (
                                <span className="inline-block mt-0.5 text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full">
                                  Admin Approved
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <p className="font-bold text-gray-900">{ret.user?.fullName || 'Customer'}</p>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${seg === 'B2B' ? 'bg-purple-50 text-purple-700' : 'bg-blue-50 text-blue-700'}`}>
                              {seg}
                            </span>
                          </div>
                          <p className="text-xs text-gray-500">{ret.user?.email || ret.user?.phone || 'No contact'}</p>
                        </td>
                        <td className="px-6 py-4">
                          <p className="font-bold text-gray-800">{ret.reason}</p>
                          {ret.description && (
                            <p className="text-xs text-gray-500 max-w-[200px] truncate mt-0.5">{ret.description}</p>
                          )}
                          <div className="flex gap-1 mt-1">
                            {ret.images?.length > 0 && (
                              <span className="flex items-center gap-1 text-[10px] text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full font-bold">
                                <FiImage /> {ret.images.length} photos
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <p className="font-bold text-gray-900">₹{Number(ret.refundAmount || 0).toLocaleString('en-IN')}</p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              ret.refundStatus === 'Processed'
                                ? 'bg-emerald-50 text-emerald-700'
                                : ret.refundStatus === 'Failed'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}>
                              {ret.refundStatus || 'Pending'}
                            </span>
                            <span className="text-[10px] font-semibold text-slate-500">
                              {(ret.returnDeliveryCharge || 0) > 0 ? `Charge: ₹${ret.returnDeliveryCharge}` : 'Free Return'}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                            ret.status === 'Pending' ? 'bg-orange-50 text-orange-600 border border-orange-200' :
                            ret.status === 'Approved' ? 'bg-blue-50 text-blue-600 border border-blue-200' :
                            ret.status === 'Received' ? 'bg-teal-50 text-teal-700 border border-teal-200' :
                            ret.status === 'Under Inspection' ? 'bg-purple-50 text-purple-700 border border-purple-200' :
                            ret.status === 'Completed' ? 'bg-green-50 text-green-600 border border-green-200' :
                            'bg-red-50 text-red-600 border border-red-200'
                          }`}>
                            {ret.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setViewReturn(ret)}
                              className="px-3 py-1.5 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-lg font-bold text-xs transition-colors inline-flex items-center gap-1 cursor-pointer"
                            >
                              <FiEye size={14} /> View
                            </button>
                            {ret.status === 'Pending' && (
                              <>
                                <button
                                  onClick={() => handleUpdateStatus(ret._id, 'Approved')}
                                  disabled={processingId === ret._id}
                                  className="px-3 py-1.5 bg-green-50 text-green-700 hover:bg-green-100 rounded-lg font-bold text-xs transition-colors flex items-center gap-1"
                                >
                                  <FiCheck size={14} /> Accept
                                </button>
                                <button
                                  onClick={() => handleUpdateStatus(ret._id, 'Rejected')}
                                  disabled={processingId === ret._id}
                                  className="px-3 py-1.5 bg-red-50 text-red-700 hover:bg-red-100 rounded-lg font-bold text-xs transition-colors flex items-center gap-1"
                                >
                                  <FiX size={14} /> Reject
                                </button>
                              </>
                            )}
                            {canAcceptOrInspect && (
                              <>
                                <button
                                  onClick={() => handleOpenReceiveModal(ret)}
                                  disabled={processingId === ret._id}
                                  className="px-3 py-1.5 bg-[#189D91] hover:bg-[#14847a] text-white text-xs font-bold rounded-lg transition-all flex items-center gap-1"
                                >
                                  <FiCheck size={13} /> Accept Product
                                </button>
                                <button
                                  onClick={() => handleUpdateStatus(ret._id, 'Under Inspection', { comment: 'Sent for seller product inspection' })}
                                  disabled={processingId === ret._id}
                                  className="px-3 py-1.5 bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200 text-xs font-bold rounded-lg transition-all flex items-center gap-1"
                                >
                                  <FiPackage size={13} /> Send for Inspection
                                </button>
                              </>
                            )}
                            {ret.status === 'Under Inspection' && ret.deliveryStatus === 'Returned' && (
                              <>
                                <button
                                  onClick={() => handleOpenReceiveModal(ret)}
                                  disabled={processingId === ret._id}
                                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition-all flex items-center gap-1"
                                >
                                  <FiCheck size={13} /> Pass &amp; Restock
                                </button>
                                <button
                                  onClick={() => handleUpdateStatus(ret._id, 'Rejected', { inspectionResult: 'Failed', comment: 'Failed seller product inspection' })}
                                  disabled={processingId === ret._id}
                                  className="px-3 py-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 text-xs font-bold rounded-lg transition-all flex items-center gap-1"
                                >
                                  <FiX size={13} /> Fail Inspection
                                </button>
                              </>
                            )}
                            {ret.status === 'Under Inspection' && ret.deliveryStatus !== 'Returned' && (
                              <>
                                <button
                                  onClick={() => handleUpdateStatus(ret._id, 'Approved', { comment: 'Approved by inspection team' })}
                                  disabled={processingId === ret._id}
                                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition-all flex items-center gap-1"
                                >
                                  <FiCheck size={13} /> Approve Return
                                </button>
                                <button
                                  onClick={() => handleUpdateStatus(ret._id, 'Rejected', { inspectionResult: 'Failed', comment: 'Rejected by inspection team' })}
                                  disabled={processingId === ret._id}
                                  className="px-3 py-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 text-xs font-bold rounded-lg transition-all flex items-center gap-1"
                                >
                                  <FiX size={13} /> Reject
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination {...pagerReturns} />
          </div>
        )}
      </div>
      )}

      <ReturnInspectionModal
        isOpen={isInspectionModalOpen}
        onClose={() => {
          setIsInspectionModalOpen(false);
          setSelectedReturn(null);
        }}
        returnItem={selectedReturn}
        onConfirm={handleConfirmReceived}
        isSubmitting={processingId === selectedReturn?._id}
      />

      {viewReturn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-100 font-sans">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-slate-900 truncate">
                    Return Request Details ({getCustomerSegment(viewReturn)})
                  </h3>
                  <p className="text-xs text-slate-500">
                    {viewReturn.returnNumber || `RET-${String(viewReturn._id).slice(-4).toUpperCase()}`} •{' '}
                    {viewReturn.order?.orderNumber ||
                      (() => {
                        const raw = viewReturn.order?._id
                          ? String(viewReturn.order._id)
                          : String(viewReturn.order || '');
                        return raw ? `#${raw.slice(-8).toUpperCase()}` : 'N/A';
                      })()}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider border shrink-0 ${
                    viewReturn.status === 'Approved'
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                      : viewReturn.status === 'Under Inspection'
                      ? 'bg-amber-100 text-amber-800 border-amber-200'
                      : viewReturn.status === 'Rejected'
                      ? 'bg-rose-100 text-rose-800 border-rose-200'
                      : viewReturn.status === 'Completed'
                      ? 'bg-teal-100 text-teal-800 border-teal-200'
                      : viewReturn.status === 'Received'
                      ? 'bg-indigo-100 text-indigo-800 border-indigo-200'
                      : 'bg-yellow-100 text-yellow-800 border-yellow-200'
                  }`}
                >
                  {viewReturn.status}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setViewReturn(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
              >
                <FiX size={18} />
              </button>
            </div>

            <div className="p-6 space-y-5 overflow-y-auto custom-scrollbar flex-1 text-sm">
              <div className="flex items-center gap-4 p-4 rounded-2xl bg-blue-50/60 border border-blue-200/80">
                <img
                  src={viewReturn.product?.images?.[0] || 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=200'}
                  alt={viewReturn.product?.name || 'Product'}
                  className="w-16 h-16 rounded-xl object-cover border border-slate-200 bg-white shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-blue-500">Product &amp; Order</p>
                  <p className="font-bold text-slate-900 truncate">{viewReturn.product?.name || 'Product'}</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Refund: <span className="font-bold text-slate-800">₹{(viewReturn.refundAmount || 0).toLocaleString('en-IN')}</span>
                    {' • '}Return Charge: <span className="font-bold text-slate-800">{(viewReturn.returnDeliveryCharge || 0) > 0 ? `₹${viewReturn.returnDeliveryCharge}` : 'Free'}</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    Requested On: {new Date(viewReturn.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl border border-slate-200/70 space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Customer ({getCustomerSegment(viewReturn)})</p>
                  <p className="font-bold text-slate-900">{viewReturn.user?.fullName || 'Customer'}</p>
                  <p className="text-xs text-slate-600">{viewReturn.user?.email || 'No email'}</p>
                  <p className="text-xs text-slate-600">{viewReturn.user?.phone || viewReturn.order?.shippingAddress?.mobileNumber || 'No phone'}</p>
                </div>

                <div className="p-4 rounded-2xl border border-slate-200/70 space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Logistics &amp; Inspection</p>
                  <p className="text-xs text-slate-700"><span className="font-bold">Refund Status:</span> {viewReturn.refundStatus || 'Pending'}</p>
                  <p className="text-xs text-slate-700"><span className="font-bold">Delivery Status:</span> {viewReturn.deliveryStatus || 'None'}</p>
                  <p className="text-xs text-slate-700"><span className="font-bold">Inspection:</span> {viewReturn.inspection?.status || 'None'}</p>
                  <p className="text-xs text-slate-700"><span className="font-bold">Inspection Person:</span> {viewReturn.inspection?.assignedTo || 'Not Assigned'}</p>
                  {(viewReturn.inspection?.mode || viewReturn.inspection?.scheduledDate) && (
                    <p className="text-xs text-slate-700">
                      <span className="font-bold">Schedule:</span> {viewReturn.inspection?.mode || 'Inspection'}
                      {viewReturn.inspection?.scheduledDate ? ` • ${viewReturn.inspection.scheduledDate}` : ''}
                      {viewReturn.inspection?.scheduledTime ? ` ${viewReturn.inspection.scheduledTime}` : ''}
                    </p>
                  )}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200/70 space-y-2.5">
                <p className="text-xs font-bold text-rose-700">Reason: {viewReturn.reason}</p>
                <p className="text-xs text-slate-700 bg-white p-3 rounded-xl border border-amber-100 leading-relaxed">
                  {viewReturn.description || 'No additional description provided.'}
                </p>
                {viewReturn.images?.length > 0 && (
                  <div className="flex flex-wrap gap-2.5">
                    {viewReturn.images.map((imgUrl, idx) => (
                      <a key={idx} href={imgUrl} target="_blank" rel="noopener noreferrer" className="w-20 h-20 rounded-xl overflow-hidden border border-amber-200 bg-white block">
                        <img src={imgUrl} alt={`Return ${idx + 1}`} className="w-full h-full object-cover" />
                      </a>
                    ))}
                  </div>
                )}
              </div>

              {viewReturn.dropoffProofImages?.length > 0 && (
                <div className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-200/70 space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Seller Inspection / Dropoff Proof</p>
                  <div className="flex flex-wrap gap-2.5">
                    {viewReturn.dropoffProofImages.map((imgUrl, idx) => (
                      <a key={idx} href={imgUrl} target="_blank" rel="noopener noreferrer" className="w-20 h-20 rounded-xl overflow-hidden border border-emerald-200 bg-white block">
                        <img src={imgUrl} alt={`Dropoff proof ${idx + 1}`} className="w-full h-full object-cover" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </PageWrapper>
  );
};

export default ReturnOrders;
