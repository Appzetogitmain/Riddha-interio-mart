import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import PageWrapper from '../components/PageWrapper';
import api from '../../../shared/utils/api';
import toast from 'react-hot-toast';
import {
  LuArrowLeft, LuStore, LuMail, LuPhone, LuMapPin, LuPackage,
  LuShoppingBag, LuRotateCcw, LuWallet, LuCreditCard, LuTrendingUp,
  LuCalendar, LuDownload, LuTriangleAlert, LuCircleCheck, LuClock, LuFileText
} from 'react-icons/lu';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend
} from 'recharts';

const MONTHS = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' }
];

const fmtCurrency = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const SellerAccountPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const now = new Date();
  const [period, setPeriod] = useState('all'); // 'all' | 'monthly' | 'yearly' | 'custom'
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'products' | 'orders' | 'returns' | 'wallet' | 'payouts'
  const [stockFilter, setStockFilter] = useState('all'); // 'all' | 'in' | 'low' | 'out'
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);

  const years = Array.from({ length: 5 }, (_, i) => now.getFullYear() - i);

  const fetchAccount = useCallback(async () => {
    try {
      setLoading(true);
      const params = { period, month, year };
      if (period === 'custom') {
        if (fromDate) params.fromDate = fromDate;
        if (toDate) params.toDate = toDate;
      }
      const res = await api.get(`/auth/admin/sellers/${id}/account`, { params });
      if (res.data?.success) {
        setData(res.data.data);
      }
    } catch (err) {
      console.error('Failed to fetch seller account:', err);
      toast.error(err.response?.data?.error || 'Failed to load seller account');
    } finally {
      setLoading(false);
    }
  }, [id, period, month, year, fromDate, toDate]);

  useEffect(() => {
    fetchAccount();
  }, [fetchAccount]);

  const handleExportCsv = () => {
    if (!data) return;
    const rows = [
      ['Metric', 'Value'],
      ['Seller Shop', data.seller?.shopName || ''],
      ['Owner', data.seller?.fullName || ''],
      ['Email', data.seller?.email || ''],
      ['Phone', data.seller?.phone || ''],
      ['Period', period],
      ['Total Orders', data.summary?.totalOrders || 0],
      ['Delivered Orders', data.summary?.deliveredOrders || 0],
      ['Return Orders', data.summary?.returnOrders || 0],
      ['Gross Sales', data.summary?.grossSales || 0],
      ['Admin Commission', data.summary?.adminCommission || 0],
      ['Net Seller Earnings', data.summary?.netEarnings || 0],
      ['Paid By Admin', data.summary?.paidByAdmin || 0],
      ['Pending Payouts', data.summary?.pendingPayout || 0],
      ['Wallet Withdrawable', data.wallet?.withdrawableBalance || 0],
      ['Wallet Pending Escrow', data.wallet?.pendingBalance || 0]
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `seller-account-${(data.seller?.shopName || id).replace(/\s+/g, '-').toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading && !data) {
    return (
      <PageWrapper>
        <div className="py-28 flex flex-col items-center justify-center gap-3">
          <div className="w-9 h-9 border-2 border-slate-200 border-t-[#189D91] rounded-full animate-spin" />
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Loading seller account...</p>
        </div>
      </PageWrapper>
    );
  }

  if (!data?.seller) {
    return (
      <PageWrapper>
        <div className="py-24 text-center space-y-4">
          <p className="text-base font-bold text-slate-800">Seller account not found</p>
          <button
            onClick={() => navigate('/admin/sellers')}
            className="px-4 py-2 rounded-xl bg-[#189D91] text-white text-xs font-bold cursor-pointer"
          >
            Back to Sellers
          </button>
        </div>
      </PageWrapper>
    );
  }

  const { seller, wallet, summary, products = [], bestSellingProducts = [], orders = [], returns = [], issues = [], payouts = [], chartData = [], totalProducts = 0 } = data;
  const filteredSellerProducts = products.filter((p) => {
    const qty = Number(p.countInStock || 0);
    if (stockFilter === 'in') return qty > 10;
    if (stockFilter === 'low') return qty > 0 && qty <= 10;
    if (stockFilter === 'out') return qty === 0;
    return true;
  });

  return (
    <PageWrapper>
      <div className="w-full space-y-6 pb-16">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('/admin/sellers')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
          >
            <LuArrowLeft size={15} className="text-[#189D91]" />
            Back to Sellers
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#189D91] hover:bg-[#14847a] text-white text-xs font-bold shadow-sm cursor-pointer"
          >
            <LuDownload size={15} />
            Export Statement (CSV)
          </button>
        </div>

        {/* Seller Profile Header Card */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-2xl bg-teal-50 border border-teal-100 text-[#189D91] flex items-center justify-center shrink-0">
                <LuStore size={26} />
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-base sm:text-lg font-bold text-slate-900">
                    Seller Account: {seller.shopName || seller.fullName || 'Seller Store'}
                    {seller.shopName && seller.fullName ? (
                      <span className="text-slate-500 font-medium text-xs sm:text-sm ml-1.5">({seller.fullName})</span>
                    ) : null}
                  </h1>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                    seller.status === 'active' || seller.status === 'approved'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : seller.status === 'suspended'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}>
                    {seller.status || 'Active'}
                  </span>
                  {seller.verificationStatus && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize bg-blue-50 text-blue-700 border border-blue-200">
                      {seller.verificationStatus}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 pt-1">
                  <span className="inline-flex items-center gap-1"><LuMail size={13} /> {seller.email}</span>
                  <span className="inline-flex items-center gap-1"><LuPhone size={13} /> {seller.phone || 'N/A'}</span>
                  <span className="inline-flex items-center gap-1"><LuMapPin size={13} /> {seller.shopAddress || 'N/A'}</span>
                  <span className="inline-flex items-center gap-1"><LuPackage size={13} /> {totalProducts} Products</span>
                  <span className="inline-flex items-center gap-1"><LuCalendar size={13} /> Joined {fmtDate(seller.createdAt)}</span>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500 pt-1">
                  {seller.gstNumber && <span>GST: <strong className="text-slate-700">{seller.gstNumber}</strong></span>}
                  {seller.panNumber && <span>PAN: <strong className="text-slate-700">{seller.panNumber}</strong></span>}
                  {seller.bankDetails?.bankName && (
                    <span>
                      Bank: <strong className="text-slate-700">{seller.bankDetails.bankName}</strong>
                      {seller.bankDetails.accountNumber ? ` (${seller.bankDetails.accountNumber})` : ''}
                      {seller.bankDetails.ifscCode ? ` · IFSC: ${seller.bankDetails.ifscCode}` : ''}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Wallet Quick Box */}
            <div className="grid grid-cols-3 gap-3 bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 shrink-0">
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-400">Wallet Balance</p>
                <p className="text-sm font-black text-emerald-700 mt-0.5">{fmtCurrency(wallet?.withdrawableBalance)}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-400">Pending Escrow</p>
                <p className="text-sm font-black text-amber-600 mt-0.5">{fmtCurrency(wallet?.pendingBalance)}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-400">Lifetime Earned</p>
                <p className="text-sm font-black text-slate-900 mt-0.5">{fmtCurrency(wallet?.totalEarnings)}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Business Period Filter Bar */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-600 inline-flex items-center gap-1.5 mr-1">
              <LuCalendar size={14} className="text-[#189D91]" /> Business Period:
            </span>
            {[
              { id: 'all', label: 'All Time' },
              { id: 'monthly', label: 'Monthly' },
              { id: 'yearly', label: 'Yearly' },
              { id: 'custom', label: 'Custom Range' }
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  period === p.id
                    ? 'bg-[#189D91] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {period === 'monthly' && (
              <>
                <select
                  value={month}
                  onChange={(e) => setMonth(Number(e.target.value))}
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700"
                >
                  {MONTHS.map((m) => (
                    <option key={m.value} value={m.value}>{m.label}</option>
                  ))}
                </select>
                <select
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700"
                >
                  {years.map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
              </>
            )}
            {period === 'yearly' && (
              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            )}
            {period === 'custom' && (
              <>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700"
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700"
                />
              </>
            )}
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-slate-400">Total Orders</span>
              <LuShoppingBag className="text-[#189D91]" size={18} />
            </div>
            <p className="text-2xl font-black text-slate-900">{summary.totalOrders}</p>
            <p className="text-[11px] text-slate-500">
              {summary.deliveredOrders} Delivered · {summary.inProgressOrders} Active · {summary.cancelledOrders} Cancelled
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-slate-400">Return Orders & Issues</span>
              <LuRotateCcw className="text-rose-500" size={18} />
            </div>
            <p className="text-2xl font-black text-rose-600">{summary.returnOrders}</p>
            <p className="text-[11px] text-slate-500">
              Return Rate: {summary.returnRate}% · Refunds: {fmtCurrency(summary.totalRefundAmount)} · {summary.issuesCount} Issues
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-slate-400">Business & Net Earnings</span>
              <LuTrendingUp className="text-emerald-600" size={18} />
            </div>
            <p className="text-2xl font-black text-slate-900">{fmtCurrency(summary.netEarnings)}</p>
            <p className="text-[11px] text-slate-500">
              Gross: {fmtCurrency(summary.grossSales)} · Commission: {fmtCurrency(summary.adminCommission)}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-slate-400">Paid by Admin</span>
              <LuCreditCard className="text-blue-600" size={18} />
            </div>
            <p className="text-2xl font-black text-blue-700">{fmtCurrency(summary.paidByAdmin)}</p>
            <p className="text-[11px] text-slate-500">
              Pending Requests: {fmtCurrency(summary.pendingPayout)}
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          {[
            { id: 'overview', label: 'Business Chart & Summary', icon: LuTrendingUp },
            { id: 'products', label: `Products & Stock (${products.length})`, icon: LuPackage },
            { id: 'orders', label: `Orders (${orders.length})`, icon: LuShoppingBag },
            { id: 'returns', label: `Returns & Problems (${returns.length + issues.length})`, icon: LuTriangleAlert },
            { id: 'wallet', label: `Wallet Ledger (${wallet?.transactions?.length || 0})`, icon: LuWallet },
            { id: 'payouts', label: `Admin Payouts (${payouts.length})`, icon: LuCreditCard }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                activeTab === t.id
                  ? 'bg-[#189D91] text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <t.icon size={14} />
              {t.label}
            </button>
          ))}
        </div>

        {/* TAB 1: BUSINESS CHART & SUMMARY */}
        {activeTab === 'overview' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {period === 'monthly' ? 'Daily Sales & Payouts' : 'Monthly Sales & Payouts'}
              </h3>
              <p className="text-xs text-slate-500">Compare gross order sales against payouts released by Admin.</p>
            </div>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 400, height: 300 }}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(val) => fmtCurrency(val)} />
                  <Legend />
                  <Bar dataKey="sales" name="Gross Sales (₹)" fill="#189D91" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="payouts" name="Paid by Admin (₹)" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* TAB 1B: PRODUCTS, STOCK & BEST SELLING */}
        {activeTab === 'products' && (
          <div className="space-y-5">
            {/* Best Selling Products */}
            {bestSellingProducts.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <h3 className="text-sm font-bold text-slate-900">Best Selling Products ({bestSellingProducts.length})</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {bestSellingProducts.map((p, idx) => (
                    <div key={p._id || idx} className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50 flex items-center gap-3">
                      <img
                        src={p.images?.[0] || 'https://via.placeholder.com/80'}
                        alt={p.name}
                        className="w-12 h-12 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-900 truncate">{p.name}</p>
                        <p className="text-[11px] text-slate-500">
                          Sold: <strong className="text-[#189D91]">{p.unitsSold}</strong> · Revenue: <strong className="text-slate-800">{fmtCurrency(p.revenue)}</strong>
                        </p>
                        <p className="text-[10px] text-slate-400">Stock: {p.countInStock || 0}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* All Seller Products & Stock Levels */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
                <h3 className="text-sm font-bold text-slate-900">All Seller Products &amp; Stock ({filteredSellerProducts.length})</h3>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'all', label: `All (${products.length})` },
                    { id: 'in', label: `In Stock (${summary.inStockProducts || 0})` },
                    { id: 'low', label: `Low Stock (${summary.lowStockProducts || 0})` },
                    { id: 'out', label: `Out of Stock (${summary.outOfStockProducts || 0})` }
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setStockFilter(f.id)}
                      className={`px-3 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                        stockFilter === f.id
                          ? 'bg-[#189D91] text-white'
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredSellerProducts.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500">No products match this stock filter.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Product</th>
                        <th className="px-4 py-3">SKU</th>
                        <th className="px-4 py-3">Category / Brand</th>
                        <th className="px-4 py-3 text-right">Price</th>
                        <th className="px-4 py-3 text-center">Stock</th>
                        <th className="px-4 py-3 text-center">Units Sold</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredSellerProducts.map((p) => {
                        const qty = Number(p.countInStock || 0);
                        return (
                          <tr key={p._id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2.5">
                                <img
                                  src={p.images?.[0] || 'https://via.placeholder.com/60'}
                                  alt={p.name}
                                  className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
                                />
                                <span className="font-bold text-slate-800 max-w-[220px] truncate">{p.name}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono text-[11px] text-slate-500">{p.sku || '—'}</td>
                            <td className="px-4 py-3 text-slate-600">
                              {p.category?.name || '—'} {p.brand?.name ? `· ${p.brand.name}` : ''}
                            </td>
                            <td className="px-4 py-3 text-right font-bold text-slate-900">{fmtCurrency(p.sellerPrice || p.price)}</td>
                            <td className="px-4 py-3 text-center">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                qty === 0
                                  ? 'bg-rose-50 text-rose-700'
                                  : qty <= 10
                                    ? 'bg-amber-50 text-amber-700'
                                    : 'bg-emerald-50 text-emerald-700'
                              }`}>
                                {qty === 0 ? 'Out of Stock' : `${qty} left`}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-center font-bold text-slate-800">{p.unitsSold || 0}</td>
                            <td className="px-4 py-3">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700 capitalize">
                                {p.approvalStatus || 'approved'}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: ORDERS */}
        {activeTab === 'orders' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
            {orders.length === 0 ? (
              <div className="py-16 text-center text-xs text-slate-500">No orders found for this period.</div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Order ID</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Items</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-right">Net Earning</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map((o) => {
                    const itemsBase = Number(o.itemsPrice || o.totalPrice || 0);
                    const comm = o.adminCommission != null ? Number(o.adminCommission) : Math.round(itemsBase * 0.1 * 100) / 100;
                    const net = o.sellerNetEarnings != null ? Number(o.sellerNetEarnings) : Math.max(0, itemsBase - comm);
                    return (
                      <tr key={o._id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-bold text-slate-800">
                          #{o.orderNumber || o._id.slice(-6).toUpperCase()}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{o.user?.fullName || 'Guest'}</td>
                        <td className="px-4 py-3 text-slate-600 max-w-[240px] truncate">
                          {(o.orderItems || []).map((i) => `${i.name} (x${i.quantity})`).join(', ')}
                        </td>
                        <td className="px-4 py-3 text-slate-500">{fmtDate(o.createdAt)}</td>
                        <td className="px-4 py-3">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                            {o.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-slate-900">{fmtCurrency(o.totalPrice)}</td>
                        <td className="px-4 py-3 text-right font-bold text-emerald-700">
                          {o.status === 'Cancelled' ? '₹0' : fmtCurrency(net)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* TAB 3: RETURNS & PROBLEMS */}
        {activeTab === 'returns' && (
          <div className="space-y-5">
            {/* Return Orders & Return Messages */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/60">
                <h3 className="text-sm font-bold text-slate-900">Return Orders &amp; Customer Return Messages ({returns.length})</h3>
              </div>
              {returns.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500">No return orders in this period.</div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {returns.map((r) => (
                    <div key={r._id} className="p-4 sm:p-5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">
                            Order #{r.order?.orderNumber || String(r.order?._id || r.order || '').slice(-6).toUpperCase()}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            {r.reason}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                            {r.status}
                          </span>
                        </div>
                        <div className="text-xs font-bold text-slate-700">
                          Refund: {fmtCurrency(r.refundAmount)} · {fmtDate(r.createdAt)}
                        </div>
                      </div>
                      <p className="text-xs font-semibold text-slate-800">
                        Product: {r.product?.name || 'Product'} · Customer: {r.user?.fullName || 'Customer'} ({r.user?.phone || r.user?.email || '—'})
                      </p>
                      <div className="p-3 rounded-xl bg-rose-50/50 border border-rose-100 text-xs text-slate-700">
                        <span className="font-bold text-rose-700">Return Problem Message: </span>
                        {r.description}
                      </div>
                      {(r.sellerComment || r.adminComment) && (
                        <div className="flex flex-wrap gap-3 text-[11px] text-slate-600">
                          {r.sellerComment && <span><strong>Seller Note:</strong> {r.sellerComment}</span>}
                          {r.adminComment && <span><strong>Admin Note:</strong> {r.adminComment}</span>}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Delivery / Order Problem Reports */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/60">
                <h3 className="text-sm font-bold text-slate-900">Order &amp; Delivery Problem Reports ({issues.length})</h3>
              </div>
              {issues.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500">No delivery/order problem reports in this period.</div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {issues.map((iss) => (
                    <div key={iss._id} className="p-4 sm:p-5 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">
                            Order #{iss.orderId?.orderNumber || String(iss.orderId?._id || '').slice(-6).toUpperCase()}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 uppercase">
                            {String(iss.issueType || '').replace(/_/g, ' ')}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 uppercase">
                            {iss.status}
                          </span>
                        </div>
                        <span className="text-xs text-slate-500">{fmtDate(iss.createdAt)}</span>
                      </div>
                      <p className="text-xs text-slate-700">{iss.description}</p>
                      {iss.resolutionNotes && (
                        <p className="text-[11px] text-emerald-700 font-semibold">Resolution: {iss.resolutionNotes}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: WALLET LEDGER */}
        {activeTab === 'wallet' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
            {(wallet?.transactions || []).length === 0 ? (
              <div className="py-16 text-center text-xs text-slate-500">No wallet transactions in this period.</div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3 text-right">Balance After</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {wallet.transactions.map((tx, idx) => (
                    <tr key={tx._id || idx} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-slate-500">{fmtDate(tx.createdAt)}</td>
                      <td className="px-4 py-3 font-bold text-slate-800 uppercase text-[10px]">{tx.type}</td>
                      <td className="px-4 py-3 text-slate-600">{tx.description}</td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 uppercase">
                          {tx.status}
                        </span>
                      </td>
                      <td className={`px-4 py-3 text-right font-bold ${tx.amount >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                        {fmtCurrency(tx.amount)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-700">{fmtCurrency(tx.balanceAfter)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* TAB 5: ADMIN PAYOUTS */}
        {activeTab === 'payouts' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
            {payouts.length === 0 ? (
              <div className="py-16 text-center text-xs text-slate-500">No payouts recorded for this period.</div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">UTR / Reference</th>
                    <th className="px-4 py-3">Bank Details</th>
                    <th className="px-4 py-3">Admin Notes</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payouts.map((p) => (
                    <tr key={p._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-slate-500">{fmtDate(p.createdAt)}</td>
                      <td className="px-4 py-3 font-mono font-bold text-slate-800">{p.transactionReference || '—'}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {p.bankDetails?.bankName
                          ? `${p.bankDetails.bankName} (${p.bankDetails.accountNumber || '—'})`
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-slate-500">{p.adminNotes || '—'}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          p.status === 'completed'
                            ? 'bg-emerald-50 text-emerald-700'
                            : p.status === 'rejected'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-amber-50 text-amber-700'
                        }`}>
                          {p.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-black text-slate-900">{fmtCurrency(p.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </PageWrapper>
  );
};

export default SellerAccountPage;
