import React, { useState, useEffect } from 'react';
import PageWrapper from '../components/PageWrapper';
import StatCard from '../components/StatCard';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  Award,
  RefreshCw,
  ArrowUpRight,
  PackageCheck,
} from 'lucide-react';
import api from '../../../shared/utils/api';
import { useNavigate } from 'react-router-dom';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { toast } from 'react-hot-toast';

const BusinessPerformance = () => {
  const [analytics, setAnalytics] = useState({
    stats: {
      totalRevenue: 0,
      periodRevenue: 0,
      totalOrders: 0,
      pendingOrders: 0,
      completedOrders: 0,
      walletBalance: 0,
    },
    lowStockProducts: [],
  });
  const [accountSummary, setAccountSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const fetchData = async () => {
    try {
      setLoading(true);
      const [analyticsRes, summaryRes] = await Promise.allSettled([
        api.get('/seller/analytics?timeRange=monthly'),
        api.get('/seller/account-summary'),
      ]);
      if (analyticsRes.status === 'fulfilled' && analyticsRes.value?.data?.success) {
        setAnalytics(analyticsRes.value.data.data);
      }
      if (summaryRes.status === 'fulfilled' && summaryRes.value?.data?.success) {
        setAccountSummary(summaryRes.value.data.data);
      }
    } catch (err) {
      console.error('Failed to fetch business performance:', err);
      toast.error('Failed to load business performance');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const { stats, lowStockProducts = [] } = analytics;
  const totalOrders = stats.totalOrders || 0;
  const completedOrders = stats.completedOrders || 0;
  const pendingOrders = stats.pendingOrders || 0;
  const cancelledOrders = Math.max(0, totalOrders - completedOrders - pendingOrders);
  const fulfillmentRate = totalOrders > 0 ? Math.round((completedOrders / totalOrders) * 100) : 100;

  const pieData =
    totalOrders > 0
      ? [
          { name: 'Completed', value: completedOrders, color: '#10B981' },
          { name: 'Pending', value: pendingOrders, color: '#F59E0B' },
          { name: 'Cancelled / Other', value: cancelledOrders, color: '#EF4444' },
        ].filter((d) => d.value > 0)
      : [{ name: 'No Orders', value: 1, color: '#E2E8F0' }];

  const netEarnings =
    accountSummary?.netEarnings ??
    accountSummary?.totalEarnings ??
    stats.walletBalance ??
    0;

  return (
    <PageWrapper>
      <div className="w-full space-y-6 pb-10">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-seller-primary">
              Dashboard • Business Performance
            </p>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">Business Performance</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Monitor order fulfillment health, operational efficiency, and inventory readiness.
            </p>
          </div>
          <button
            onClick={fetchData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors self-start sm:self-auto"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          <StatCard
            icon={Award}
            label="Fulfillment Rate"
            value={`${fulfillmentRate}%`}
          />
          <StatCard
            icon={CheckCircle2}
            label="Completed Orders"
            value={String(completedOrders)}
            onClick={() => navigate('/seller/orders')}
            linkLabel="View Orders"
          />
          <StatCard
            icon={Clock}
            label="Pending / Processing"
            value={String(pendingOrders)}
            onClick={() => navigate('/seller/orders')}
            linkLabel="Process Now"
          />
          <StatCard
            icon={PackageCheck}
            label="Net Store Balance"
            value={`₹${Number(netEarnings || 0).toLocaleString('en-IN')}`}
            onClick={() => navigate('/seller/account')}
            linkLabel="Account & P&L"
          />
        </div>

        {/* Performance Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Order Distribution */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col">
            <div className="mb-4">
              <h3 className="text-base font-semibold text-slate-900">Order Fulfillment Mix</h3>
              <p className="text-xs text-slate-500">Breakdown of orders this month</p>
            </div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 224 }}>
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={82}
                    paddingAngle={4}
                  >
                    {pieData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
              {[
                { label: 'Completed', value: completedOrders, dot: 'bg-emerald-500' },
                { label: 'Pending / Processing', value: pendingOrders, dot: 'bg-amber-500' },
                { label: 'Cancelled / Other', value: cancelledOrders, dot: 'bg-rose-500' },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 text-slate-600 font-medium">
                    <span className={`w-2.5 h-2.5 rounded-full ${row.dot}`} />
                    {row.label}
                  </span>
                  <span className="font-bold text-slate-900">{row.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Low Stock Alerts */}
          <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Inventory Health & Low Stock</h3>
                <p className="text-xs text-slate-500">Products with fewer than 5 units remaining</p>
              </div>
              <button
                onClick={() => navigate('/seller/product/stock')}
                className="px-3.5 py-2 rounded-xl bg-seller-primary text-white text-xs font-semibold hover:bg-seller-dark transition-colors"
              >
                Manage Stock
              </button>
            </div>
            <div className="divide-y divide-slate-100 flex-1">
              {lowStockProducts.length === 0 ? (
                <div className="p-12 text-center flex flex-col items-center gap-3">
                  <div className="w-14 h-14 bg-emerald-50 rounded-full flex items-center justify-center text-emerald-500">
                    <CheckCircle2 size={28} />
                  </div>
                  <p className="text-sm font-semibold text-slate-900">Inventory is healthy</p>
                  <p className="text-xs text-slate-500">No products are critically low on stock.</p>
                </div>
              ) : (
                lowStockProducts.map((product) => (
                  <div
                    key={product._id}
                    className="px-6 py-4 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={product.image}
                        alt={product.name}
                        className="w-11 h-11 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{product.name}</p>
                        <p className="text-xs text-red-600 font-semibold flex items-center gap-1 mt-0.5">
                          <AlertTriangle size={12} />
                          {product.countInStock} units remaining
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => navigate('/seller/product/stock')}
                      className="p-2 rounded-lg text-slate-400 hover:text-seller-primary hover:bg-seller-light/30 transition-colors"
                      aria-label="Restock product"
                    >
                      <ArrowUpRight size={18} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </PageWrapper>
  );
};

export default BusinessPerformance;
