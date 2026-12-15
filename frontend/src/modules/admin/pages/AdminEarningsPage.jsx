import React, { useState, useEffect, useMemo } from 'react';
import PageWrapper from '../components/PageWrapper';
import {
  LuTrendingUp,
  LuCircleDollarSign,
  LuShoppingBag,
  LuCrown,
  LuMegaphone,
  LuRefreshCw,
  LuDownload,
  LuSearch,
  LuRotateCcw,
  LuExternalLink,
} from 'react-icons/lu';
import api from '../../../shared/utils/api';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import Pagination, { usePagination } from '../../../shared/components/Pagination';

const SECTION_TABS = [
  { id: 'overview', label: 'Complete Overview' },
  { id: 'orders', label: 'Order-wise Earnings' },
  { id: 'subscriptions', label: 'All Subscriptions' },
  { id: 'b2b-subscriptions', label: 'B2B Subscriptions' },
  { id: 'b2c-subscriptions', label: 'B2C Subscriptions' },
  { id: 'ads', label: 'Ad Plan Revenue' },
];

const AdminEarningsPage = () => {
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    summary: {
      totalAdminEarnings: 0,
      totalOrderCommission: 0,
      totalDirectAdminSales: 0,
      totalSubscriptionEarnings: 0,
      totalB2bSubscriptionEarnings: 0,
      totalB2cSubscriptionEarnings: 0,
      totalAdEarnings: 0,
      orderCount: 0,
      b2bSubCount: 0,
      b2cSubCount: 0,
      adCount: 0,
    },
    orderEarnings: [],
    b2bSubscriptions: [],
    b2cSubscriptions: [],
    adEarnings: [],
    sellers: [],
  });

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [sellerFilter, setSellerFilter] = useState('all');
  const [segmentFilter, setSegmentFilter] = useState('all'); // all | B2B | B2C | seller-commission | admin-direct | active | expired
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const fetchEarnings = async (showToast = false) => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);
      const qs = params.toString();
      const res = await api.get(`/wallets/admin/earnings-breakdown${qs ? `?${qs}` : ''}`);
      if (res.data?.success && res.data?.data) {
        setData(res.data.data);
        if (showToast) toast.success('Admin earnings refreshed');
      }
    } catch (err) {
      console.error('Failed to load admin earnings:', err);
      toast.error('Failed to load admin earnings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEarnings();
  }, [startDate, endDate]);

  const resetFilters = () => {
    setSearchTerm('');
    setSellerFilter('all');
    setSegmentFilter('all');
    setStartDate('');
    setEndDate('');
  };

  const hasFilters =
    searchTerm.trim() !== '' ||
    sellerFilter !== 'all' ||
    segmentFilter !== 'all' ||
    startDate !== '' ||
    endDate !== '';

  const { summary, orderEarnings = [], b2bSubscriptions = [], b2cSubscriptions = [], adEarnings = [], sellers = [] } = data;

  const filteredOrders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return orderEarnings.filter((o) => {
      if (sellerFilter !== 'all' && String(o.sellerId || '') !== sellerFilter) return false;
      if (segmentFilter === 'B2B' && o.buyerSegment !== 'B2B') return false;
      if (segmentFilter === 'B2C' && o.buyerSegment !== 'B2C') return false;
      if (segmentFilter === 'seller-commission' && o.sellerType === 'Admin') return false;
      if (segmentFilter === 'admin-direct' && o.sellerType !== 'Admin') return false;
      if (q) {
        const hay = `${o.orderNumber} ${o.customerName} ${o.customerEmail} ${o.sellerName} ${o.paymentMethod}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orderEarnings, sellerFilter, segmentFilter, searchTerm]);

  const allSubscriptions = useMemo(() => {
    return [...b2bSubscriptions, ...b2cSubscriptions].sort(
      (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    );
  }, [b2bSubscriptions, b2cSubscriptions]);

  const filterSubscriptionList = (list) => {
    const q = searchTerm.trim().toLowerCase();
    return list.filter((s) => {
      if (segmentFilter === 'B2B' && s.type !== 'B2B') return false;
      if (segmentFilter === 'B2C' && s.type !== 'B2C') return false;
      if (segmentFilter === 'active' && s.status !== 'active') return false;
      if (segmentFilter === 'expired' && s.status !== 'expired') return false;
      if (q) {
        const hay = `${s.planName} ${s.planId} ${s.userName} ${s.userEmail} ${s.paymentId} ${s.type}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  };

  const filteredAllSubs = useMemo(() => filterSubscriptionList(allSubscriptions), [allSubscriptions, segmentFilter, searchTerm]);
  const filteredB2bSubs = useMemo(() => filterSubscriptionList(b2bSubscriptions), [b2bSubscriptions, segmentFilter, searchTerm]);
  const filteredB2cSubs = useMemo(() => filterSubscriptionList(b2cSubscriptions), [b2cSubscriptions, segmentFilter, searchTerm]);

  const filteredAds = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return adEarnings.filter((ad) => {
      if (sellerFilter !== 'all' && String(ad.sellerId || '') !== sellerFilter) return false;
      if (q) {
        const hay = `${ad.sellerName} ${ad.planName} ${ad.transactionId} ${ad.paymentMethod}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [adEarnings, sellerFilter, searchTerm]);

  // Combined ledger for Overview tab
  const combinedLedger = useMemo(() => {
    const rows = [
      ...filteredOrders.map((o) => ({
        id: `ord-${o._id}`,
        source: o.sellerType === 'Admin' ? 'Direct Admin Sale' : 'Order Commission',
        reference: o.orderNumber,
        party: `${o.customerName} (${o.buyerSegment}) • ${o.sellerName}`,
        amount: o.adminEarning,
        meta: `${o.commissionRate}% on ₹${o.orderSubtotal.toLocaleString('en-IN')}`,
        status: o.status,
        date: o.createdAt,
        orderId: o._id,
      })),
      ...filteredAllSubs.map((s) => ({
        id: `sub-${s.type}-${s._id}`,
        source: `${s.type} Subscription`,
        reference: s.planName,
        party: `${s.userName} (${s.billingCycle})`,
        amount: s.price,
        meta: s.paymentId || 'Razorpay',
        status: s.status,
        date: s.createdAt,
      })),
      ...filteredAds.map((a) => ({
        id: `ad-${a._id}`,
        source: 'Ad Plan Revenue',
        reference: a.planName,
        party: a.sellerName,
        amount: a.amountPaid,
        meta: a.paymentMethod,
        status: a.status,
        date: a.createdAt,
      })),
    ];
    return rows.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
  }, [filteredOrders, filteredAllSubs, filteredAds]);

  const activeRows =
    activeSection === 'orders'
      ? filteredOrders
      : activeSection === 'subscriptions'
      ? filteredAllSubs
      : activeSection === 'b2b-subscriptions'
      ? filteredB2bSubs
      : activeSection === 'b2c-subscriptions'
      ? filteredB2cSubs
      : activeSection === 'ads'
      ? filteredAds
      : combinedLedger;

  const { pageItems: pagedRows, paginationProps } = usePagination(
    activeRows,
    12,
    `${activeSection}-${searchTerm}-${sellerFilter}-${segmentFilter}-${startDate}-${endDate}`
  );

  const filteredTotals = useMemo(() => {
    const orderTotal = filteredOrders.reduce((s, o) => s + Number(o.adminEarning || 0), 0);
    const b2bTotal = filteredB2bSubs.reduce((s, x) => s + Number(x.price || 0), 0);
    const b2cTotal = filteredB2cSubs.reduce((s, x) => s + Number(x.price || 0), 0);
    const adTotal = filteredAds.reduce((s, a) => s + Number(a.amountPaid || 0), 0);
    return {
      orderTotal,
      b2bTotal,
      b2cTotal,
      adTotal,
      grandTotal: orderTotal + b2bTotal + b2cTotal + adTotal,
    };
  }, [filteredOrders, filteredB2bSubs, filteredB2cSubs, filteredAds]);

  const exportCsv = () => {
    if (!activeRows.length) {
      toast.error('No records to export');
      return;
    }
    let headers = [];
    let rows = [];
    if (activeSection === 'orders') {
      headers = ['Order', 'Date', 'Customer', 'Segment', 'Seller', 'Order Subtotal', 'Commission %', 'Admin Earning', 'Seller Share', 'Status'];
      rows = filteredOrders.map((o) => [
        o.orderNumber,
        new Date(o.createdAt).toLocaleDateString('en-IN'),
        o.customerName,
        o.buyerSegment,
        o.sellerName,
        o.orderSubtotal,
        o.commissionRate,
        o.adminEarning,
        o.sellerShare,
        o.status,
      ]);
    } else if (activeSection.includes('subscriptions')) {
      headers = ['Type', 'Plan', 'User', 'Email', 'Cycle', 'Price', 'Status', 'Payment ID', 'Date'];
      rows = activeRows.map((s) => [
        s.type,
        s.planName,
        s.userName,
        s.userEmail,
        s.billingCycle,
        s.price,
        s.status,
        s.paymentId,
        new Date(s.createdAt).toLocaleDateString('en-IN'),
      ]);
    } else if (activeSection === 'ads') {
      headers = ['Seller', 'Plan', 'Payment Method', 'Amount', 'Status', 'Date'];
      rows = filteredAds.map((a) => [
        a.sellerName,
        a.planName,
        a.paymentMethod,
        a.amountPaid,
        a.status,
        new Date(a.createdAt).toLocaleDateString('en-IN'),
      ]);
    } else {
      headers = ['Source', 'Reference', 'Party', 'Details', 'Admin Earning', 'Status', 'Date'];
      rows = combinedLedger.map((r) => [
        r.source,
        r.reference,
        r.party,
        r.meta,
        r.amount,
        r.status,
        new Date(r.date).toLocaleDateString('en-IN'),
      ]);
    }
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${v ?? ''}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `admin_earnings_${activeSection}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Admin earnings exported!');
  };

  const formatDate = (val) => {
    if (!val) return '—';
    return new Date(val).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const totalBase = summary.totalAdminEarnings || 1;
  const sourceShares = [
    { label: 'Order Commission', value: summary.totalOrderCommission, color: 'bg-blue-500' },
    { label: 'Direct Admin Sales', value: summary.totalDirectAdminSales, color: 'bg-teal-500' },
    { label: 'B2B Subscriptions', value: summary.totalB2bSubscriptionEarnings, color: 'bg-purple-500' },
    { label: 'B2C Subscriptions', value: summary.totalB2cSubscriptionEarnings, color: 'bg-amber-500' },
    { label: 'Ad Plan Revenue', value: summary.totalAdEarnings, color: 'bg-rose-500' },
  ];

  return (
    <PageWrapper>
      <div className="space-y-6 pb-12">
        {/* Header */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-teal-600">
              Payments &amp; Revenue • Complete Ledger
            </p>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">Admin Earnings</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Complete platform revenue across order commissions, direct sales, B2B &amp; B2C subscriptions, and ad plans.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => fetchEarnings(true)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LuRefreshCw className={loading ? 'animate-spin' : ''} size={14} />
              Refresh
            </button>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 shadow-sm"
            >
              <LuDownload size={14} />
              Export CSV
            </button>
          </div>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Complete Earnings</span>
              <span className="w-8 h-8 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
                <LuTrendingUp size={16} />
              </span>
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              ₹{Number(summary.totalAdminEarnings || 0).toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              Filtered: ₹{Number(filteredTotals.grandTotal || 0).toLocaleString('en-IN')}
            </p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Order Commission</span>
              <span className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <LuShoppingBag size={16} />
              </span>
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              ₹{Number(summary.totalOrderCommission || 0).toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              {summary.orderCount} orders • Direct: ₹{Number(summary.totalDirectAdminSales || 0).toLocaleString('en-IN')}
            </p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">B2B Subscriptions</span>
              <span className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                <LuCrown size={16} />
              </span>
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              ₹{Number(summary.totalB2bSubscriptionEarnings || 0).toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">{summary.b2bSubCount} B2B plans</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">B2C Subscriptions</span>
              <span className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <LuCircleDollarSign size={16} />
              </span>
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              ₹{Number(summary.totalB2cSubscriptionEarnings || 0).toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">{summary.b2cSubCount} B2C plans</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Ad Plan Revenue</span>
              <span className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <LuMegaphone size={16} />
              </span>
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              ₹{Number(summary.totalAdEarnings || 0).toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">{summary.adCount} ad campaigns</p>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
          {SECTION_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                activeSection === tab.id
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Filters Toolbar */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:max-w-md">
              <LuSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                type="text"
                placeholder="Search order #, customer, seller, plan, payment ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 rounded-xl text-sm border border-transparent focus:border-teal-500/40 focus:bg-white outline-none"
              />
            </div>
            <div className="flex items-center gap-3 self-end sm:self-auto">
              {hasFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                >
                  <LuRotateCcw size={12} /> Clear Filters
                </button>
              )}
              <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">
                {activeRows.length} records
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-slate-100">
            <select
              value={segmentFilter}
              onChange={(e) => setSegmentFilter(e.target.value)}
              className="w-full min-w-0 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-none focus:border-teal-600"
            >
              <option value="all">All Segments / Status</option>
              <option value="B2B">B2B Only</option>
              <option value="B2C">B2C Only</option>
              <option value="seller-commission">Seller Order Commission</option>
              <option value="admin-direct">Admin Direct Sales</option>
              <option value="active">Active Subscriptions</option>
              <option value="expired">Expired Subscriptions</option>
            </select>

            <select
              value={sellerFilter}
              onChange={(e) => setSellerFilter(e.target.value)}
              className="w-full min-w-0 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-none focus:border-teal-600"
            >
              <option value="all">All Sellers</option>
              {sellers.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.shopName || s.fullName}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] font-semibold text-slate-400 shrink-0">From</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full min-w-0 px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-none focus:border-teal-600"
              />
            </div>

            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] font-semibold text-slate-400 shrink-0">To</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full min-w-0 px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-none focus:border-teal-600"
              />
            </div>
          </div>
        </div>

        {/* Overview Breakdown Bars */}
        {activeSection === 'overview' && (
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">Revenue Mix by Earning Source</h2>
                <p className="text-xs text-slate-500">Share of total platform earnings across all streams</p>
              </div>
              <span className="text-sm font-bold text-teal-600">
                Total: ₹{Number(summary.totalAdminEarnings || 0).toLocaleString('en-IN')}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
              {sourceShares.map((item) => {
                const pct = summary.totalAdminEarnings > 0 ? Math.round((item.value / totalBase) * 100) : 0;
                return (
                  <div key={item.label} className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-600">{item.label}</span>
                      <span className="font-bold text-slate-900">{pct}%</span>
                    </div>
                    <p className="text-base font-bold text-slate-900">
                      ₹{Number(item.value || 0).toLocaleString('en-IN')}
                    </p>
                    <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div className={`h-full ${item.color} rounded-full`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Data Table */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-16 text-center">
              <div className="w-10 h-10 border-4 border-teal-100 border-t-teal-600 rounded-full animate-spin mx-auto" />
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mt-4">
                Calculating admin earnings...
              </p>
            </div>
          ) : pagedRows.length === 0 ? (
            <div className="p-14 text-center text-sm text-slate-400">
              No earning records match your current filters.
            </div>
          ) : activeSection === 'orders' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50/70 border-b border-slate-100">
                  <tr>
                    <th className="px-5 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Order</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Customer</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Seller</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase text-right whitespace-nowrap">Order Value</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase text-center whitespace-nowrap">Comm. Rate</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase text-right whitespace-nowrap">Admin Earning</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase text-right whitespace-nowrap">Seller Share</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Date</th>
                    <th className="px-5 py-4 text-[11px] font-semibold text-slate-500 uppercase text-right whitespace-nowrap">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedRows.map((row) => (
                    <tr key={row._id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4 whitespace-nowrap">
                        <p className="text-sm font-bold text-slate-900">{row.orderNumber}</p>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                          {row.status} • {row.paymentMethod}
                        </span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <p className="text-sm font-semibold text-slate-800">{row.customerName}</p>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          row.buyerSegment === 'B2B' ? 'bg-purple-50 text-purple-700' : 'bg-blue-50 text-blue-700'
                        }`}>
                          {row.buyerSegment}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-xs font-semibold text-slate-700 whitespace-nowrap">
                        {row.sellerName}
                      </td>
                      <td className="px-4 py-4 text-right text-sm font-semibold text-slate-900 whitespace-nowrap">
                        ₹{row.orderSubtotal.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-4 text-center whitespace-nowrap">
                        <span className="px-2.5 py-1 rounded-full bg-teal-50 text-teal-700 text-xs font-semibold">
                          {row.commissionRate}%
                        </span>
                      </td>
                      <td className="px-4 py-4 text-right text-sm font-bold text-emerald-600 whitespace-nowrap">
                        ₹{row.adminEarning.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-4 text-right text-sm font-medium text-slate-600 whitespace-nowrap">
                        ₹{row.sellerShare.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-500 whitespace-nowrap">
                        {formatDate(row.createdAt)}
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => navigate(`/admin/orders/${row._id}`)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          View <LuExternalLink size={12} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : activeSection.includes('subscriptions') ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50/70 border-b border-slate-100">
                  <tr>
                    <th className="px-5 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Type</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Plan</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Subscriber</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Payment ID</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Status</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Validity</th>
                    <th className="px-5 py-4 text-[11px] font-semibold text-slate-500 uppercase text-right whitespace-nowrap">Earning</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedRows.map((sub) => (
                    <tr key={`${sub.type}-${sub._id}`} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          sub.type === 'B2B' ? 'bg-purple-50 text-purple-700' : 'bg-amber-50 text-amber-700'
                        }`}>
                          {sub.type}
                        </span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <p className="text-sm font-bold text-slate-900">{sub.planName}</p>
                        <p className="text-xs text-slate-500 capitalize">{sub.billingCycle}</p>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <p className="text-sm font-semibold text-slate-800">{sub.userName}</p>
                        <p className="text-xs text-slate-400">{sub.userEmail}</p>
                      </td>
                      <td className="px-4 py-4 text-xs font-mono text-slate-600 whitespace-nowrap">
                        {sub.paymentId || '—'}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${
                          sub.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                        }`}>
                          {sub.status}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-500 whitespace-nowrap">
                        {formatDate(sub.startDate || sub.createdAt)} → {formatDate(sub.endDate)}
                      </td>
                      <td className="px-5 py-4 text-right text-sm font-bold text-emerald-600 whitespace-nowrap">
                        ₹{sub.price.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : activeSection === 'ads' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50/70 border-b border-slate-100">
                  <tr>
                    <th className="px-5 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Seller</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Ad Plan</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Payment</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Status</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Date</th>
                    <th className="px-5 py-4 text-[11px] font-semibold text-slate-500 uppercase text-right whitespace-nowrap">Earning</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedRows.map((ad) => (
                    <tr key={ad._id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4 text-sm font-bold text-slate-900 whitespace-nowrap">{ad.sellerName}</td>
                      <td className="px-4 py-4 text-sm font-medium text-slate-700 whitespace-nowrap">{ad.planName}</td>
                      <td className="px-4 py-4 text-xs text-slate-600 whitespace-nowrap">{ad.paymentMethod}</td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
                          {ad.status}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-500 whitespace-nowrap">{formatDate(ad.createdAt)}</td>
                      <td className="px-5 py-4 text-right text-sm font-bold text-emerald-600 whitespace-nowrap">
                        ₹{ad.amountPaid.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50/70 border-b border-slate-100">
                  <tr>
                    <th className="px-5 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Source</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Reference</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Party</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Details</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Status</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Date</th>
                    <th className="px-5 py-4 text-[11px] font-semibold text-slate-500 uppercase text-right whitespace-nowrap">Admin Earning</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedRows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                          {row.source}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-sm font-bold text-slate-900 whitespace-nowrap">{row.reference}</td>
                      <td className="px-4 py-4 text-xs font-medium text-slate-700 whitespace-nowrap">{row.party}</td>
                      <td className="px-4 py-4 text-xs text-slate-500 whitespace-nowrap">{row.meta}</td>
                      <td className="px-4 py-4 text-xs font-semibold text-slate-600 capitalize whitespace-nowrap">{row.status}</td>
                      <td className="px-4 py-4 text-xs text-slate-500 whitespace-nowrap">{formatDate(row.date)}</td>
                      <td className="px-5 py-4 text-right text-sm font-bold text-emerald-600 whitespace-nowrap">
                        ₹{Number(row.amount || 0).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pagination {...paginationProps} />
        </div>
      </div>
    </PageWrapper>
  );
};

export default AdminEarningsPage;
