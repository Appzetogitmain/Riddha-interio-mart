import React, { useState, useRef, useMemo } from 'react';
import { connectSocket } from '../../../shared/utils/socket';
import PageWrapper from '../components/PageWrapper';
import api from '../../../shared/utils/api';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Wallet as WalletIcon,
  TrendingUp,
  ArrowUpRight,
  ArrowDownLeft,
  Search,
  Filter,
  DollarSign,
  ChevronRight,
  Download,
  CreditCard,
  Plus,
  History,
  X,
  AlertCircle,
  Clock
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Pagination, { usePagination } from '../../../shared/components/Pagination';

const initialTransactions = [
  { id: 1, type: 'Order Settlement', amount: 15499, status: 'Completed', date: '2024-04-14', isPositive: true },
  { id: 2, type: 'Funds Withdrawal', amount: 10000, status: 'Pending', date: '2024-04-12', isPositive: false },
  { id: 3, type: 'Order Settlement', amount: 8250, status: 'Completed', date: '2024-04-10', isPositive: true },
];

const Wallet = () => {
  const txnRef = useRef(null);
  const navigate = useNavigate();
  const [walletData, setWalletData] = useState({
    withdrawableBalance: 0,
    pendingBalance: 0,
    totalEarnings: 0,
    transactions: []
  });
  const [loading, setLoading] = useState(true);

  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [claimingOrderId, setClaimingOrderId] = useState(null);

  const fetchWallet = async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/wallets/seller/me');
      if (data.success) {
        setWalletData(data.data);
      }
    } catch (err) {
      console.error('Failed to fetch wallet:', err);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    fetchWallet();
  }, []);

  const handleDownloadCSV = () => {
    const txns = walletData.transactions;
    if (!txns || txns.length === 0) { toast.error('No transactions to export.'); return; }
    const headers = ['Type', 'Amount (₹)', 'Status', 'Date'];
    const rows = txns.map(t => [
      t.orderData ? `${t.orderData.productName}` : t.type?.replace(/_/g, ' '),
      t.amount,
      t.status,
      new Date(t.createdAt || t.date).toLocaleDateString('en-GB')
    ]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${v ?? ''}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'wallet_transactions.csv'; a.click();
    URL.revokeObjectURL(url);
    toast.success('Transactions exported!');
  };

  // Listen for socket events to update wallet in real-time
  React.useEffect(() => {
    const userStr = localStorage.getItem('riddha_seller') || localStorage.getItem('riddha_user') || localStorage.getItem('user');
    let hasUser = false;
    let token = 'cookie';
    if (userStr) {
      try {
        const u = JSON.parse(userStr);
        hasUser = true;
        if (u.token) token = u.token;
      } catch (e) {}
    }

    if (hasUser) {
      const socket = connectSocket({ token });
      
      const refresh = () => fetchWallet();
      
      socket.on('order:new', refresh);
      socket.on('delivery:response', refresh);

      return () => {
        socket.off('order:new', refresh);
        socket.off('delivery:response', refresh);
      };
    }
  }, []);

  const handleWithdraw = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    const amount = parseFloat(withdrawAmount);
    
    if (isNaN(amount) || amount <= 0) {
      setError('Please enter a valid amount.');
      return;
    }
    
    if (amount > walletData.withdrawableBalance) {
      setError('Insufficient balance in your wallet.');
      return;
    }

    if (amount < 500) {
      setError('Minimum withdrawal amount is ₹500.');
      return;
    }

    try {
      const response = await api.post('/wallets/seller/payout', { amount });
      if (response.data.success) {
        setSuccessMsg(response.data.message || 'Payout requested successfully.');
        setTimeout(() => {
          setShowWithdrawModal(false);
          setWithdrawAmount('');
          setSuccessMsg('');
          fetchWallet(); // refresh balance
        }, 2000);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to request payout.');
    }
  };

  const handleClaim = async (orderId) => {
    setClaimingOrderId(orderId);
    try {
      const { data } = await api.post(`/wallets/seller/claim/${orderId}`);
      if (data.success) {
        toast.success(data.message || 'Payout claimed successfully.');
        fetchWallet();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to claim payout.');
    } finally {
      setClaimingOrderId(null);
    }
  };

  const txnsNewestFirst = useMemo(() => walletData.transactions.slice().reverse(), [walletData.transactions]);
  const { pageItems: pagedTxns, paginationProps: pagerTxns } = usePagination(txnsNewestFirst, 10);
  return (
    <PageWrapper>
      <div className="w-full space-y-8 pb-10">
        
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1">
            <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">Financial Overview</h1>
            <p className="text-sm font-medium text-slate-500">Manage your earnings, payouts and transaction history</p>
          </div>
          
          <div className="flex items-center gap-3">
             <button onClick={handleDownloadCSV} className="p-3 bg-white border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 transition-all shadow-sm" title="Export transactions as CSV">
                <Download size={20} />
             </button>
             <button 
               onClick={() => setShowWithdrawModal(true)}
               className="flex items-center gap-2 px-6 py-3 bg-[#189D91] text-white rounded-xl font-semibold text-sm hover:bg-[#138278] transition-all shadow-lg shadow-[#189D91]/20 cursor-pointer"
             >
               <Plus size={18} />
               Withdraw Funds
             </button>
          </div>
        </div>

        {/* Financial KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Main Balance Card — click to open withdraw */}
          <motion.div
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.985 }}
            onClick={() => setShowWithdrawModal(true)}
            className="md:col-span-1 bg-white rounded-3xl p-6 border border-slate-100 shadow-2xl shadow-slate-200/40 relative overflow-hidden group cursor-pointer select-none"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-[#189D91]/5 rounded-full blur-3xl -mr-16 -mt-16 group-hover:bg-[#189D91]/10 transition-all duration-700" />

            <div className="relative z-10 flex flex-col h-full justify-between">
              <div className="flex items-center justify-between mb-6">
                <div className="w-12 h-12 bg-teal-50 rounded-xl flex items-center justify-center border border-teal-100 group-hover:bg-[#189D91] group-hover:border-[#189D91] transition-all duration-300">
                  <WalletIcon size={24} className="text-[#189D91] group-hover:text-white transition-colors duration-300" />
                </div>
                <div className="flex flex-col items-end">
                  <span className="text-[9px] font-semibold text-slate-400 uppercase tracking-widest leading-none mb-1">Wallet Status</span>
                  <span className="text-[10px] font-semibold text-slate-900 flex items-center gap-1 uppercase tracking-widest">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Active
                  </span>
                </div>
              </div>

              <div>
                <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest mb-1.5 leading-none">Available Balance</p>
                <h2 className="text-3xl font-semibold tracking-tight text-slate-900">₹{walletData.withdrawableBalance.toLocaleString()}</h2>
              </div>

              <div className="mt-6 pt-6 border-t border-slate-50 flex items-center justify-between">
                <div className="flex flex-col">
                  <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Total Earnings</span>
                  <span className="text-[10px] font-black text-slate-900 uppercase tracking-widest">₹{walletData.totalEarnings.toLocaleString()}</span>
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); txnRef.current?.scrollIntoView({ behavior: 'smooth' }); }}
                  className="text-[10px] font-semibold text-[#189D91] bg-teal-50 px-3 py-1.5 rounded-lg border border-teal-100 hover:bg-[#189D91] hover:text-white transition-all flex items-center gap-1 uppercase tracking-widest cursor-pointer"
                >
                  Details <ChevronRight size={14} />
                </button>
              </div>

              {/* Hover hint */}
              <p className="text-[9px] font-semibold text-[#189D91]/0 group-hover:text-[#189D91]/70 uppercase tracking-widest mt-3 transition-all duration-300 text-center">
                Click to withdraw funds
              </p>
            </div>
          </motion.div>

          {/* Secondary Stats */}
          <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-6">
            {/* Total Gross Revenue — navigate to analytics */}
            <motion.div
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.985 }}
              onClick={() => navigate('/seller/reports/sales')}
              className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm group hover:shadow-lg transition-all cursor-pointer select-none"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600 group-hover:scale-110 group-hover:bg-emerald-100 transition-all">
                  <TrendingUp size={24} />
                </div>
                <ChevronRight size={16} className="text-slate-200 group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all" />
              </div>
              <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest mb-1 leading-none">Total Gross Revenue</p>
              <h3 className="text-2xl font-semibold text-slate-900 tracking-tight">₹{walletData.totalEarnings.toLocaleString()}</h3>
              <div className="flex items-center justify-between mt-3">
                <div className="flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-600 rounded-lg text-[9px] font-semibold uppercase tracking-widest">
                  <ArrowUpRight size={10} /> Lifetime
                </div>
                <span className="text-[9px] font-semibold text-slate-300 group-hover:text-emerald-500 uppercase tracking-widest transition-colors">View Report →</span>
              </div>
            </motion.div>

            {/* Processing Payouts — navigate to orders */}
            <motion.div
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.985 }}
              onClick={() => navigate('/seller/orders')}
              className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm group hover:shadow-lg transition-all cursor-pointer select-none"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 bg-amber-50 rounded-2xl flex items-center justify-center text-amber-600 group-hover:scale-110 group-hover:bg-amber-100 transition-all">
                  <History size={24} />
                </div>
                <ChevronRight size={16} className="text-slate-200 group-hover:text-amber-400 group-hover:translate-x-0.5 transition-all" />
              </div>
              <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest mb-1 leading-none">Processing Payouts (Pending)</p>
              <h3 className="text-2xl font-semibold text-slate-900 tracking-tight">₹{walletData.pendingBalance.toLocaleString()}</h3>
              <div className="flex items-center justify-between mt-3">
                <div className="flex items-center gap-2 text-[9px] font-semibold text-slate-400 uppercase tracking-widest">
                  <Clock size={12} className="text-amber-500" /> Awaiting Delivery
                </div>
                <span className="text-[9px] font-semibold text-slate-300 group-hover:text-amber-500 uppercase tracking-widest transition-colors">View Orders →</span>
              </div>
            </motion.div>
          </div>
        </div>

        {/* Transaction History */}
        <div ref={txnRef} className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 md:px-8 py-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-3 shrink-0">
               <History className="text-slate-400" size={20} />
               <h3 className="text-lg font-semibold text-slate-900">Recent Transactions</h3>
            </div>
            <div className="flex items-center gap-2 w-full md:w-auto">
               <div className="relative flex-1 md:flex-none">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                  <input type="text" placeholder="Search..." className="pl-9 pr-4 py-2 bg-slate-50 border-none rounded-xl text-xs font-semibold focus:ring-2 focus:ring-seller-primary/10 w-full md:w-52" />
               </div>
               <button className="p-2.5 bg-slate-50 text-slate-400 rounded-xl hover:bg-slate-100 transition-colors shrink-0">
                  <Filter size={16} />
               </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50/50 border-b border-slate-100">
                <tr>
                  <th className="px-8 py-5 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Transaction Details</th>
                  <th className="px-8 py-5 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Reference ID</th>
                  <th className="px-8 py-5 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Amount</th>
                  <th className="px-8 py-5 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Status</th>
                  <th className="px-8 py-5 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Date</th>
                  <th className="px-8 py-5 text-[11px] font-semibold text-slate-500 uppercase tracking-wider text-right">Payout</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {walletData.transactions.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="px-8 py-10 text-center text-slate-500 text-sm">No transactions found.</td>
                  </tr>
                ) : pagedTxns.map((transaction) => {
                  const isPositive = ['sale_credit', 'refund_credit', 'manual_adjustment'].includes(transaction.type) && transaction.amount > 0;
                  const unlocksAt = transaction.orderData?.unlocksAt ? new Date(transaction.orderData.unlocksAt) : null;
                  const daysLeft = unlocksAt ? Math.max(0, Math.ceil((unlocksAt.getTime() - Date.now()) / (24 * 60 * 60 * 1000))) : null;
                  return (
                    <tr key={transaction._id || transaction.id} className="hover:bg-slate-50/50 transition-colors group">
                      <td className="px-8 py-5">
                        <div className="flex items-center gap-4">
                           <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isPositive ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'}`}>
                              {isPositive ? <ArrowDownLeft size={20} /> : <ArrowUpRight size={20} />}
                           </div>
                           <div>
                              <p className="text-sm font-semibold text-slate-900 group-hover:text-seller-primary transition-colors">
                                {transaction.orderData 
                                  ? `${transaction.orderData.productName} ${transaction.orderData.itemsCount > 1 ? `(+${transaction.orderData.itemsCount - 1})` : ''}`
                                  : transaction.type.replace(/_/g, ' ')}
                              </p>
                              <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-widest mt-0.5">
                                {transaction.orderData ? `Paid by ${transaction.orderData.customerName}` : (isPositive ? 'Credit' : 'Debit')}
                              </p>
                           </div>
                        </div>
                      </td>
                      <td className="px-8 py-5">
                         {(() => {
                           const pm = String(transaction.orderData?.paymentMethod || '').toLowerCase();
                           const isCod = pm.includes('cod') || pm.includes('cash');
                           if (isCod) {
                             return (
                               <span className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg whitespace-nowrap">
                                 Cash in Hand
                               </span>
                             );
                           }
                           return (
                             <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-1 rounded-lg">
                               TXN-{transaction._id ? transaction._id.slice(-6).toUpperCase() : transaction.id}
                             </span>
                           );
                         })()}
                      </td>
                      <td className="px-8 py-5 font-semibold text-slate-900">
                        <span className={isPositive ? 'text-emerald-600' : 'text-slate-900'}>
                           {isPositive ? '+' : '-'} ₹{Math.abs(transaction.amount).toLocaleString()}
                        </span>
                      </td>
                      <td className="px-8 py-5">
                        <span className={`text-[10px] font-semibold uppercase tracking-widest px-3 py-1.5 rounded-xl border ${
                          transaction.status === 'cleared' || transaction.status === 'Completed'
                            ? 'text-emerald-600 bg-emerald-50 border-emerald-100' 
                            : 'text-amber-600 bg-amber-50 border-amber-100'
                        }`}>
                          {transaction.status}
                        </span>
                      </td>
                      <td className="px-8 py-5 text-[11px] text-slate-500 font-semibold uppercase tracking-widest">
                        {new Date(transaction.createdAt || transaction.date).toLocaleDateString('en-IN')}
                      </td>
                      <td className="px-8 py-5 text-right">
                        {transaction.type !== 'sale_credit' ? (
                          <span className="text-slate-300 text-xs">—</span>
                        ) : transaction.claimable ? (
                          <button
                            onClick={() => handleClaim(transaction.referenceId)}
                            disabled={claimingOrderId === transaction.referenceId}
                            className="px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 transition-all"
                          >
                            {claimingOrderId === transaction.referenceId ? 'Claiming...' : 'Claim Payment'}
                          </button>
                        ) : transaction.claimedAt ? (
                          <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 px-3 py-1.5 rounded-xl border border-slate-100 bg-slate-50">
                            Claimed
                          </span>
                        ) : transaction.status === 'pending' ? (
                          <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-amber-600 px-3 py-1.5 rounded-xl border border-amber-100 bg-amber-50">
                            <Clock size={11} />
                            {daysLeft != null ? `Unlocks in ${daysLeft}d` : 'Locked (7-day escrow)'}
                          </span>
                        ) : (
                          <span className="text-slate-300 text-xs">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination {...pagerTxns} />
        </div>

        {/* Withdrawal Modal */}
        <AnimatePresence>
          {showWithdrawModal && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-slate-900/60 backdrop-blur-md"
                onClick={() => setShowWithdrawModal(false)}
              />
              <motion.div 
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                className="bg-white rounded-[2.5rem] p-10 max-w-md w-full shadow-2xl relative z-10 border border-slate-100"
              >
                <div className="flex items-center justify-between mb-8">
                  <div className="space-y-1">
                    <h3 className="text-2xl font-semibold text-slate-900 tracking-tight">Withdraw Funds</h3>
                    <p className="text-sm font-medium text-slate-500">Secure payout to your linked account</p>
                  </div>
                  <button onClick={() => setShowWithdrawModal(false)} className="p-2 hover:bg-slate-100 rounded-xl transition-colors">
                    <X size={24} className="text-slate-400" />
                  </button>
                </div>

                <div className="bg-gradient-to-br from-[#189D91] via-[#138278] to-[#0f6860] rounded-[2rem] p-6 mb-6 text-white relative overflow-hidden">
                   <div className="absolute top-0 right-0 w-20 h-20 bg-white/10 rounded-full blur-2xl -mr-10 -mt-10"></div>
                   <div className="relative z-10 flex items-center justify-between">
                      <div>
                         <p className="text-[10px] font-semibold text-white/75 uppercase tracking-widest mb-1">Current Balance</p>
                         <p className="text-2xl font-semibold">₹{walletData.withdrawableBalance.toLocaleString()}</p>
                      </div>
                      <CreditCard className="text-white/30" size={32} />
                   </div>
                </div>

                <div className="bg-amber-50/80 border border-amber-100 rounded-2xl p-4 mb-6 flex items-start gap-3 text-amber-800">
                   <AlertCircle className="shrink-0 mt-0.5" size={16} />
                   <div className="text-xs">
                     <p className="font-semibold mb-0.5">7-Day Escrow Policy</p>
                     <p className="text-amber-700/80">Funds from delivered orders will automatically become available for withdrawal exactly 7 days after delivery.</p>
                   </div>
                </div>

                <form onSubmit={handleWithdraw} className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider ml-1">Amount to Withdraw (₹) <span className="text-slate-400 normal-case font-normal">(min ₹500)</span></label>
                    <div className="relative">
                       <div className="absolute left-5 top-1/2 -translate-y-1/2 font-semibold text-slate-400">₹</div>
                       <input 
                        type="number" 
                        required 
                        placeholder="Enter amount"
                        value={withdrawAmount}
                        onChange={(e) => setWithdrawAmount(e.target.value)}
                        className="w-full bg-slate-50 border-none rounded-2xl pl-10 pr-5 py-4 text-sm font-semibold focus:ring-2 focus:ring-seller-primary/20 transition-all"
                      />
                    </div>
                    {error && (
                       <div className="flex items-center gap-2 mt-2 text-red-600 px-1">
                          <AlertCircle size={14} />
                          <p className="text-xs font-semibold">{error}</p>
                       </div>
                    )}
                  </div>

                  <div className="flex gap-4 pt-4">
                    <button 
                      type="button"
                      onClick={() => setShowWithdrawModal(false)}
                      className="flex-1 px-6 py-4 rounded-2xl font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-all"
                    >
                      Cancel
                    </button>
                    <button 
                      type="submit"
                      className="flex-1 px-6 py-4 rounded-2xl font-semibold text-white bg-[#189D91] hover:bg-[#138278] transition-all shadow-lg shadow-[#189D91]/20 cursor-pointer"
                    >
                      Process Payout
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </PageWrapper>
  );
};

export default Wallet;
