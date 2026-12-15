import React, { useState, useEffect, useMemo } from 'react';
import PageWrapper from '../components/PageWrapper';
import StatCard from '../components/StatCard';
import {
  Wallet as WalletIcon,
  Clock,
  CheckCircle2,
  RefreshCw,
  ArrowRight,
  Download,
  IndianRupee,
  Search,
  RotateCcw,
} from 'lucide-react';
import api from '../../../shared/utils/api';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import Pagination, { usePagination } from '../../../shared/components/Pagination';

const formatSettlementRef = (txn) => {
  if (txn.orderData?.productName) {
    return `${txn.orderData.productName}${txn.orderData.customerName ? ` • ${txn.orderData.customerName}` : ''}`;
  }
  const raw = String(txn.description || '');
  const cleaned = raw
    .replace(/\bfor\s+Order\s+[0-9a-fA-F]{24}\b/gi, '')
    .replace(/\bin\s+Order\s+[0-9a-fA-F]{24}\b/gi, '')
    .replace(/\b[0-9a-fA-F]{24}\b/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return cleaned || (txn.type ? txn.type.replace(/_/g, ' ') : 'Order Settlement');
};

const UpcomingSettlements = () => {
  const [walletData, setWalletData] = useState({
    withdrawableBalance: 0,
    pendingBalance: 0,
    totalEarned: 0,
    transactions: [],
  });
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all | pending | cleared | completed
  const [typeFilter, setTypeFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const navigate = useNavigate();

  const fetchSettlements = async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/wallets/seller/me');
      if (data?.success && data?.data) {
        setWalletData(data.data);
      }
    } catch (err) {
      console.error('Failed to fetch upcoming settlements:', err);
      toast.error('Failed to load settlement data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettlements();
  }, []);

  const resetFilters = () => {
    setSearchTerm('');
    setStatusFilter('all');
    setTypeFilter('all');
    setStartDate('');
    setEndDate('');
  };

  const hasFilters =
    searchTerm.trim() !== '' ||
    statusFilter !== 'all' ||
    typeFilter !== 'all' ||
    startDate !== '' ||
    endDate !== '';

  const transactions = Array.isArray(walletData.transactions) ? walletData.transactions : [];
  const upcomingItems = transactions.filter(
    (t) =>
      ['pending', 'processing', 'locked', 'unsettled'].includes(
        String(t.status || '').toLowerCase()
      ) || String(t.type || '').toLowerCase().includes('pending')
  );
  const baseRows = upcomingItems.length > 0 ? upcomingItems : transactions;

  const typeOptions = useMemo(
    () => [...new Set(baseRows.map((t) => t.type).filter(Boolean))],
    [baseRows]
  );

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return baseRows
      .filter((txn) => {
        if (statusFilter !== 'all' && String(txn.status || 'pending').toLowerCase() !== statusFilter) return false;
        if (typeFilter !== 'all' && txn.type !== typeFilter) return false;
        const dVal = txn.createdAt || txn.date;
        if (startDate && dVal) {
          const d = new Date(dVal);
          const s = new Date(startDate);
          s.setHours(0, 0, 0, 0);
          if (d < s) return false;
        }
        if (endDate && dVal) {
          const d = new Date(dVal);
          const e = new Date(endDate);
          e.setHours(23, 59, 59, 999);
          if (d > e) return false;
        }
        if (q) {
          const hay = `${formatSettlementRef(txn)} ${txn.type || ''} ${txn.status || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.createdAt || b.date || 0) - new Date(a.createdAt || a.date || 0));
  }, [baseRows, statusFilter, typeFilter, startDate, endDate, searchTerm]);

  const { pageItems: pagedRows, paginationProps } = usePagination(
    filteredRows,
    10,
    `${statusFilter}-${typeFilter}-${searchTerm}-${startDate}-${endDate}`
  );

  const exportCsv = () => {
    if (!filteredRows.length) {
      toast.error('No settlement records to export');
      return;
    }
    const headers = ['Description', 'Type', 'Amount (INR)', 'Status', 'Date'];
    const rows = filteredRows.map((t) => [
      formatSettlementRef(t),
      t.type || 'order_settlement',
      t.amount || 0,
      t.status || 'pending',
      new Date(t.createdAt || t.date || Date.now()).toLocaleDateString('en-GB'),
    ]);
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${v ?? ''}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'upcoming_settlements.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Settlements exported!');
  };

  return (
    <PageWrapper>
      <div className="w-full space-y-6 pb-10">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-seller-primary">
              Dashboard • Upcoming Settlements
            </p>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">Upcoming Settlements</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Track pending order payouts, withdrawable funds, and recent settlement cycles.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={fetchSettlements}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
            <button
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <Download size={14} />
              Export CSV
            </button>
            <button
              onClick={() => navigate('/seller/wallet')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-seller-primary text-white text-xs font-semibold hover:bg-seller-dark transition-colors shadow-sm"
            >
              Open Wallet <ArrowRight size={14} />
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
          <StatCard
            icon={Clock}
            label="Pending Settlement"
            value={`₹${Number(walletData.pendingBalance || 0).toLocaleString('en-IN')}`}
          />
          <StatCard
            icon={WalletIcon}
            label="Withdrawable Balance"
            value={`₹${Number(walletData.withdrawableBalance || 0).toLocaleString('en-IN')}`}
            onClick={() => navigate('/seller/wallet')}
            linkLabel="Withdraw"
          />
          <StatCard
            icon={IndianRupee}
            label="Total Settled / Earned"
            value={`₹${Number(walletData.totalEarned || 0).toLocaleString('en-IN')}`}
          />
        </div>

        {/* Search & Filters */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                type="text"
                placeholder="Search product, customer, or settlement note..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 rounded-xl text-sm border border-transparent focus:border-seller-primary/30 focus:bg-white outline-none"
              />
            </div>
            <div className="flex items-center gap-3 self-end sm:self-auto">
              {hasFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                >
                  <RotateCcw size={12} /> Clear Filters
                </button>
              )}
              <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">
                {filteredRows.length} {filteredRows.length === 1 ? 'record' : 'records'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-slate-100">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full min-w-0 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-none focus:border-seller-primary"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="cleared">Cleared</option>
              <option value="completed">Completed</option>
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full min-w-0 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-none focus:border-seller-primary"
            >
              <option value="all">All Types</option>
              {typeOptions.map((t) => (
                <option key={t} value={t}>{String(t).replace(/_/g, ' ')}</option>
              ))}
            </select>

            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] font-semibold text-slate-400 shrink-0">From</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full min-w-0 px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-none focus:border-seller-primary"
              />
            </div>

            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] font-semibold text-slate-400 shrink-0">To</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full min-w-0 px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-none focus:border-seller-primary"
              />
            </div>
          </div>
        </div>

        {/* Settlements Table */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                {upcomingItems.length > 0 ? 'Pending & Upcoming Payouts' : 'Recent Settlement Ledger'}
              </h3>
              <p className="text-xs text-slate-500">
                Funds move to withdrawable balance after delivery confirmation &amp; 7-day return window
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50/70">
                <tr>
                  <th className="px-6 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Reference</th>
                  <th className="px-6 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Date</th>
                  <th className="px-6 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedRows.length > 0 ? (
                  pagedRows.map((txn, idx) => {
                    const statusLower = String(txn.status || 'pending').toLowerCase();
                    const isCompleted = statusLower === 'completed' || statusLower === 'settled' || statusLower === 'credited' || statusLower === 'cleared';
                    return (
                      <tr key={txn._id || idx} className="hover:bg-slate-50/70">
                        <td className="px-6 py-4">
                          <p className="text-sm font-semibold text-slate-900">
                            {formatSettlementRef(txn)}
                          </p>
                        </td>
                        <td className="px-6 py-4 text-xs text-slate-600">
                          {new Date(txn.createdAt || txn.date || Date.now()).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold capitalize ${
                              isCompleted
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {isCompleted ? <CheckCircle2 size={12} /> : <Clock size={12} />}
                            {txn.status || 'Pending'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right text-sm font-bold text-slate-900">
                          ₹{Number(txn.amount || 0).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={4} className="px-6 py-12 text-center text-sm text-slate-400">
                      {loading ? 'Loading settlements...' : 'No settlements match your filters.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <Pagination {...paginationProps} />
        </div>
      </div>
    </PageWrapper>
  );
};

export default UpcomingSettlements;
