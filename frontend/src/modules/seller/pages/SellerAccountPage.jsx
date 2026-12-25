import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import PageWrapper from '../components/PageWrapper';
import api from '../../../shared/utils/api';
import toast from 'react-hot-toast';
import Pagination, { usePagination } from '../../../shared/components/Pagination';
import {
  LuTrendingUp, LuTrendingDown, LuWallet, LuShoppingBag,
  LuRotateCcw, LuCreditCard, LuCalendar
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

const SellerAccountPage = () => {
  const now = new Date();
  const [period, setPeriod] = useState('all');
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [activeTab, setActiveTab] = useState('overview'); // overview | transactions | orders | returns | payouts
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [tableSearch, setTableSearch] = useState('');
  const [tableStatus, setTableStatus] = useState('all');

  useEffect(() => {
    setTableSearch('');
    setTableStatus('all');
  }, [activeTab]);

  const years = Array.from({ length: 5 }, (_, i) => now.getFullYear() - i);

  const fetchSummary = useCallback(async () => {
    try {
      setLoading(true);
      const params = { period, month, year };
      if (period === 'custom') {
        if (fromDate) params.fromDate = fromDate;
        if (toDate) params.toDate = toDate;
      }
      const res = await api.get('/auth/seller/account-summary', { params });
      if (res.data?.success) setData(res.data.data);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to load account details');
    } finally {
      setLoading(false);
    }
  }, [period, month, year, fromDate, toDate]);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const wallet = data?.wallet || {};
  const summary = data?.summary || {};
  const orders = data?.orders || [];
  const returns = data?.returns || [];
  const payouts = data?.payouts || [];
  const chartData = data?.chartData || [];
  const isLoss = Number(summary.netProfit || 0) < 0;

  const transactions = wallet.transactions || [];

  const filteredTxns = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (tableStatus !== 'all' && String(tx.status || '').toLowerCase() !== tableStatus.toLowerCase()) return false;
      if (!q) return true;
      return (
        String(tx.type || '').toLowerCase().includes(q) ||
        String(tx.description || '').toLowerCase().includes(q) ||
        String(tx.status || '').toLowerCase().includes(q)
      );
    });
  }, [transactions, tableSearch, tableStatus]);

  const filteredOrders = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (tableStatus !== 'all' && String(o.status || '').toLowerCase() !== tableStatus.toLowerCase()) return false;
      if (!q) return true;
      const ordId = String(o.orderNumber || o._id?.slice(-6) || '').toLowerCase();
      return (
        ordId.includes(q) ||
        String(o.user?.fullName || '').toLowerCase().includes(q) ||
        String(o.status || '').toLowerCase().includes(q)
      );
    });
  }, [orders, tableSearch, tableStatus]);

  const filteredReturns = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    return returns.filter((r) => {
      if (tableStatus !== 'all' && String(r.status || '').toLowerCase() !== tableStatus.toLowerCase()) return false;
      if (!q) return true;
      const ordId = String(r.order?.orderNumber || String(r.order?._id || '').slice(-6) || '').toLowerCase();
      return (
        ordId.includes(q) ||
        String(r.product?.name || '').toLowerCase().includes(q) ||
        String(r.reason || '').toLowerCase().includes(q)
      );
    });
  }, [returns, tableSearch, tableStatus]);

  const filteredPayouts = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    return payouts.filter((p) => {
      if (tableStatus !== 'all' && String(p.status || '').toLowerCase() !== tableStatus.toLowerCase()) return false;
      if (!q) return true;
      return (
        String(p.transactionReference || '').toLowerCase().includes(q) ||
        String(p.adminNotes || '').toLowerCase().includes(q) ||
        String(p.status || '').toLowerCase().includes(q)
      );
    });
  }, [payouts, tableSearch, tableStatus]);

  const statusOptions = useMemo(() => {
    const src = activeTab === 'transactions' ? transactions
      : activeTab === 'orders' ? orders
      : activeTab === 'returns' ? returns
      : activeTab === 'payouts' ? payouts
      : [];
    return Array.from(new Set(src.map((item) => item?.status).filter(Boolean)));
  }, [activeTab, transactions, orders, returns, payouts]);

  const { pageItems: pagedTxns, paginationProps: pagerTxns } = usePagination(filteredTxns, 10, `${activeTab}-${tableSearch}-${tableStatus}`);
  const { pageItems: pagedOrders, paginationProps: pagerOrders } = usePagination(filteredOrders, 10, `${activeTab}-${tableSearch}-${tableStatus}`);
  const { pageItems: pagedReturns, paginationProps: pagerReturns } = usePagination(filteredReturns, 10, `${activeTab}-${tableSearch}-${tableStatus}`);
  const { pageItems: pagedPayouts, paginationProps: pagerPayouts } = usePagination(filteredPayouts, 10, `${activeTab}-${tableSearch}-${tableStatus}`);

  if (loading && !data) {
    return (
      <PageWrapper>
        <div className="py-28 flex flex-col items-center justify-center gap-3">
          <div className="w-9 h-9 border-2 border-slate-200 border-t-[#189D91] rounded-full animate-spin" />
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Loading your account...</p>
        </div>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      <div className="w-full space-y-6 pb-16">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">My Account &amp; Profit / Loss</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Complete view of your sales, admin commission, return deductions, net profit/loss, wallet &amp; payouts.
            </p>
          </div>
          <Link
            to="/seller/wallet"
            className="px-4 py-2 rounded-xl bg-[#189D91] hover:bg-[#14847a] text-white text-xs font-bold inline-flex items-center gap-1.5 w-fit shadow-xs"
          >
            <LuWallet size={14} /> Withdraw / Wallet
          </Link>
        </div>

        {/* Period Filter */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-600 inline-flex items-center gap-1.5 mr-1">
              <LuCalendar size={14} className="text-[#189D91]" /> Period:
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
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                  period === p.id ? 'bg-[#189D91] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {period === 'monthly' && (
              <>
                <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold">
                  {MONTHS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                </select>
                <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold">
                  {years.map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
              </>
            )}
            {period === 'yearly' && (
              <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold">
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            )}
            {period === 'custom' && (
              <>
                <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold" />
                <span className="text-xs text-slate-400">to</span>
                <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold" />
              </>
            )}
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-slate-400">Gross Sales ({summary.totalOrders || 0} Orders)</span>
              <LuShoppingBag className="text-[#189D91]" size={18} />
            </div>
            <p className="text-2xl font-black text-slate-900">{fmtCurrency(summary.grossSales)}</p>
            <p className="text-[11px] text-slate-500">
              {summary.deliveredOrders || 0} Delivered · {summary.cancelledOrders || 0} Cancelled
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-slate-400">Commission &amp; Returns</span>
              <LuRotateCcw className="text-rose-500" size={18} />
            </div>
            <p className="text-2xl font-black text-rose-600">{fmtCurrency((summary.adminCommission || 0) + (summary.totalRefunds || 0))}</p>
            <p className="text-[11px] text-slate-500">
              Commission: {fmtCurrency(summary.adminCommission)} · Refunds ({summary.returnOrders || 0}): {fmtCurrency(summary.totalRefunds)}
            </p>
          </div>

          <div className={`rounded-2xl border p-5 shadow-xs space-y-1 ${isLoss ? 'bg-rose-50/50 border-rose-200' : 'bg-emerald-50/50 border-emerald-200'}`}>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-slate-600">Net {isLoss ? 'Loss' : 'Profit'}</span>
              {isLoss ? <LuTrendingDown className="text-rose-600" size={18} /> : <LuTrendingUp className="text-emerald-600" size={18} />}
            </div>
            <p className={`text-2xl font-black ${isLoss ? 'text-rose-700' : 'text-emerald-700'}`}>
              {fmtCurrency(summary.netProfit)}
            </p>
            <p className="text-[11px] text-slate-600">After commission &amp; return deductions</p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-slate-400">Wallet &amp; Payouts</span>
              <LuCreditCard className="text-blue-600" size={18} />
            </div>
            <p className="text-2xl font-black text-slate-900">{fmtCurrency(wallet.withdrawableBalance)}</p>
            <p className="text-[11px] text-slate-500">
              Paid by Admin: {fmtCurrency(summary.paidByAdmin)} · Escrow: {fmtCurrency(wallet.pendingBalance)}
            </p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          {[
            { id: 'overview', label: 'Profit & Loss Chart' },
            { id: 'transactions', label: `All Transactions (${wallet.transactions?.length || 0})` },
            { id: 'orders', label: `Order Earnings (${orders.length})` },
            { id: 'returns', label: `Returns & Deductions (${returns.length})` },
            { id: 'payouts', label: `Payouts (${payouts.length})` }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                activeTab === t.id ? 'bg-[#189D91] text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {activeTab === 'overview' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900 mb-3">Monthly Sales vs Net Profit vs Refunds</h3>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 400, height: 300 }}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => fmtCurrency(v)} />
                  <Legend />
                  <Bar dataKey="sales" name="Gross Sales (₹)" fill="#189D91" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="profit" name="Net Profit (₹)" fill="#10b981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="refunds" name="Refunds (₹)" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {activeTab !== 'overview' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-3 mb-4 flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              placeholder={
                activeTab === 'transactions' ? 'Search type, description, status...'
                  : activeTab === 'orders' ? 'Search order ID or customer...'
                  : activeTab === 'returns' ? 'Search order ID, product, reason...'
                  : 'Search UTR, reference, notes...'
              }
              className="flex-1 min-w-[200px] px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#189D91]"
            />
            <div className="flex items-center gap-2">
              <select
                value={tableStatus}
                onChange={(e) => setTableStatus(e.target.value)}
                className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-slate-50 text-slate-700 focus:outline-none focus:border-[#189D91]"
              >
                <option value="all">All Statuses</option>
                {statusOptions.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
              {(tableSearch || tableStatus !== 'all') && (
                <button
                  type="button"
                  onClick={() => { setTableSearch(''); setTableStatus('all'); }}
                  className="px-3 py-2 text-xs font-bold text-slate-500 hover:text-slate-800 rounded-xl border border-slate-200"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        )}

        {activeTab === 'transactions' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
            {filteredTxns.length === 0 ? (
              <div className="py-16 text-center text-xs text-slate-500">No wallet transactions matching filter.</div>
            ) : (
              <>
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
                    {pagedTxns.map((tx, idx) => (
                      <tr key={tx._id || idx} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 text-slate-500">{fmtDate(tx.createdAt)}</td>
                        <td className="px-4 py-3 font-bold uppercase text-[10px] text-slate-800">{tx.type}</td>
                        <td className="px-4 py-3 text-slate-600">{tx.description}</td>
                        <td className="px-4 py-3"><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 uppercase">{tx.status}</span></td>
                        <td className={`px-4 py-3 text-right font-bold ${tx.amount >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>{fmtCurrency(tx.amount)}</td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-700">{fmtCurrency(tx.balanceAfter)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="px-4 pb-3">
                  <Pagination {...pagerTxns} />
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === 'orders' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
            {filteredOrders.length === 0 ? (
              <div className="py-16 text-center text-xs text-slate-500">No orders matching filter.</div>
            ) : (
              <>
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Order ID</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Gross</th>
                      <th className="px-4 py-3 text-right">Net Earning</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagedOrders.map((o) => {
                      const base = Number(o.itemsPrice || o.totalPrice || 0);
                      const comm = o.adminCommission != null ? Number(o.adminCommission) : Math.round(base * 0.1 * 100) / 100;
                      const net = o.sellerNetEarnings != null ? Number(o.sellerNetEarnings) : Math.max(0, base - comm);
                      return (
                        <tr key={o._id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-bold text-slate-800">#{o.orderNumber || o._id.slice(-6).toUpperCase()}</td>
                          <td className="px-4 py-3 text-slate-600">{o.user?.fullName || 'Guest'}</td>
                          <td className="px-4 py-3 text-slate-500">{fmtDate(o.createdAt)}</td>
                          <td className="px-4 py-3"><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100">{o.status}</span></td>
                          <td className="px-4 py-3 text-right font-bold">{fmtCurrency(o.totalPrice)}</td>
                          <td className="px-4 py-3 text-right font-bold text-emerald-700">{o.status === 'Cancelled' ? '₹0' : fmtCurrency(net)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <div className="px-4 pb-3">
                  <Pagination {...pagerOrders} />
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === 'returns' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
            {filteredReturns.length === 0 ? (
              <div className="py-16 text-center text-xs text-slate-500">No return deductions matching filter.</div>
            ) : (
              <>
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Order ID</th>
                      <th className="px-4 py-3">Product</th>
                      <th className="px-4 py-3">Reason</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Refund Deducted</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagedReturns.map((r) => (
                      <tr key={r._id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-bold text-slate-800">#{r.order?.orderNumber || String(r.order?._id || '').slice(-6).toUpperCase()}</td>
                        <td className="px-4 py-3 text-slate-700">{r.product?.name || 'Product'}</td>
                        <td className="px-4 py-3 text-slate-600">{r.reason}</td>
                        <td className="px-4 py-3 text-slate-500">{fmtDate(r.createdAt)}</td>
                        <td className="px-4 py-3"><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700">{r.status}</span></td>
                        <td className="px-4 py-3 text-right font-bold text-rose-600">-{fmtCurrency(r.refundAmount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="px-4 pb-3">
                  <Pagination {...pagerReturns} />
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === 'payouts' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
            {filteredPayouts.length === 0 ? (
              <div className="py-16 text-center text-xs text-slate-500">No payouts matching filter.</div>
            ) : (
              <>
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">UTR / Reference</th>
                      <th className="px-4 py-3">Admin Notes</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagedPayouts.map((p) => (
                      <tr key={p._id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 text-slate-500">{fmtDate(p.createdAt)}</td>
                        <td className="px-4 py-3 font-mono font-bold text-slate-800">{p.transactionReference || '—'}</td>
                        <td className="px-4 py-3 text-slate-500">{p.adminNotes || '—'}</td>
                        <td className="px-4 py-3"><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 uppercase">{p.status}</span></td>
                        <td className="px-4 py-3 text-right font-black text-slate-900">{fmtCurrency(p.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="px-4 pb-3">
                  <Pagination {...pagerPayouts} />
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </PageWrapper>
  );
};

export default SellerAccountPage;
