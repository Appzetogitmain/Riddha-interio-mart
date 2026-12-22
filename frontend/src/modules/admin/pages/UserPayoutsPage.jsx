import React, { useState, useEffect, useCallback, useMemo } from 'react';
import PageWrapper from '../components/PageWrapper';
import api from '../../../shared/utils/api';
import { toast } from 'react-hot-toast';
import {
  LuSearch,
  LuBanknote,
  LuClock,
  LuRefreshCw,
  LuX,
  LuIndianRupee,
  LuUser,
  LuShieldCheck,
  LuSmartphone,
  LuBuilding2
} from 'react-icons/lu';
import { FiDownload, FiCheckCircle, FiXCircle } from 'react-icons/fi';
import Pagination, { usePagination } from '../../../shared/components/Pagination';

const STATUS_TABS = ['all', 'Pending', 'Approved', 'Rejected'];

const statusConfig = {
  Pending: { label: 'Pending', color: 'text-amber-700 bg-amber-50 border-amber-200', dot: 'bg-amber-500' },
  Approved: { label: 'Approved', color: 'text-emerald-700 bg-emerald-50 border-emerald-200', dot: 'bg-emerald-500' },
  Rejected: { label: 'Rejected', color: 'text-red-700 bg-red-50 border-red-200', dot: 'bg-red-400' }
};

