import React, { useState, useEffect } from 'react';
import PageWrapper from '../components/PageWrapper';
import StatCard from '../components/StatCard';
import {
  TrendingUp,
  ShoppingCart,
  IndianRupee,
  BarChart3,
  RefreshCw,
  Download,
  ArrowRight,
  Package,
} from 'lucide-react';
import api from '../../../shared/utils/api';
import { useNavigate } from 'react-router-dom';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { toast } from 'react-hot-toast';
import Pagination, { usePagination } from '../../../shared/components/Pagination';

const SalesAnalytics = () => {
  const [timeRange, setTimeRange] = useState('monthly');
  const [analytics, setAnalytics] = useState({
    stats: {
      totalRevenue: 0,
      periodRevenue: 0,
      totalOrders: 0,
      pendingOrders: 0,
      completedOrders: 0,
      walletBalance: 0,
    },
    revenueTrends: [],
    topProducts: [],
  });
  const [loading, setLoading] = useState(true);
  const [productSearch, setProductSearch] = useState('');
  const [productSort, setProductSort] = useState('units'); // units | revenue
  const navigate = useNavigate();

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      const { data } = await api.get(`/seller/analytics?timeRange=${timeRange}`);
      if (data?.success && data?.data) {
        setAnalytics(data.data);
      }
    } catch (err) {
      console.error('Failed to fetch sales analytics:', err);
      toast.error('Failed to load sales analytics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [timeRange]);

  const { stats, revenueTrends = [], topProducts = [] } = analytics;
  const filteredTopProducts = React.useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return [...topProducts]
      .filter((p) => !q || String(p.name || '').toLowerCase().includes(q))
      .sort((a, b) =>
        productSort === 'revenue'
          ? Number(b.totalRevenue || 0) - Number(a.totalRevenue || 0)
          : Number(b.totalQuantity || 0) - Number(a.totalQuantity || 0)
      );
  }, [topProducts, productSearch, productSort]);

  const { pageItems: pagedTopProducts, paginationProps: pagerTopProducts } = usePagination(
    filteredTopProducts,
    10,
    `${timeRange}-${productSearch}-${productSort}`
  );
  const avgOrderValue =
    stats.totalOrders > 0 ? Math.round((stats.periodRevenue || 0) / stats.totalOrders) : 0;

  const trendSparkline = revenueTrends.map((t) => ({ value: Number(t.revenue || 0) }));
  const orderSparkline = revenueTrends.map((t) => ({ value: Number(t.orders || 0) }));

  const exportToExcel = async () => {
    if (!revenueTrends.length) {
      toast.error('No trend data to export');
      return;
    }
    try {
      const XLSX = await import('xlsx');
      const rows = revenueTrends.map((item) => ({
        Period: item.date,
        'Revenue (INR)': item.revenue,
        Orders: item.orders || 0,
      }));
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Sales Analytics');
      XLSX.writeFile(wb, `Seller_Sales_Analytics_${timeRange}.xlsx`);
      toast.success('Sales analytics exported!');
    } catch (err) {
      console.error('Export failed:', err);
      toast.error('Failed to export analytics');
    }
  };

  return (
    <PageWrapper>
      <div className="w-full space-y-6 pb-10">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-seller-primary">
              Dashboard • Sales Analytics
            </p>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">Sales Analytics</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Track revenue velocity, order volume, and top-performing products.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 outline-none focus:border-seller-primary"
            >
              <option value="daily">Today</option>
              <option value="weekly">Last 7 Days</option>
              <option value="monthly">This Month</option>
              <option value="yearly">This Year</option>
            </select>
            <button
              onClick={fetchAnalytics}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
            <button
              onClick={exportToExcel}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-seller-primary text-white text-xs font-semibold hover:bg-seller-dark transition-colors shadow-sm"
            >
              <Download size={14} />
              Export
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          <StatCard
            icon={IndianRupee}
            label="Total Lifetime Revenue"
            value={`₹${Number(stats.totalRevenue || 0).toLocaleString('en-IN')}`}
            data={trendSparkline.length ? trendSparkline : undefined}
          />
          <StatCard
            icon={TrendingUp}
            label="Period Revenue"
            value={`₹${Number(stats.periodRevenue || 0).toLocaleString('en-IN')}`}
            data={trendSparkline.length ? trendSparkline : undefined}
          />
          <StatCard
            icon={ShoppingCart}
            label="Period Orders"
            value={String(stats.totalOrders || 0)}
            data={orderSparkline.length ? orderSparkline : undefined}
            onClick={() => navigate('/seller/orders')}
            linkLabel="View Orders"
          />
          <StatCard
            icon={BarChart3}
            label="Avg Order Value"
            value={`₹${avgOrderValue.toLocaleString('en-IN')}`}
          />
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
            <div className="mb-4">
              <h3 className="text-base font-semibold text-slate-900">Revenue Trend</h3>
              <p className="text-xs text-slate-500">Sales revenue across selected period</p>
            </div>
            <div className="h-72">
              {revenueTrends.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 400, height: 260 }}>
                  <AreaChart data={revenueTrends}>
                    <defs>
                      <linearGradient id="salesAnalyticsRev" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0f766e" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#0f766e" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => `₹${v}`} />
                    <Tooltip formatter={(val) => [`₹${Number(val).toLocaleString('en-IN')}`, 'Revenue']} />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="#0f766e"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#salesAnalyticsRev)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-sm text-slate-400">
                  {loading ? 'Loading revenue chart...' : 'No sales recorded for this period.'}
                </div>
              )}
            </div>
          </div>

          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
            <div className="mb-4">
              <h3 className="text-base font-semibold text-slate-900">Order Volume</h3>
              <p className="text-xs text-slate-500">Number of orders placed per interval</p>
            </div>
            <div className="h-72">
              {revenueTrends.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 400, height: 260 }}>
                  <BarChart data={revenueTrends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip formatter={(val) => [val, 'Orders']} />
                    <Bar dataKey="orders" fill="#189D91" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-sm text-slate-400">
                  {loading ? 'Loading order volume...' : 'No orders recorded for this period.'}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Top Selling Products */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Top Selling Products</h3>
              <p className="text-xs text-slate-500">Ranked by units sold or revenue in this period</p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                placeholder="Search product..."
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 outline-none focus:border-seller-primary"
              />
              <select
                value={productSort}
                onChange={(e) => setProductSort(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-none focus:border-seller-primary"
              >
                <option value="units">Sort: Units Sold</option>
                <option value="revenue">Sort: Revenue</option>
              </select>
              <button
                onClick={() => navigate('/seller/my-products')}
                className="text-xs font-semibold text-seller-primary hover:underline inline-flex items-center gap-1"
              >
                All Products <ArrowRight size={14} />
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50/70">
                <tr>
                  <th className="px-6 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Product</th>
                  <th className="px-6 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider text-center">Units Sold</th>
                  <th className="px-6 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedTopProducts.length > 0 ? (
                  pagedTopProducts.map((product) => (
                    <tr key={product._id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          {product.image ? (
                            <img
                              src={product.image}
                              alt={product.name}
                              className="w-11 h-11 rounded-xl object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                              <Package size={18} />
                            </div>
                          )}
                          <span className="text-sm font-semibold text-slate-900">{product.name}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-center text-sm font-semibold text-slate-700">
                        {product.totalQuantity}
                      </td>
                      <td className="px-6 py-4 text-right text-sm font-bold text-slate-900">
                        ₹{Number(product.totalRevenue || 0).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="px-6 py-10 text-center text-sm text-slate-400">
                      {loading ? 'Loading top products...' : 'No products sold in this period.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <Pagination {...pagerTopProducts} />
        </div>
      </div>
    </PageWrapper>
  );
};

export default SalesAnalytics;
