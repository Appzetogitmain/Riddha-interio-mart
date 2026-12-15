import React, { useState, useEffect, useMemo } from 'react';
import PageWrapper from '../components/PageWrapper';
import DeliveryMethodModal from '../components/DeliveryMethodModal';
import {
  Truck,
  PackageCheck,
  Clock,
  AlertTriangle,
  Camera,
  Video,
  Search,
  RefreshCw,
  MapPin,
  Phone,
  User,
  Eye,
  X,
  CheckCircle2,
  ExternalLink,
  Filter,
  RotateCcw,
  UserPlus,
} from 'lucide-react';
import api from '../../../shared/utils/api';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import Pagination, { usePagination } from '../../../shared/components/Pagination';

const MODE_META = {
  'pending-dispatch': {
    title: 'Pending Dispatch',
    subtitle: 'Orders awaiting packaging, courier assignment, or handover to delivery partner',
  },
  'shipping-details': {
    title: 'Shipping Details',
    subtitle: 'Courier method, partner assignment, delivery address & invoice status per order',
  },
  'delivery-history': {
    title: 'Delivery History',
    subtitle: 'Completed deliveries with partner details and fulfillment timestamps',
  },
  'failed-delivery': {
    title: 'Failed Delivery',
    subtitle: 'Orders rejected by delivery partners, returned, or cancelled during delivery',
  },
  'proof-of-delivery': {
    title: 'Proof of Delivery',
    subtitle: 'Order-wise pickup proofs, delivery photos, videos, and packaging images',
  },
};

const getOrderCode = (order) =>
  order?.orderNumber || `#${String(order?._id || '').slice(-8).toUpperCase()}`;

const getOrderProofCount = (order) =>
  (order?.deliveryProofImages?.length || 0) +
  (order?.pickupProofImages?.length || 0) +
  (order?.pickupProofVideo ? 1 : 0) +
  (order?.orderImages?.length || 0);

