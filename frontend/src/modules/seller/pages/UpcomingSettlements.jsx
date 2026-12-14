import React, { useState, useEffect } from 'react';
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
} from 'lucide-react';
import api from '../../../shared/utils/api';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';

const UpcomingSettlements = () => {
  const [walletData, setWalletData] = useState({
    withdrawableBalance: 0,
    pendingBalance: 0,
    totalEarned: 0,
    transactions: [],
  });
  const [loading, setLoading] = useState(true);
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

  const transactions = Array.isArray(walletData.transactions) ? walletData.transactions : [];
  const upcomingItems = transactions.filter(
    (t) =>
      ['pending', 'processing', 'locked', 'unsettled'].includes(
        String(t.status || '').toLowerCase()
      ) || String(t.type || '').toLowerCase().includes('pending')
  );
  const displayRows = upcomingItems.length > 0 ? upcomingItems : transactions.slice(0, 15);

  const exportCsv = () => {
    if (!displayRows.length) {
      toast.error('No settlement records to export');
      return;
    }
    const headers = ['Description', 'Type', 'Amount (INR)', 'Status', 'Date'];
    const rows = displayRows.map((t) => [
      t.orderData?.productName || t.description || t.type?.replace(/_/g, ' ') || 'Settlement',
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

        {/* Settlements Table */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                {upcomingItems.length > 0 ? 'Pending & Upcoming Payouts' : 'Recent Settlement Ledger'}
              </h3>
              <p className="text-xs text-slate-500">
                Funds move to withdrawable balance after delivery confirmation & return window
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
                {displayRows.length > 0 ? (
                  displayRows.map((txn, idx) => {
                    const statusLower = String(txn.status || 'pending').toLowerCase();
                    const isCompleted = statusLower === 'completed' || statusLower === 'settled' || statusLower === 'credited';
                    return (
                      <tr key={txn._id || idx} className="hover:bg-slate-50/70">
                        <td className="px-6 py-4">
                          <p className="text-sm font-semibold text-slate-900">
                            {txn.orderData?.productName || txn.description || (txn.type ? txn.type.replace(/_/g, ' ') : 'Order Settlement')}
                          </p>
                          {txn.orderId && (
                            <p className="text-xs text-slate-400 mt-0.5">Order #{String(txn.orderId).slice(-8).toUpperCase()}</p>
                          )}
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
                      {loading ? 'Loading settlements...' : 'No upcoming settlements found.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </PageWrapper>
  );
};

export default UpcomingSettlements;
