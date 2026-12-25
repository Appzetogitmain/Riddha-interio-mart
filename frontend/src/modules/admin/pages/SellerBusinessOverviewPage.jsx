import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PageWrapper from '../components/PageWrapper';
import api from '../../../shared/utils/api';
import toast from 'react-hot-toast';
import {
  LuStore, LuShoppingBag, LuCircleCheck, LuRotateCcw, LuWallet,
  LuCreditCard, LuCalendar, LuDownload, LuTrendingUp, LuTriangleAlert, LuExternalLink
} from 'react-icons/lu';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend
} from 'recharts';

const MONTHS = [
  { value: 1, label: 'January' }, { value: 2, label: 'February' }, { value: 3, label: 'March' },
  { value: 4, label: 'April' }, { value: 5, label: 'May' }, { value: 6, label: 'June' },
  { value: 7, label: 'July' }, { value: 8, label: 'August' }, { value: 9, label: 'September' },
  { value: 10, label: 'October' }, { value: 11, label: 'November' }, { value: 12, label: 'December' }
];

const fmtCurrency = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const SellerBusinessOverviewPage = () => {
  const now = new Date();
  const [sellerId, setSellerId] = useState('all');
  const [period, setPeriod] = useState('all'); // 'all' | 'monthly' | 'yearly' | 'custom'
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [activeTab, setActiveTab] = useState('sellers'); // 'sellers' | 'monthly' | 'yearly' | 'returns'
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);

  const years = Array.from({ length: 5 }, (_, i) => now.getFullYear() - i);

  const fetchOverview = useCallback(async () => {
    try {
      setLoading(true);
      const params = { period, month, year, sellerId };
      if (period === 'custom') {
        if (fromDate) params.fromDate = fromDate;
        if (toDate) params.toDate = toDate;
      }
      const res = await api.get('/auth/admin/sellers/business-overview', { params });
      if (res.data?.success) {
        setData(res.data.data);
      }
    } catch (err) {
      console.error('Failed to load seller business overview:', err);
      toast.error('Failed to load seller business overview');
    } finally {
      setLoading(false);
    }
  }, [period, month, year, fromDate, toDate, sellerId]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const handleExportCsv = () => {
    const rows = data?.sellerSummaries || [];
    if (rows.length === 0) return;
    const headers = [
      'Seller', 'Owner', 'Total Orders', 'Completed Orders', 'Returned Orders',
      'Return Issues', 'Payments Received (INR)', 'Admin Commission (INR)',
      'Net Seller Earnings (INR)', 'Paid By Admin (INR)', 'Pending Payout (INR)', 'Wallet Balance (INR)'
    ];
    const csvRows = rows.map((s) => [
      `"${String(s.shopName || '').replace(/"/g, '""')}"`,
      `"${String(s.fullName || '').replace(/"/g, '""')}"`,
      s.totalOrders,
      s.completedOrders,
      s.returnedOrders,
      s.returnIssuesCount,
      s.grossSales,
      s.adminCommission,
      s.netEarnings,
      s.paidByAdmin,
      s.pendingPayout,
      s.withdrawableBalance,
    ].join(','));
    const csv = [headers.join(','), ...csvRows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `seller-business-overview-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totals = data?.totals || {};
  const sellersList = data?.sellersList || [];
  const sellerSummaries = data?.sellerSummaries || [];
  const monthlyReport = data?.monthlyReport || [];
  const yearlyReport = data?.yearlyReport || [];
  const returnMessages = data?.returnMessages || [];

  return (
    <PageWrapper>
      <div className="w-full space-y-5 pb-14">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <LuStore className="text-[#189D91]" size={22} /> Seller-Wise Business Overview
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Compare seller orders, returns, payments received, admin payouts, monthly/yearly reports, and return issues.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#189D91] hover:bg-[#138278] text-white text-xs font-bold shadow-sm transition-all cursor-pointer w-fit"
          >
            <LuDownload size={14} /> Export Overview (CSV)
          </button>
        </div>

        {/* Filters: Seller + Date Range */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-500">Seller:</span>
            <select
              value={sellerId}
              onChange={(e) => setSellerId(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white min-w-[190px]"
            >
              <option value="all">All Sellers ({sellersList.length})</option>
              {sellersList.map((s) => (
                <option key={s._id} value={s._id}>{s.label}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
            <LuCalendar size={14} className="text-[#189D91]" />
            <span>Period:</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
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
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  period === p.id
                    ? 'bg-[#189D91] text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {period === 'monthly' && (
            <div className="flex items-center gap-2">
              <select
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
              >
                {MONTHS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
              >
                {years.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
          )}

          {period === 'yearly' && (
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
            >
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          )}

          {period === 'custom' && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
              />
            </div>
          )}
        </div>

        {/* Top Financial & Operational Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold text-slate-400 uppercase">
              <span>Orders Received</span>
              <LuShoppingBag className="text-[#189D91]" size={15} />
            </div>
            <p className="text-2xl font-extrabold text-slate-900 mt-1.5">{totals.totalOrders || 0}</p>
            <p className="text-[11px] text-slate-500 mt-1">
              {totals.completedOrders || 0} Completed · {totals.returnedOrders || 0} Returned
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold text-slate-400 uppercase">
              <span>Payments Received</span>
              <LuTrendingUp className="text-emerald-600" size={15} />
            </div>
            <p className="text-2xl font-extrabold text-slate-900 mt-1.5">{fmtCurrency(totals.grossSales)}</p>
            <p className="text-[11px] text-slate-500 mt-1">
              Commission: {fmtCurrency(totals.adminCommission)}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold text-slate-400 uppercase">
              <span>Net Seller Earnings</span>
              <LuWallet className="text-[#189D91]" size={15} />
            </div>
            <p className="text-2xl font-extrabold text-[#189D91] mt-1.5">{fmtCurrency(totals.netEarnings)}</p>
            <p className="text-[11px] text-slate-500 mt-1">
              Wallet Bal: {fmtCurrency(totals.withdrawableBalance)}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold text-slate-400 uppercase">
              <span>Paid By Admin</span>
              <LuCreditCard className="text-blue-600" size={15} />
            </div>
            <p className="text-2xl font-extrabold text-blue-600 mt-1.5">{fmtCurrency(totals.paidByAdmin)}</p>
            <p className="text-[11px] text-slate-500 mt-1">
              Pending Payouts: {fmtCurrency(totals.pendingPayout)}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold text-slate-400 uppercase">
              <span>Return Issues</span>
              <LuRotateCcw className="text-rose-500" size={15} />
            </div>
            <p className="text-2xl font-extrabold text-rose-600 mt-1.5">{totals.returnIssuesCount || 0}</p>
            <p className="text-[11px] text-slate-500 mt-1">
              {totals.returnedOrders || 0} Return Requests
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'sellers', label: `Seller Financial Summaries (${sellerSummaries.length})`, icon: LuStore },
            { id: 'monthly', label: `Monthly Report (${year})`, icon: LuCalendar },
            { id: 'yearly', label: `Yearly Report (${yearlyReport.length})`, icon: LuTrendingUp },
            { id: 'returns', label: `Return Messages & Issues (${returnMessages.length})`, icon: LuTriangleAlert },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  activeTab === t.id
                    ? 'bg-[#189D91] text-white border-[#189D91] shadow-sm'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Icon size={14} /> {t.label}
              </button>
            );
          })}
        </div>

        {loading && !data ? (
          <div className="bg-white rounded-2xl border border-slate-200 py-20 text-center text-xs text-slate-400">
            Loading seller-wise business overview...
          </div>
        ) : (
          <>
            {/* Tab 1: Seller-wise Performance & Financial Summary */}
            {activeTab === 'sellers' && (
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Seller</th>
                        <th className="px-4 py-3 text-center">Orders</th>
                        <th className="px-4 py-3 text-center">Completed</th>
                        <th className="px-4 py-3 text-center">Returned</th>
                        <th className="px-4 py-3 text-right">Payments Received</th>
                        <th className="px-4 py-3 text-right">Net Earnings</th>
                        <th className="px-4 py-3 text-right">Commission</th>
                        <th className="px-4 py-3 text-right">Paid By Admin</th>
                        <th className="px-4 py-3 text-right">Wallet / Pending</th>
                        <th className="px-4 py-3 text-right">Account</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sellerSummaries.length === 0 ? (
                        <tr>
                          <td colSpan="10" className="py-12 text-center text-slate-400">No sellers found.</td>
                        </tr>
                      ) : (
                        sellerSummaries.map((s) => (
                          <tr key={s.sellerId} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3">
                              <Link to={`/admin/sellers/${s.sellerId}/account`} className="font-bold text-slate-900 hover:text-[#189D91] hover:underline">
                                {s.shopName}
                              </Link>
                              <p className="text-[10px] text-slate-500">{s.fullName || s.email}</p>
                            </td>
                            <td className="px-4 py-3 text-center font-bold text-slate-900">{s.totalOrders}</td>
                            <td className="px-4 py-3 text-center font-bold text-emerald-700">{s.completedOrders}</td>
                            <td className="px-4 py-3 text-center">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                s.returnedOrders > 0 ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-500'
                              }`}>
                                {s.returnedOrders}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right font-bold text-slate-900">{fmtCurrency(s.grossSales)}</td>
                            <td className="px-4 py-3 text-right font-bold text-[#189D91]">{fmtCurrency(s.netEarnings)}</td>
                            <td className="px-4 py-3 text-right text-slate-600">{fmtCurrency(s.adminCommission)}</td>
                            <td className="px-4 py-3 text-right font-bold text-blue-600">{fmtCurrency(s.paidByAdmin)}</td>
                            <td className="px-4 py-3 text-right">
                              <p className="font-bold text-slate-800">{fmtCurrency(s.withdrawableBalance)}</p>
                              <p className="text-[10px] text-amber-600">Escrow: {fmtCurrency(s.pendingEscrow)}</p>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <Link
                                to={`/admin/sellers/${s.sellerId}/account`}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 text-[#189D91] hover:bg-[#189D91] hover:text-white font-bold text-[10px] transition-colors"
                              >
                                Details <LuExternalLink size={11} />
                              </Link>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Tab 2: Monthly Business Report */}
            {activeTab === 'monthly' && (
              <div className="space-y-5">
                <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-900 mb-4">Monthly Business Performance ({year})</h3>
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={monthlyReport}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip formatter={(val) => fmtCurrency(val)} />
                        <Legend />
                        <Bar dataKey="grossSales" name="Payments Received" fill="#189D91" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="netEarnings" name="Net Seller Earnings" fill="#10B981" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="paidByAdmin" name="Paid By Admin" fill="#2563EB" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase text-slate-500">
                        <tr>
                          <th className="px-4 py-3">Month ({year})</th>
                          <th className="px-4 py-3 text-center">Orders</th>
                          <th className="px-4 py-3 text-center">Completed</th>
                          <th className="px-4 py-3 text-center">Returned</th>
                          <th className="px-4 py-3 text-right">Payments Received</th>
                          <th className="px-4 py-3 text-right">Net Seller Earnings</th>
                          <th className="px-4 py-3 text-right">Paid By Admin</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {monthlyReport.map((m) => (
                          <tr key={m.month} className="hover:bg-slate-50/70">
                            <td className="px-4 py-2.5 font-bold text-slate-900">{m.label} {year}</td>
                            <td className="px-4 py-2.5 text-center font-semibold">{m.orders}</td>
                            <td className="px-4 py-2.5 text-center text-emerald-700 font-semibold">{m.completedOrders}</td>
                            <td className="px-4 py-2.5 text-center text-rose-600 font-semibold">{m.returnedOrders}</td>
                            <td className="px-4 py-2.5 text-right font-bold text-slate-900">{fmtCurrency(m.grossSales)}</td>
                            <td className="px-4 py-2.5 text-right font-bold text-[#189D91]">{fmtCurrency(m.netEarnings)}</td>
                            <td className="px-4 py-2.5 text-right font-bold text-blue-600">{fmtCurrency(m.paidByAdmin)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 3: Yearly Business Report */}
            {activeTab === 'yearly' && (
              <div className="space-y-5">
                {yearlyReport.length > 0 && (
                  <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
                    <h3 className="text-sm font-bold text-slate-900 mb-4">Yearly Business Performance</h3>
                    <div className="h-72 w-full">
                      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 400, height: 288 }}>
                        <BarChart data={yearlyReport}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                          <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip formatter={(val) => fmtCurrency(val)} />
                          <Legend />
                          <Bar dataKey="grossSales" name="Payments Received" fill="#189D91" radius={[6, 6, 0, 0]} />
                          <Bar dataKey="netEarnings" name="Net Seller Earnings" fill="#10B981" radius={[6, 6, 0, 0]} />
                          <Bar dataKey="paidByAdmin" name="Paid By Admin" fill="#2563EB" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase text-slate-500">
                        <tr>
                          <th className="px-4 py-3">Year</th>
                          <th className="px-4 py-3 text-center">Orders</th>
                          <th className="px-4 py-3 text-center">Completed</th>
                          <th className="px-4 py-3 text-center">Returned</th>
                          <th className="px-4 py-3 text-right">Payments Received</th>
                          <th className="px-4 py-3 text-right">Net Seller Earnings</th>
                          <th className="px-4 py-3 text-right">Paid By Admin</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {yearlyReport.length === 0 ? (
                          <tr>
                            <td colSpan="7" className="py-12 text-center text-slate-400">No yearly records found for this filter.</td>
                          </tr>
                        ) : (
                          yearlyReport.map((y) => (
                            <tr key={y.year} className="hover:bg-slate-50/70">
                              <td className="px-4 py-3 font-bold text-slate-900">{y.year}</td>
                              <td className="px-4 py-3 text-center font-semibold">{y.orders}</td>
                              <td className="px-4 py-3 text-center text-emerald-700 font-semibold">{y.completedOrders}</td>
                              <td className="px-4 py-3 text-center text-rose-600 font-semibold">{y.returnedOrders}</td>
                              <td className="px-4 py-3 text-right font-bold text-slate-900">{fmtCurrency(y.grossSales)}</td>
                              <td className="px-4 py-3 text-right font-bold text-[#189D91]">{fmtCurrency(y.netEarnings)}</td>
                              <td className="px-4 py-3 text-right font-bold text-blue-600">{fmtCurrency(y.paidByAdmin)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 4: Return Messages & Issues */}
            {activeTab === 'returns' && (
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Seller</th>
                        <th className="px-4 py-3">Order #</th>
                        <th className="px-4 py-3">Customer / Source</th>
                        <th className="px-4 py-3">Reason / Issue</th>
                        <th className="px-4 py-3">Message / Notes</th>
                        <th className="px-4 py-3 text-right">Refund</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {returnMessages.length === 0 ? (
                        <tr>
                          <td colSpan="8" className="py-12 text-center text-slate-400">No return messages or issues found.</td>
                        </tr>
                      ) : (
                        returnMessages.map((r) => (
                          <tr key={`${r.kind}-${r._id}`} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 font-bold text-slate-900">{r.sellerName}</td>
                            <td className="px-4 py-3 font-semibold text-slate-700">#{r.orderNumber}</td>
                            <td className="px-4 py-3 text-slate-600">{r.customerName}</td>
                            <td className="px-4 py-3 font-semibold text-rose-700">{r.reason}</td>
                            <td className="px-4 py-3 text-slate-600 max-w-xs">{r.message}</td>
                            <td className="px-4 py-3 text-right font-bold text-slate-900">
                              {r.refundAmount > 0 ? fmtCurrency(r.refundAmount) : '—'}
                            </td>
                            <td className="px-4 py-3">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                                {r.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-slate-500">{fmtDate(r.createdAt)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </PageWrapper>
  );
};

export default SellerBusinessOverviewPage;