const DeliveryShippingPage = ({ mode = 'pending-dispatch' }) => {
  const [orders, setOrders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [deliveryModeFilter, setDeliveryModeFilter] = useState('all');
  const [deliveryStatusFilter, setDeliveryStatusFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [onlyWithProofs, setOnlyWithProofs] = useState(true);
  const [previewMedia, setPreviewMedia] = useState(null); // { type: 'image'|'video', url, label }
  const [assignOrder, setAssignOrder] = useState(null);
  const [showAddStaffModal, setShowAddStaffModal] = useState(false);
  const [savingStaff, setSavingStaff] = useState(false);
  const [newStaff, setNewStaff] = useState({ name: '', phone: '', vehicleNumber: '', drivingLicense: '' });
  const navigate = useNavigate();

  const handleAddSelfManagedStaff = async (e) => {
    e.preventDefault();
    const cleanName = newStaff.name.trim();
    const cleanPhone = newStaff.phone.replace(/\D/g, '');
    if (cleanName.length < 2) {
      toast.error('Please enter delivery person name');
      return;
    }
    if (cleanPhone.length !== 10) {
      toast.error('Please enter a valid 10-digit phone number');
      return;
    }
    try {
      setSavingStaff(true);
      const { data } = await api.post('/seller/staff', {
        name: cleanName,
        phone: cleanPhone,
        vehicleNumber: newStaff.vehicleNumber.trim(),
        drivingLicense: newStaff.drivingLicense.trim(),
      });
      if (data?.success) {
        toast.success('Self-managed delivery person added!');
        setNewStaff({ name: '', phone: '', vehicleNumber: '', drivingLicense: '' });
        setShowAddStaffModal(false);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to add delivery person');
    } finally {
      setSavingStaff(false);
    }
  };

  const meta = MODE_META[mode] || MODE_META['pending-dispatch'];

  const resetFilters = () => {
    setSearchTerm('');
    setCategoryFilter('all');
    setStatusFilter('all');
    setDeliveryModeFilter('all');
    setDeliveryStatusFilter('all');
    setPaymentFilter('all');
    setStartDate('');
    setEndDate('');
  };

  const hasActiveFilters =
    searchTerm.trim() !== '' ||
    categoryFilter !== 'all' ||
    statusFilter !== 'all' ||
    deliveryModeFilter !== 'all' ||
    deliveryStatusFilter !== 'all' ||
    paymentFilter !== 'all' ||
    startDate !== '' ||
    endDate !== '';

  const fetchOrders = async (showToast = false) => {
    try {
      setLoading(true);
      const { data } = await api.get('/orders');
      if (data?.success) {
        setOrders(Array.isArray(data.data) ? data.data : []);
        if (showToast) toast.success('Delivery data refreshed');
      }
    } catch (err) {
      console.error('Failed to fetch delivery orders:', err);
      toast.error('Failed to load delivery records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
    api.get('/categories')
      .then(({ data }) => {
        if (Array.isArray(data?.data)) setCategories(data.data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    resetFilters();
  }, [mode]);

  const getOrderCategories = (order) => {
    const cats = (order?.orderItems || [])
      .map((item) => item?.category || item?.product?.category)
      .filter(Boolean);
    return [...new Set(cats)];
  };

  const categoryOptions = useMemo(() => {
    const fromCategories = categories.map((c) => c?.name).filter(Boolean);
    const fromOrders = orders.flatMap((o) => getOrderCategories(o));
    return [...new Set([...fromCategories, ...fromOrders])].sort();
  }, [categories, orders]);

  const filteredOrders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();

    return orders
      .filter((order) => {
        if (mode === 'pending-dispatch') {
          return ['Pending', 'Processing', 'Packed'].includes(order.status);
        }
        if (mode === 'delivery-history') {
          return order.status === 'Delivered' || order.deliveryStatus === 'Delivered';
        }
        if (mode === 'failed-delivery') {
          return (
            order.deliveryStatus === 'Rejected' ||
            (Array.isArray(order.rejectedBy) && order.rejectedBy.length > 0) ||
            order.status === 'Returned' ||
            (order.status === 'Cancelled' && order.deliveryStatus && order.deliveryStatus !== 'None')
          );
        }
        if (mode === 'proof-of-delivery') {
          return onlyWithProofs ? getOrderProofCount(order) > 0 : true;
        }
        return true; // shipping-details shows all orders
      })
      .filter((order) => {
        if (statusFilter !== 'all' && order.status !== statusFilter) return false;
        if (deliveryModeFilter !== 'all' && (order.deliveryType || 'in-app') !== deliveryModeFilter) return false;
        if (deliveryStatusFilter !== 'all' && (order.deliveryStatus || 'None') !== deliveryStatusFilter) return false;
        if (paymentFilter !== 'all' && String(order.paymentMethod || '').toLowerCase() !== paymentFilter.toLowerCase()) return false;
        if (categoryFilter !== 'all') {
          const orderCats = getOrderCategories(order).map((c) => c.toLowerCase());
          if (!orderCats.includes(categoryFilter.toLowerCase())) return false;
        }
        if (startDate) {
          const d = new Date(order.createdAt);
          const s = new Date(startDate);
          s.setHours(0, 0, 0, 0);
          if (d < s) return false;
        }
        if (endDate) {
          const d = new Date(order.createdAt);
          const e = new Date(endDate);
          e.setHours(23, 59, 59, 999);
          if (d > e) return false;
        }
        return true;
      })
      .filter((order) => {
        if (!q) return true;
        const code = getOrderCode(order).toLowerCase();
        const customer = String(order.shippingAddress?.fullName || '').toLowerCase();
        const city = String(order.shippingAddress?.city || '').toLowerCase();
        const itemNames = (order.orderItems || []).map((i) => i.name || '').join(' ').toLowerCase();
        const partner = String(
          order.deliveryBoy?.name || order.deliveryPartnerDetails?.name || order.assignedStaff?.name || ''
        ).toLowerCase();
        return code.includes(q) || customer.includes(q) || city.includes(q) || partner.includes(q) || itemNames.includes(q);
      });
  }, [
    orders,
    mode,
    searchTerm,
    onlyWithProofs,
    categoryFilter,
    statusFilter,
    deliveryModeFilter,
    deliveryStatusFilter,
    paymentFilter,
    startDate,
    endDate,
  ]);

  const { pageItems: pagedOrders, paginationProps } = usePagination(
    filteredOrders,
    10,
    `${mode}-${searchTerm}-${categoryFilter}-${statusFilter}-${deliveryModeFilter}-${deliveryStatusFilter}-${paymentFilter}-${startDate}-${endDate}-${onlyWithProofs}`
  );

  const formatDate = (val) => {
    if (!val) return '—';
    return new Date(val).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getPartnerLabel = (order) =>
    order.deliveryBoy?.name ||
    order.deliveryPartnerDetails?.name ||
    order.assignedStaff?.name ||
    (order.deliveryType === 'shiprocket' ? 'Shiprocket Courier' : 'Not Assigned');

  return (
    <PageWrapper>
      <div className="w-full space-y-6 pb-10">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-seller-primary">
              Delivery &amp; Shipping • {meta.title}
            </p>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">{meta.title}</h1>
            <p className="text-sm text-slate-500 mt-0.5">{meta.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {mode === 'proof-of-delivery' && (
              <button
                type="button"
                onClick={() => setOnlyWithProofs((v) => !v)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                  onlyWithProofs
                    ? 'bg-seller-primary text-white border-seller-primary'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {onlyWithProofs ? 'Showing Orders With Proofs' : 'Showing All Orders'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowAddStaffModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-seller-primary text-white text-xs font-semibold hover:bg-seller-dark transition-colors shadow-sm"
            >
              <UserPlus size={14} />
              Add Self-Managed Delivery Person
            </button>
            <button
              type="button"
              onClick={() => navigate('/seller/delivery-staff')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Manage Staff
            </button>
            <button
              type="button"
              onClick={() => fetchOrders(true)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                type="text"
                placeholder="Search by Order ID, product, customer, city, or partner..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 rounded-xl text-sm border border-transparent focus:border-seller-primary/30 focus:bg-white outline-none transition-all"
              />
            </div>
            <div className="flex items-center gap-3 self-end sm:self-auto">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-semibold text-slate-700 hover:bg-slate-200 transition-colors"
                >
                  <RotateCcw size={12} /> Clear Filters
                </button>
              )}
              <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">
                {filteredOrders.length} {filteredOrders.length === 1 ? 'order' : 'orders'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 pt-2 border-t border-slate-100">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-none focus:border-seller-primary"
            >
              <option value="all">All Categories</option>
              {categoryOptions.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-none focus:border-seller-primary"
            >
              <option value="all">All Order Status</option>
              {['Pending', 'Processing', 'Packed', 'Shipped', 'Delivered', 'Cancelled', 'Returned'].map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>

            <select
              value={deliveryModeFilter}
              onChange={(e) => setDeliveryModeFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-none focus:border-seller-primary"
            >
              <option value="all">All Delivery Modes</option>
              <option value="in-app">In-App Partner</option>
              <option value="seller-managed">Seller Managed</option>
              <option value="shiprocket">Shiprocket Courier</option>
            </select>

            <select
              value={deliveryStatusFilter}
              onChange={(e) => setDeliveryStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-none focus:border-seller-primary"
            >
              <option value="all">All Delivery Status</option>
              {['None', 'Pending', 'Accepted', 'Picked', 'Out for Delivery', 'Delivered', 'Rejected'].map((ds) => (
                <option key={ds} value={ds}>{ds}</option>
              ))}
            </select>

            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-none focus:border-seller-primary"
            >
              <option value="all">All Payments</option>
              <option value="Online">Online</option>
              <option value="COD">COD</option>
              <option value="Wallet">Wallet</option>
            </select>

            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] font-semibold text-slate-400 shrink-0">From</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                title="From Date"
                className="w-full min-w-0 px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-none focus:border-seller-primary"
              />
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] font-semibold text-slate-400 shrink-0">To</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                title="To Date"
                className="w-full min-w-0 px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-none focus:border-seller-primary"
              />
            </div>
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-16 text-center">
            <div className="w-10 h-10 border-4 border-seller-light border-t-seller-primary rounded-full animate-spin mx-auto" />
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mt-4">
              Loading delivery records...
            </p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="bg-white rounded-3xl border border-dashed border-slate-200 p-14 text-center space-y-2">
            <div className="w-14 h-14 bg-slate-50 rounded-full flex items-center justify-center mx-auto text-slate-400">
              {mode === 'proof-of-delivery' ? <Camera size={26} /> : <Truck size={26} />}
            </div>
            <h3 className="text-base font-semibold text-slate-900">No matching records found</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {mode === 'proof-of-delivery'
                ? 'No delivery or pickup proofs have been uploaded for matching orders yet.'
                : 'Try adjusting your search or check back when new orders arrive.'}
            </p>
          </div>
        ) : mode === 'proof-of-delivery' ? (
          /* Order-Wise Proof of Delivery View */
          <div className="space-y-4">
            {pagedOrders.map((order) => {
              const deliveryImgs = order.deliveryProofImages || [];
              const pickupImgs = order.pickupProofImages || [];
              const orderImgs = order.orderImages || [];
              const pickupVideo = order.pickupProofVideo;
              const proofTotal = getOrderProofCount(order);

              return (
                <div
                  key={order._id}
                  className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden"
                >
                  <div className="px-6 py-4 bg-slate-50/70 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-sm font-bold text-slate-900">{getOrderCode(order)}</span>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100">
                        {order.status}
                      </span>
                      <span className="text-xs text-slate-500">
                        {order.shippingAddress?.fullName || 'Customer'} • {order.shippingAddress?.city || ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-semibold text-slate-500">
                        {proofTotal} {proofTotal === 1 ? 'proof' : 'proofs'} added
                      </span>
                      <button
                        type="button"
                        onClick={() => navigate(`/seller/orders/${order._id}`)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-seller-primary hover:underline"
                      >
                        Order Details <ExternalLink size={13} />
                      </button>
                    </div>
                  </div>

                  <div className="p-6 space-y-5">
                    <div className="flex flex-wrap items-center gap-6 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <User size={14} className="text-slate-400" />
                        Partner: <strong className="text-slate-800">{getPartnerLabel(order)}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock size={14} className="text-slate-400" />
                        Delivered: <strong className="text-slate-800">{formatDate(order.deliveredAt || order.updatedAt)}</strong>
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                      {/* Delivery Proof Photos */}
                      <div className="space-y-2">
                        <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                          Delivery Proof Photos ({deliveryImgs.length})
                        </p>
                        {deliveryImgs.length > 0 ? (
                          <div className="flex flex-wrap gap-2">
                            {deliveryImgs.map((url, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setPreviewMedia({ type: 'image', url, label: `${getOrderCode(order)} • Delivery Proof #${idx + 1}` })}
                                className="w-20 h-20 rounded-xl overflow-hidden border border-slate-200 hover:ring-2 hover:ring-seller-primary transition-all"
                              >
                                <img src={url} alt="Delivery proof" className="w-full h-full object-cover" />
                              </button>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-slate-400 italic">No delivery photos</p>
                        )}
                      </div>

                      {/* Pickup Proof Photos & Video */}
                      <div className="space-y-2">
                        <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                          Pickup Proof ({pickupImgs.length + (pickupVideo ? 1 : 0)})
                        </p>
                        {pickupImgs.length > 0 || pickupVideo ? (
                          <div className="flex flex-wrap gap-2">
                            {pickupImgs.map((url, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setPreviewMedia({ type: 'image', url, label: `${getOrderCode(order)} • Pickup Proof #${idx + 1}` })}
                                className="w-20 h-20 rounded-xl overflow-hidden border border-slate-200 hover:ring-2 hover:ring-seller-primary transition-all"
                              >
                                <img src={url} alt="Pickup proof" className="w-full h-full object-cover" />
                              </button>
                            ))}
                            {pickupVideo && (
                              <button
                                type="button"
                                onClick={() => setPreviewMedia({ type: 'video', url: pickupVideo, label: `${getOrderCode(order)} • Pickup Video` })}
                                className="w-20 h-20 rounded-xl border border-slate-200 bg-slate-900 text-white flex flex-col items-center justify-center gap-1 hover:ring-2 hover:ring-seller-primary transition-all"
                              >
                                <Video size={20} />
                                <span className="text-[10px] font-semibold">Video</span>
                              </button>
                            )}
                          </div>
                        ) : (
                          <p className="text-xs text-slate-400 italic">No pickup proof</p>
                        )}
                      </div>

                      {/* Packaging / Condition Photos */}
                      <div className="space-y-2">
                        <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                          Order / Packaging Photos ({orderImgs.length})
                        </p>
                        {orderImgs.length > 0 ? (
                          <div className="flex flex-wrap gap-2">
                            {orderImgs.map((url, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setPreviewMedia({ type: 'image', url, label: `${getOrderCode(order)} • Packaging Photo #${idx + 1}` })}
                                className="w-20 h-20 rounded-xl overflow-hidden border border-slate-200 hover:ring-2 hover:ring-seller-primary transition-all"
                              >
                                <img src={url} alt="Packaging proof" className="w-full h-full object-cover" />
                              </button>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-slate-400 italic">No packaging photos</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <Pagination {...paginationProps} />
            </div>
          </div>
        ) : (
          /* Table View for Pending Dispatch / Shipping Details / Delivery History / Failed Delivery */
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50/70 border-b border-slate-100">
                  <tr>
                    <th className="px-5 py-4 text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">Order &amp; Items</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">Category</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">Customer &amp; Address</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">Shipping &amp; Partner</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">Payment</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">Status</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">Date</th>
                    <th className="px-5 py-4 text-[11px] font-semibold text-slate-500 uppercase tracking-wider text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedOrders.map((order) => {
                    const orderCats = getOrderCategories(order);
                    const firstItemName = order.orderItems?.[0]?.name || 'Order Items';
                    const extraCount = Math.max(0, (order.orderItems?.length || 1) - 1);
                    return (
                    <tr key={order._id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-4 whitespace-nowrap">
                        <p className="text-sm font-bold text-slate-900">{getOrderCode(order)}</p>
                        <p className="text-xs font-medium text-slate-600 max-w-[180px] truncate mt-0.5">
                          {firstItemName}{extraCount > 0 ? ` +${extraCount} more` : ''}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {order.orderItems?.length || 1} item(s) • ₹{Number(order.totalPrice || 0).toLocaleString('en-IN')}
                        </p>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        {orderCats.length > 0 ? (
                          <div className="flex flex-wrap gap-1 max-w-[150px]">
                            {orderCats.slice(0, 2).map((cat) => (
                              <span key={cat} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold">
                                {cat}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-4 max-w-[260px]">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {order.shippingAddress?.fullName || 'Customer'}
                        </p>
                        <p className="text-xs text-slate-500 truncate flex items-center gap-1 mt-0.5">
                          <MapPin size={12} className="shrink-0 text-slate-400" />
                          {[order.shippingAddress?.fullAddress, order.shippingAddress?.city, order.shippingAddress?.pincode].filter(Boolean).join(', ') || 'Address N/A'}
                        </p>
                        {order.shippingAddress?.mobileNumber && (
                          <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                            <Phone size={11} />
                            {order.shippingAddress.mobileNumber}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <p className="text-xs font-semibold text-slate-800">{getPartnerLabel(order)}</p>
                        <p className="text-[11px] text-slate-400 capitalize mt-0.5">
                          Mode: {order.deliveryType || 'in-app'}
                        </p>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <p className="text-xs font-semibold text-slate-800">{order.paymentMethod || 'Online'}</p>
                        <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${
                          order.isPaid || order.paymentStatus === 'paid'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}>
                          {order.isPaid ? 'Paid' : (order.paymentStatus || 'Pending')}
                        </span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                          {order.status}
                          {order.deliveryStatus && order.deliveryStatus !== 'None' ? ` (${order.deliveryStatus})` : ''}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-500 whitespace-nowrap">
                        {formatDate(mode === 'delivery-history' ? order.deliveredAt || order.updatedAt : order.createdAt)}
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {mode === 'pending-dispatch' && (
                            <button
                              type="button"
                              onClick={() => setAssignOrder(order)}
                              className="px-3 py-1.5 rounded-lg bg-seller-primary text-white text-xs font-semibold hover:bg-seller-dark transition-colors"
                            >
                              Assign Dispatch
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => navigate(`/seller/orders/${order._id}`)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                          >
                            <Eye size={13} />
                            View
                          </button>
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination {...paginationProps} />
          </div>
        )}
      </div>

      {/* Media Preview Modal */}
      {previewMedia && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setPreviewMedia(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-900">{previewMedia.label}</p>
              <button
                type="button"
                onClick={() => setPreviewMedia(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-4 bg-slate-950 flex items-center justify-center max-h-[75vh]">
              {previewMedia.type === 'video' ? (
                <video src={previewMedia.url} controls autoPlay className="max-h-[70vh] w-full rounded-lg" />
              ) : (
                <img src={previewMedia.url} alt={previewMedia.label} className="max-h-[70vh] object-contain rounded-lg" />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Assign Delivery Modal */}
      {assignOrder && (
        <DeliveryMethodModal
          isOpen={Boolean(assignOrder)}
          order={assignOrder}
          onClose={() => setAssignOrder(null)}
          onSuccess={() => {
            setAssignOrder(null);
            fetchOrders();
          }}
        />
      )}

      {/* Add Self-Managed Delivery Person Modal */}
      {showAddStaffModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowAddStaffModal(false)}
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Add Self-Managed Delivery Person</h3>
                <p className="text-xs text-slate-500 mt-0.5">Add your own delivery staff for order dispatch</p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddStaffModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddSelfManagedStaff} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Full Name *</label>
                <input
                  type="text"
                  required
                  value={newStaff.name}
                  onChange={(e) => setNewStaff({ ...newStaff, name: e.target.value })}
                  placeholder="Enter delivery person name"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm outline-none focus:border-seller-primary"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Phone Number *</label>
                <input
                  type="tel"
                  required
                  maxLength={10}
                  value={newStaff.phone}
                  onChange={(e) => setNewStaff({ ...newStaff, phone: e.target.value.replace(/\D/g, '') })}
                  placeholder="10-digit mobile number"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm outline-none focus:border-seller-primary"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Vehicle Number</label>
                <input
                  type="text"
                  value={newStaff.vehicleNumber}
                  onChange={(e) => setNewStaff({ ...newStaff, vehicleNumber: e.target.value.toUpperCase() })}
                  placeholder="e.g. MP09AB1234"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm outline-none focus:border-seller-primary"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Driving License (Optional)</label>
                <input
                  type="text"
                  value={newStaff.drivingLicense}
                  onChange={(e) => setNewStaff({ ...newStaff, drivingLicense: e.target.value.toUpperCase() })}
                  placeholder="License number"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm outline-none focus:border-seller-primary"
                />
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddStaffModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingStaff}
                  className="px-5 py-2 rounded-xl bg-seller-primary text-white text-xs font-semibold hover:bg-seller-dark disabled:opacity-50"
                >
                  {savingStaff ? 'Adding...' : 'Add Delivery Person'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PageWrapper>
  );
};

export default DeliveryShippingPage;