const UserPayoutsPage = () => {
  const [withdrawals, setWithdrawals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('all');

  // Approve modal state
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [selectedWithdrawal, setSelectedWithdrawal] = useState(null);
  const [transactionRef, setTransactionRef] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchWithdrawals = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/wallets/admin/user-withdrawals');
      if (data.success) {
        setWithdrawals(Array.isArray(data.data) ? data.data : []);
      }
    } catch (err) {
      console.error('Failed to fetch user withdrawal requests:', err);
      toast.error('Failed to load user payout requests.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWithdrawals();
  }, [fetchWithdrawals]);

  const stats = useMemo(() => {
    const summary = {
      Pending: { count: 0, totalAmount: 0 },
      Approved: { count: 0, totalAmount: 0 },
      Rejected: { count: 0, totalAmount: 0 },
      Total: { count: withdrawals.length, totalAmount: 0 }
    };
    withdrawals.forEach((w) => {
      const amt = Number(w.amount || 0);
      summary.Total.totalAmount += amt;
      if (summary[w.status]) {
        summary[w.status].count += 1;
        summary[w.status].totalAmount += amt;
      }
    });
    return summary;
  }, [withdrawals]);

  const filteredWithdrawals = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return withdrawals.filter((w) => {
      if (activeTab !== 'all' && w.status !== activeTab) return false;
      if (!q) return true;
      return (
        (w.user?.fullName || '').toLowerCase().includes(q) ||
        (w.user?.email || '').toLowerCase().includes(q) ||
        (w.user?.phone || '').toLowerCase().includes(q) ||
        (w.upiId || '').toLowerCase().includes(q) ||
        (w.accountHolderName || '').toLowerCase().includes(q) ||
        (w.bankName || '').toLowerCase().includes(q) ||
        (w.transactionRef || '').toLowerCase().includes(q)
      );
    });
  }, [withdrawals, activeTab, searchTerm]);

  const openApproveModal = (withdrawal) => {
    setSelectedWithdrawal(withdrawal);
    setTransactionRef('');
    setAdminNote('');
    setShowApproveModal(true);
  };

  const handleApprove = async (e) => {
    e.preventDefault();
    if (!transactionRef.trim()) {
      toast.error('Please enter a UTR / Transaction Reference number.');
      return;
    }
    setSubmitting(true);
    try {
      const { data } = await api.post(`/wallets/admin/user-withdrawals/${selectedWithdrawal._id}/approve`, {
        transactionRef: transactionRef.trim(),
        adminNote: adminNote.trim()
      });
      if (data.success) {
        toast.success(`User payout of ₹${Number(selectedWithdrawal.amount || 0).toLocaleString('en-IN')} approved!`);
        setShowApproveModal(false);
        fetchWithdrawals();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to approve user withdrawal.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = (withdrawal) => {
    toast((t) => (
      <div className="flex flex-col gap-2 p-1 text-left min-w-[240px]">
        <p className="text-sm font-bold text-gray-800">
          Reject payout of ₹{Number(withdrawal.amount || 0).toLocaleString('en-IN')} for{' '}
          <span className="text-red-700">{withdrawal.user?.fullName || 'Customer'}</span>?
        </p>
        <p className="text-xs text-gray-500">This will refund the amount back to the user&apos;s Riddha Wallet balance.</p>
        <div className="flex justify-end gap-2 mt-1">
          <button
            onClick={async () => {
              toast.dismiss(t.id);
              try {
                const { data } = await api.post(`/wallets/admin/user-withdrawals/${withdrawal._id}/reject`, {
                  adminNote: 'Rejected by Admin'
                });
                if (data.success) {
                  toast.success('Withdrawal rejected. Balance refunded to user wallet.');
                  fetchWithdrawals();
                }
              } catch (err) {
                toast.error(err.response?.data?.error || 'Failed to reject withdrawal.');
              }
            }}
            className="px-4 py-1.5 bg-red-700 text-white rounded-lg text-xs font-bold hover:bg-red-800 transition-colors"
          >
            Reject &amp; Refund
          </button>
          <button
            onClick={() => toast.dismiss(t.id)}
            className="px-4 py-1.5 bg-gray-100 text-gray-700 rounded-lg text-xs font-bold hover:bg-gray-200 transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    ), { duration: 8000 });
  };

  const exportCSV = () => {
    if (filteredWithdrawals.length === 0) {
      toast.error('No user payout data to export.');
      return;
    }
    const headers = ['Customer Name', 'Email', 'Phone', 'Amount (₹)', 'Method', 'Destination', 'Status', 'Requested Date', 'Transaction Ref'];
    const rows = filteredWithdrawals.map((w) => [
      w.user?.fullName || '-',
      w.user?.email || '-',
      w.user?.phone || '-',
      w.amount,
      w.payoutMethod === 'upi' ? 'UPI' : 'Bank Transfer',
      w.payoutMethod === 'upi'
        ? w.upiId || '-'
        : `${w.bankName || ''} ${w.accountNumber || ''} (${w.ifscCode || ''})`.trim(),
      w.status,
      new Date(w.createdAt).toLocaleDateString('en-IN'),
      w.transactionRef || '-'
    ]);
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `user_payouts_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('User payout report exported.');
  };

  const { pageItems: pagedWithdrawals, paginationProps: pagerWithdrawals } = usePagination(filteredWithdrawals, 10);

  return (
    <PageWrapper>
      <div className="w-full space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-xl md:text-2xl font-bold text-deep-espresso">
              User Payouts &amp; Wallet Withdrawals
            </h1>
            <p className="text-warm-sand text-sm">
              Review, approve, or reject wallet refund withdrawal requests from customers.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={fetchWithdrawals}
              className="p-3 border border-soft-oatmeal rounded-xl text-warm-sand hover:bg-soft-oatmeal/20 transition-all"
              title="Refresh"
            >
              <LuRefreshCw size={18} />
            </button>
            <button
              onClick={exportCSV}
              className="flex items-center gap-2 bg-red-800 text-white px-5 py-3 rounded-xl font-bold text-sm hover:bg-deep-espresso transition-all shadow-md shadow-red-900/20 active:scale-95"
            >
              <FiDownload size={16} />
              Export CSV
            </button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Pending Requests', count: stats.Pending.count, amount: stats.Pending.totalAmount, icon: LuClock, color: 'text-amber-600', bg: 'bg-amber-50' },
            { label: 'Approved', count: stats.Approved.count, amount: stats.Approved.totalAmount, icon: FiCheckCircle, color: 'text-emerald-600', bg: 'bg-emerald-50' },
            { label: 'Rejected', count: stats.Rejected.count, amount: stats.Rejected.totalAmount, icon: FiXCircle, color: 'text-red-600', bg: 'bg-red-50' },
            { label: 'Total Requests', count: stats.Total.count, amount: stats.Total.totalAmount, icon: LuBanknote, color: 'text-blue-600', bg: 'bg-blue-50' }
          ].map((s, i) => (
            <div key={i} className="bg-white p-5 rounded-2xl border border-soft-oatmeal shadow-sm flex items-center gap-4">
              <div className={`w-11 h-11 rounded-xl ${s.bg} ${s.color} flex items-center justify-center shrink-0`}>
                <s.icon size={22} />
              </div>
              <div>
                <p className="text-[10px] font-bold text-warm-sand uppercase tracking-wider">{s.label}</p>
                <h4 className="text-lg font-black text-deep-espresso leading-none">₹{(s.amount || 0).toLocaleString('en-IN')}</h4>
                <p className="text-[10px] text-warm-sand font-semibold">{s.count} request{s.count !== 1 ? 's' : ''}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Filters & Table */}
        <div className="bg-white rounded-2xl border border-soft-oatmeal shadow-sm overflow-hidden">
          {/* Tab Bar */}
          <div className="flex border-b border-soft-oatmeal overflow-x-auto scrollbar-hide">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-6 py-4 text-xs font-bold uppercase tracking-widest border-b-2 whitespace-nowrap transition-all ${
                  activeTab === tab
                    ? 'border-red-800 text-red-800 bg-red-50/30'
                    : 'border-transparent text-warm-sand hover:text-deep-espresso hover:bg-soft-oatmeal/10'
                }`}
              >
                {tab === 'all' ? 'All Requests' : tab}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="p-4 border-b border-soft-oatmeal">
            <div className="relative max-w-md">
              <LuSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-warm-sand" size={16} />
              <input
                type="text"
                placeholder="Search customer, phone, UPI ID, or bank..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-soft-oatmeal/10 border border-soft-oatmeal rounded-xl pl-10 pr-4 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-red-800/20 transition-all"
              />
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-soft-oatmeal/10 border-b border-soft-oatmeal">
                <tr>
                  <th className="px-6 py-4 text-[10px] font-black text-warm-sand uppercase tracking-widest">Customer</th>
                  <th className="px-6 py-4 text-[10px] font-black text-warm-sand uppercase tracking-widest">Amount</th>
                  <th className="px-6 py-4 text-[10px] font-black text-warm-sand uppercase tracking-widest">Payout Destination</th>
                  <th className="px-6 py-4 text-[10px] font-black text-warm-sand uppercase tracking-widest">Status</th>
                  <th className="px-6 py-4 text-[10px] font-black text-warm-sand uppercase tracking-widest">Requested</th>
                  <th className="px-6 py-4 text-[10px] font-black text-warm-sand uppercase tracking-widest text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-soft-oatmeal/40">
                {loading ? (
                  Array(4).fill(0).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td colSpan="6" className="h-16 bg-gray-50/40 px-6" />
                    </tr>
                  ))
                ) : filteredWithdrawals.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="px-6 py-14 text-center">
                      <LuBanknote size={36} className="mx-auto text-soft-oatmeal mb-3" />
                      <p className="text-sm font-bold text-warm-sand">No user payout requests found.</p>
                    </td>
                  </tr>
                ) : pagedWithdrawals.map((w) => {
                  const cfg = statusConfig[w.status] || statusConfig.Pending;
                  return (
                    <tr key={w._id} className="hover:bg-soft-oatmeal/5 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-red-800/10 flex items-center justify-center text-red-800 shrink-0">
                            <LuUser size={16} />
                          </div>
                          <div>
                            <p className="font-bold text-deep-espresso text-sm">{w.user?.fullName || 'Customer'}</p>
                            <p className="text-[10px] text-warm-sand font-semibold">
                              {w.user?.phone || w.user?.email || 'N/A'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-lg font-black text-deep-espresso">
                          ₹{Number(w.amount || 0).toLocaleString('en-IN')}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        {w.payoutMethod === 'upi' ? (
                          <div className="flex items-center gap-2">
                            <LuSmartphone size={14} className="text-teal-700 shrink-0" />
                            <div>
                              <p className="text-xs font-bold text-deep-espresso">UPI</p>
                              <p className="text-[11px] text-warm-sand font-semibold font-mono">{w.upiId || '-'}</p>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-start gap-2">
                            <LuBuilding2 size={14} className="text-slate-600 shrink-0 mt-0.5" />
                            <div className="space-y-0.5">
                              <p className="text-xs font-bold text-deep-espresso">
                                {w.bankName || 'Bank Transfer'} · {w.accountHolderName || ''}
                              </p>
                              <p className="text-[10px] text-warm-sand font-semibold font-mono">
                                {w.accountNumber
                                  ? `${'X'.repeat(Math.max(0, w.accountNumber.length - 4))}${w.accountNumber.slice(-4)}`
                                  : '-'}
                              </p>
                              <p className="text-[10px] text-warm-sand font-semibold">{w.ifscCode || '-'}</p>
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest px-2.5 py-1.5 rounded-xl border ${cfg.color}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
                          {cfg.label}
                        </span>
                        {w.transactionRef && (
                          <p className="text-[9px] text-warm-sand font-semibold mt-1">Ref: {w.transactionRef}</p>
                        )}
                      </td>
                      <td className="px-6 py-4 text-xs text-deep-espresso/60 font-semibold">
                        {new Date(w.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </td>
                      <td className="px-6 py-4 text-right">
                        {w.status === 'Pending' ? (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => openApproveModal(w)}
                              className="px-4 py-2 bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-800 transition-all active:scale-95 shadow-sm"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => handleReject(w)}
                              className="px-4 py-2 bg-red-50 text-red-700 border border-red-200 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-red-100 transition-all active:scale-95"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className={`text-[10px] font-black uppercase tracking-widest ${w.status === 'Approved' ? 'text-emerald-600' : 'text-red-500'}`}>
                            {w.status === 'Approved' ? '✓ Disbursed' : '✗ Rejected'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination {...pagerWithdrawals} />
        </div>
      </div>

      {/* Approve Modal */}
      {showApproveModal && selectedWithdrawal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-deep-espresso/50 backdrop-blur-sm">
          <div className="absolute inset-0" onClick={() => setShowApproveModal(false)} />
          <div className="relative bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden">
            <div className="bg-emerald-700 p-6 text-white relative">
              <button
                onClick={() => setShowApproveModal(false)}
                className="absolute top-4 right-4 p-2 hover:bg-white/10 rounded-xl transition-colors"
              >
                <LuX size={20} />
              </button>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center">
                  <LuShieldCheck size={24} />
                </div>
                <div>
                  <h2 className="text-xl font-display font-bold">Approve User Payout</h2>
                  <p className="text-white/70 text-xs">
                    Confirm disbursement for {selectedWithdrawal.user?.fullName || 'Customer'}
                  </p>
                </div>
              </div>
            </div>

            <div className="px-6 pt-6">
              <div className="bg-soft-oatmeal/20 rounded-2xl p-4 border border-soft-oatmeal space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-warm-sand uppercase tracking-wider">Amount</span>
                  <span className="text-2xl font-black text-deep-espresso">
                    ₹{Number(selectedWithdrawal.amount || 0).toLocaleString('en-IN')}
                  </span>
                </div>
                {selectedWithdrawal.payoutMethod === 'upi' ? (
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-warm-sand">UPI ID</span>
                    <span className="font-bold text-deep-espresso font-mono">{selectedWithdrawal.upiId}</span>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-warm-sand">Bank</span>
                      <span className="font-bold text-deep-espresso">{selectedWithdrawal.bankName || '-'}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-warm-sand">Account</span>
                      <span className="font-bold text-deep-espresso font-mono">
                        {selectedWithdrawal.accountNumber
                          ? `${'X'.repeat(Math.max(0, selectedWithdrawal.accountNumber.length - 4))}${selectedWithdrawal.accountNumber.slice(-4)}`
                          : '-'}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-warm-sand">IFSC</span>
                      <span className="font-bold text-deep-espresso">{selectedWithdrawal.ifscCode || '-'}</span>
                    </div>
                  </>
                )}
              </div>
            </div>

            <form onSubmit={handleApprove} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">
                  UTR / Transaction Reference <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <LuIndianRupee className="absolute left-4 top-1/2 -translate-y-1/2 text-warm-sand" size={16} />
                  <input
                    required
                    type="text"
                    placeholder="Enter UTR or reference number"
                    value={transactionRef}
                    onChange={(e) => setTransactionRef(e.target.value)}
                    className="w-full bg-soft-oatmeal/10 border border-soft-oatmeal rounded-xl pl-10 pr-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-600/20 transition-all"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-warm-sand uppercase tracking-widest pl-1">Admin Notes (optional)</label>
                <textarea
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="Add any notes for record-keeping..."
                  rows={2}
                  className="w-full bg-soft-oatmeal/10 border border-soft-oatmeal rounded-xl px-4 py-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-600/20 transition-all resize-none"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowApproveModal(false)}
                  className="flex-1 py-3 rounded-xl font-bold text-xs uppercase tracking-widest text-warm-sand bg-soft-oatmeal/20 hover:bg-soft-oatmeal/40 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-3 rounded-xl font-bold text-xs uppercase tracking-widest text-white bg-emerald-700 hover:bg-emerald-800 transition-all shadow-lg shadow-emerald-800/20 disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  {submitting ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <FiCheckCircle size={16} />}
                  {submitting ? 'Processing...' : 'Confirm Approval'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PageWrapper>
  );
};

export default UserPayoutsPage;
