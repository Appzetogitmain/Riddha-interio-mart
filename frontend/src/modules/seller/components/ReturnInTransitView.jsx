import React, { useState, useMemo } from 'react';
import {
  FiTruck,
  FiBox,
  FiMapPin,
  FiClock,
  FiCheckCircle,
  FiSearch,
  FiCalendar,
  FiDownload,
  FiFilter,
  FiEye,
  FiMoreHorizontal,
  FiUser,
  FiPhone,
  FiCopy,
  FiArrowRight,
  FiChevronLeft,
  FiChevronRight,
  FiChevronsLeft,
  FiChevronsRight,
  FiX,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import TableSkeleton from '../../../shared/components/skeletons/TableSkeleton';

const getReturnDisplayId = (ret) =>
  ret?.returnNumber || `RET-${String(ret?._id || '').slice(-4).toUpperCase()}`;

const getOrderDisplayId = (ret) => {
  if (ret?.order?.orderNumber) return ret.order.orderNumber;
  const raw = ret?.order?._id ? String(ret.order._id) : String(ret?.order || '');
  return raw ? `ORD-${raw.slice(-5).toUpperCase()}` : 'N/A';
};

const getCourierName = (ret) =>
  ret?.courierName ||
  (ret?.deliveryBoy?.fullName ? `${ret.deliveryBoy.fullName} (Partner)` : 'Riddha Express');

const getTrackingNumber = (ret) =>
  ret?.trackingNumber || `TRK-${String(ret?._id || '').slice(-8).toUpperCase()}`;

const getPickupDate = (ret) => ret?.pickupDate || ret?.approvedAt || ret?.updatedAt || ret?.createdAt;

const getExpectedDeliveryDate = (ret) => {
  if (ret?.expectedDeliveryDate) return ret.expectedDeliveryDate;
  const base = new Date(getPickupDate(ret));
  if (Number.isNaN(base.getTime())) return null;
  return new Date(base.getTime() + 2 * 86400000);
};

const isTodayDate = (val) => {
  if (!val) return false;
  const dt = new Date(val);
  const now = new Date();
  return (
    dt.getFullYear() === now.getFullYear() &&
    dt.getMonth() === now.getMonth() &&
    dt.getDate() === now.getDate()
  );
};

const isDelayedReturn = (ret) => {
  const exp = getExpectedDeliveryDate(ret);
  if (!exp) return false;
  const expTime = new Date(exp).getTime();
  return expTime < Date.now() && ret?.deliveryStatus !== 'Returned';
};

const getTransitCategory = (ret) => {
  if (ret?.deliveryStatus === 'Out for Return Delivery') return 'out_for_delivery';
  if (isDelayedReturn(ret)) return 'delayed';
  if (isTodayDate(getExpectedDeliveryDate(ret))) return 'expected_today';
  return 'in_transit';
};

const getTrackingStepIndex = (ret) => {
  if (ret?.status === 'Under Inspection' || ret?.status === 'Completed') return 4;
  if (ret?.deliveryStatus === 'Returned' || ret?.status === 'Received') return 3;
  if (ret?.deliveryStatus === 'Picked' || ret?.deliveryStatus === 'Out for Return Delivery') return 2;
  if (ret?.deliveryStatus === 'Accepted' || ret?.deliveryBoy) return 1;
  return 0;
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

const ReturnInTransitView = ({
  returns = [],
  deliveryPartners = [],
  loading = false,
  processingId = null,
  onView,
  onOpenReceiveModal,
  onAssignPartner,
  onAutoAssign,
}) => {
  const [activeTab, setActiveTab] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [courierInput, setCourierInput] = useState('all');
  const [statusInput, setStatusInput] = useState('all');
  const [dateRangeInput, setDateRangeInput] = useState('all');

  const [appliedFilters, setAppliedFilters] = useState({
    search: '',
    courier: 'all',
    status: 'all',
    dateRange: 'all',
  });

  const [currentPage, setCurrentPage] = useState(1);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [trackReturn, setTrackReturn] = useState(null);
  const [selectedPartnerId, setSelectedPartnerId] = useState('');
  const pageSize = 5;

  // All returns currently in transit / reverse pickup
  const transitPool = useMemo(() => {
    return returns.filter(
      (ret) =>
        ret.status === 'Approved' &&
        ['None', 'Pending', 'Accepted', 'Picked', 'Out for Return Delivery'].includes(
          ret.deliveryStatus || 'Pending'
        )
    );
  }, [returns]);

  const courierOptions = useMemo(() => {
    const set = new Set(transitPool.map((r) => getCourierName(r)));
    return Array.from(set);
  }, [transitPool]);

  const counts = useMemo(() => {
    let outForDelivery = 0;
    let expectedToday = 0;
    let delayed = 0;
    transitPool.forEach((r) => {
      if (r.deliveryStatus === 'Out for Return Delivery') outForDelivery += 1;
      if (isTodayDate(getExpectedDeliveryDate(r))) expectedToday += 1;
      if (isDelayedReturn(r)) delayed += 1;
    });
    return {
      all: transitPool.length,
      inTransit: transitPool.length,
      outForDelivery,
      expectedToday,
      delayed,
    };
  }, [transitPool]);

  const handleApplyFilters = (e) => {
    if (e) e.preventDefault();
    setAppliedFilters({
      search: searchInput,
      courier: courierInput,
      status: statusInput,
      dateRange: dateRangeInput,
    });
    setCurrentPage(1);
  };

  const filtered = useMemo(() => {
    const q = (appliedFilters.search || searchInput).trim().toLowerCase();
    return transitPool.filter((ret) => {
      if (activeTab === 'out_for_delivery' && ret.deliveryStatus !== 'Out for Return Delivery') {
        return false;
      }
      if (activeTab === 'expected_today' && !isTodayDate(getExpectedDeliveryDate(ret))) {
        return false;
      }
      if (activeTab === 'delayed' && !isDelayedReturn(ret)) {
        return false;
      }

      if (appliedFilters.courier !== 'all' && getCourierName(ret) !== appliedFilters.courier) {
        return false;
      }
      if (appliedFilters.status !== 'all') {
        const cat = getTransitCategory(ret);
        if (cat !== appliedFilters.status) return false;
      }
      if (!matchesDateRange(getPickupDate(ret), appliedFilters.dateRange)) {
        return false;
      }

      if (q) {
        const retId = getReturnDisplayId(ret).toLowerCase();
        const orderId = getOrderDisplayId(ret).toLowerCase();
        const trackingNo = getTrackingNumber(ret).toLowerCase();
        const prodName = String(ret.product?.name || '').toLowerCase();
        const custName = String(ret.user?.fullName || '').toLowerCase();
        return (
          retId.includes(q) ||
          orderId.includes(q) ||
          trackingNo.includes(q) ||
          prodName.includes(q) ||
          custName.includes(q)
        );
      }
      return true;
    });
  }, [transitPool, activeTab, appliedFilters, searchInput]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const startIdx = filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(safePage * pageSize, filtered.length);

  const handleCopyTracking = (trackingNo) => {
    navigator.clipboard?.writeText(trackingNo);
    toast.success(`Copied tracking number ${trackingNo}`);
  };

  const handleExportCsv = () => {
    const headers = [
      'Return ID',
      'Order ID',
      'Product',
      'SKU',
      'Customer',
      'Phone',
      'Courier',
      'Tracking Number',
      'Pickup Date',
      'Expected Delivery',
      'Transit Status',
    ];
    const rows = filtered.map((ret) => {
      const pickup = formatDateParts(getPickupDate(ret));
      const expected = formatDateParts(getExpectedDeliveryDate(ret));
      return [
        getReturnDisplayId(ret),
        getOrderDisplayId(ret),
        ret.product?.name || 'Product',
        ret.product?.sku || 'N/A',
        ret.user?.fullName || 'Customer',
        ret.user?.phone || ret.order?.shippingAddress?.mobileNumber || 'N/A',
        getCourierName(ret),
        getTrackingNumber(ret),
        `${pickup.date} ${pickup.time}`,
        expected.date,
        ret.deliveryStatus === 'Out for Return Delivery'
          ? 'Out for Delivery'
          : isDelayedReturn(ret)
          ? 'Delayed'
          : 'In Transit',
      ];
    });
    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `return-in-transit-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderTransitStatusBadge = (ret) => {
    if (ret.deliveryStatus === 'Out for Return Delivery') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-600 border border-amber-100">
          <FiBox size={12} /> Out for Delivery
        </span>
      );
    }
    if (isDelayedReturn(ret)) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-50 text-rose-600 border border-rose-100">
          <FiClock size={12} /> Delayed
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-50 text-blue-600 border border-blue-100">
        <FiTruck size={12} /> In Transit
      </span>
    );
  };

  const tabs = [
    { id: 'all', label: `All In Transit (${counts.all})` },
    { id: 'out_for_delivery', label: `Out for Delivery (${counts.outForDelivery})` },
    { id: 'expected_today', label: `Expected Today (${counts.expectedToday})` },
    { id: 'delayed', label: `Delayed (${counts.delayed})` },
  ];

  const lifecycleSteps = [
    { title: 'Approved', sub: 'Return request approved', icon: FiCheckCircle, state: 'done' },
    { title: 'Pickup', sub: 'Product picked up by courier', icon: FiTruck, state: 'done' },
    { title: 'In Transit', sub: 'On the way to seller', icon: FiTruck, state: 'active' },
    { title: 'Delivered', sub: 'Receive and verify product', icon: FiBox, state: 'pending' },
    { title: 'Inspection', sub: 'Start product inspection', icon: FiSearch, state: 'pending' },
  ];

  return (
    <div className="w-full font-sans space-y-5 pb-10">
      {/* Header */}
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-rose-600">
          RETURNS &amp; REFUNDS &bull; RETURN IN TRANSIT
        </p>
        <h1 className="text-2xl font-bold text-slate-900 mt-1">Return In Transit</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Track return shipments that are on the way to your location/warehouse. Update receipt when you receive the product.
        </p>
      </div>

      {/* 4 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <FiTruck size={20} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">In Transit</p>
            <p className="text-2xl font-bold text-slate-900 leading-tight mt-0.5">{counts.inTransit}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-100 text-amber-500 flex items-center justify-center shrink-0">
            <FiBox size={20} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Out for Delivery</p>
            <p className="text-2xl font-bold text-slate-900 leading-tight mt-0.5">{counts.outForDelivery}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-purple-50 border border-purple-100 text-purple-600 flex items-center justify-center shrink-0">
            <FiMapPin size={20} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Expected Today</p>
            <p className="text-2xl font-bold text-slate-900 leading-tight mt-0.5">{counts.expectedToday}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-rose-50 border border-rose-100 text-rose-500 flex items-center justify-center shrink-0">
            <FiClock size={20} />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Delayed</p>
            <p className="text-2xl font-bold text-slate-900 leading-tight mt-0.5">{counts.delayed}</p>
          </div>
        </div>
      </div>

      {/* 5-Step Return Transit Lifecycle Banner */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm px-5 py-4 overflow-x-auto">
        <div className="flex items-center justify-between min-w-[760px] gap-2">
          {lifecycleSteps.map((step, idx) => {
            const Icon = step.icon;
            const isActive = step.state === 'active';
            const isDone = step.state === 'done';
            return (
              <React.Fragment key={step.title}>
                <div
                  className={`flex items-center gap-3 px-3.5 py-2 rounded-xl ${
                    isActive
                      ? 'bg-rose-50 border border-rose-200'
                      : ''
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
            placeholder="Search by Return ID, Order ID, Tracking No. or Customer..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-xs text-slate-700 placeholder:text-slate-400 outline-none focus:bg-white focus:border-rose-400"
          />
        </div>

        <select
          value={courierInput}
          onChange={(e) => setCourierInput(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none focus:border-rose-400"
        >
          <option value="all">All Couriers</option>
          {courierOptions.map((c) => (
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
          <option value="in_transit">In Transit</option>
          <option value="out_for_delivery">Out for Delivery</option>
          <option value="expected_today">Expected Today</option>
          <option value="delayed">Delayed</option>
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
            No return shipments currently in transit.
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
                    <th className="px-4 py-3.5">COURIER &amp; TRACKING</th>
                    <th className="px-4 py-3.5">PICKUP DATE</th>
                    <th className="px-4 py-3.5">EXPECTED DELIVERY</th>
                    <th className="px-4 py-3.5">TRANSIT STATUS</th>
                    <th className="px-4 py-3.5">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paged.map((ret) => {
                    const retId = getReturnDisplayId(ret);
                    const orderId = getOrderDisplayId(ret);
                    const courier = getCourierName(ret);
                    const trackingNo = getTrackingNumber(ret);
                    const pickup = formatDateParts(getPickupDate(ret));
                    const expected = formatDateParts(getExpectedDeliveryDate(ret));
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
                              <p className="font-semibold text-slate-900 max-w-[160px] truncate">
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
                          <p className="font-bold text-slate-800 text-[11px]">{courier}</p>
                          <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-slate-500 font-mono">
                            <span>{trackingNo}</span>
                            <button
                              type="button"
                              onClick={() => handleCopyTracking(trackingNo)}
                              title="Copy Tracking Number"
                              className="text-slate-400 hover:text-slate-700 cursor-pointer"
                            >
                              <FiCopy size={11} />
                            </button>
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-slate-800">{pickup.date}</p>
                          <p className="text-[11px] text-slate-400">{pickup.time}</p>
                        </td>

                        <td className="px-4 py-3.5 font-semibold text-slate-800">
                          {expected.date}
                        </td>

                        <td className="px-4 py-3.5">{renderTransitStatusBadge(ret)}</td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1.5 relative">
                            <button
                              type="button"
                              onClick={() => setTrackReturn(ret)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-300 bg-white hover:bg-rose-50 text-rose-600 font-semibold text-xs transition-colors cursor-pointer"
                            >
                              <FiMapPin size={12} />
                              Track
                            </button>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => onOpenReceiveModal(ret)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-50 text-emerald-700 font-semibold text-xs transition-colors disabled:opacity-50 cursor-pointer"
                            >
                              <FiCheckCircle size={12} />
                              Mark as Received
                            </button>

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
                                      setSelectedPartnerId(ret.deliveryBoy?._id || '');
                                      setTrackReturn(ret);
                                    }}
                                    className="w-full text-left px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-2"
                                  >
                                    <FiMapPin size={13} /> {ret.deliveryBoy ? 'Track Shipment' : 'Track / Assign Partner'}
                                  </button>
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
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      onOpenReceiveModal(ret);
                                    }}
                                    className="w-full text-left px-3 py-2 text-xs font-medium text-emerald-700 hover:bg-emerald-50 flex items-center gap-2"
                                  >
                                    <FiCheckCircle size={13} /> Mark as Received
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

      {/* Live Return Transit Tracking Modal */}
      {trackReturn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-100 font-sans">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
                  Live Return Transit Tracking
                </p>
                <h3 className="text-base font-bold text-slate-900">
                  {getReturnDisplayId(trackReturn)} &bull; {getOrderDisplayId(trackReturn)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTrackReturn(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
              >
                <FiX size={18} />
              </button>
            </div>

            <div className="p-6 space-y-5 overflow-y-auto">
              {/* Product + Tracking Strip */}
              <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
                <div className="flex items-center gap-3">
                  <img
                    src={
                      trackReturn.product?.images?.[0] ||
                      'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=200'
                    }
                    alt=""
                    className="w-14 h-14 rounded-xl object-cover border border-slate-200 bg-white"
                  />
                  <div>
                    <p className="font-bold text-slate-900 text-sm">
                      {trackReturn.product?.name || 'Product'}
                    </p>
                    <p className="text-xs text-slate-500">
                      Courier: <span className="font-semibold text-slate-700">{getCourierName(trackReturn)}</span>
                    </p>
                    <p className="text-xs text-slate-500 font-mono">
                      Tracking: {getTrackingNumber(trackReturn)}
                    </p>
                  </div>
                </div>
                {renderTransitStatusBadge(trackReturn)}
              </div>

              {/* 5-Step Per-Return Stepper */}
              <div className="grid grid-cols-5 gap-2">
                {['Approved', 'Partner Assigned', 'Picked & In Transit', 'Delivered to Seller', 'Inspection'].map(
                  (label, idx) => {
                    const stepIdx = getTrackingStepIndex(trackReturn);
                    const done = idx <= stepIdx;
                    return (
                      <div key={label} className="flex flex-col items-center text-center gap-1.5">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                            done
                              ? idx === stepIdx
                                ? 'bg-[#DC2626] text-white ring-4 ring-rose-100'
                                : 'bg-emerald-600 text-white'
                              : 'bg-slate-100 text-slate-400'
                          }`}
                        >
                          {done && idx < stepIdx ? <FiCheckCircle size={14} /> : idx + 1}
                        </div>
                        <span
                          className={`text-[11px] font-semibold leading-tight ${
                            done ? 'text-slate-900' : 'text-slate-400'
                          }`}
                        >
                          {label}
                        </span>
                      </div>
                    );
                  }
                )}
              </div>

              {/* Logistics Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-2xl border border-slate-200/70 space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Delivery Partner / Courier
                  </p>
                  <p className="font-bold text-slate-900">
                    {trackReturn.deliveryBoy?.fullName || getCourierName(trackReturn)}
                  </p>
                  <p className="text-slate-600">
                    {trackReturn.deliveryBoy?.phone || 'Awaiting partner phone'}
                  </p>
                  {trackReturn.deliveryBoy?.vehicleType && (
                    <p className="text-slate-500">
                      {trackReturn.deliveryBoy.vehicleType} {trackReturn.deliveryBoy.vehicleNumber || ''}
                    </p>
                  )}
                </div>

                <div className="p-4 rounded-2xl border border-slate-200/70 space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Pickup &amp; Expected Delivery
                  </p>
                  <p className="text-slate-700">
                    <span className="font-semibold">Pickup:</span>{' '}
                    {trackReturn.order?.shippingAddress?.fullAddress || 'Customer Address'},{' '}
                    {trackReturn.order?.shippingAddress?.city || ''}
                  </p>
                  <p className="text-slate-700">
                    <span className="font-semibold">Expected Delivery:</span>{' '}
                    {formatDateParts(getExpectedDeliveryDate(trackReturn)).date}
                  </p>
                </div>
              </div>

              {/* Assign Delivery Partner Controls (when not yet assigned or reassigning) */}
              {onAssignPartner && (
                <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                      {trackReturn.deliveryBoy ? 'Reassign Return Delivery Partner' : 'Assign Return Delivery Partner'}
                    </p>
                    {onAutoAssign && !trackReturn.deliveryBoy && (
                      <button
                        type="button"
                        disabled={processingId === trackReturn._id}
                        onClick={async () => {
                          await onAutoAssign(trackReturn._id);
                          setTrackReturn(null);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                      >
                        Auto Assign Nearby
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={selectedPartnerId}
                      onChange={(e) => setSelectedPartnerId(e.target.value)}
                      className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs font-medium text-slate-800 outline-none focus:border-rose-400"
                    >
                      <option value="">Select delivery partner...</option>
                      {deliveryPartners.map((boy) => (
                        <option key={boy._id} value={boy._id}>
                          {boy.fullName} &bull; {boy.phone} ({boy.vehicleType || 'Bike'})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!selectedPartnerId || processingId === trackReturn._id}
                      onClick={async () => {
                        await onAssignPartner(trackReturn._id, { deliveryBoyId: selectedPartnerId });
                        setTrackReturn(null);
                        setSelectedPartnerId('');
                      }}
                      className="px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Assign Partner
                    </button>
                  </div>
                </div>
              )}

              {trackReturn.pickupProofImages?.length > 0 && (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Courier Pickup Proof Photos
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {trackReturn.pickupProofImages.map((url, i) => (
                      <a
                        key={i}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-16 h-16 rounded-xl overflow-hidden border border-slate-200 bg-white block"
                      >
                        <img src={url} alt={`Pickup proof ${i + 1}`} className="w-full h-full object-cover" />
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

export default ReturnInTransitView;
