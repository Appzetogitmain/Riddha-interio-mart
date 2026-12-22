import React, { useState, useMemo } from 'react';
import {
  FiCreditCard,
  FiPlus,
  FiArrowDownLeft,
  FiArrowUpRight,
  FiRefreshCw,
  FiCheckCircle,
  FiClock,
  FiXCircle,
  FiX,
  FiSmartphone,
  FiHome,
  FiTrendingUp,
  FiGift,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import api from '../../../shared/utils/api';

const QUICK_RECHARGE_AMOUNTS = [500, 1000, 2500, 5000];

const loadRazorpayScript = () =>
  new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

const TX_LABELS = {
  refund_credit: 'Return Refund Credit',
  wallet_recharge: 'Wallet Recharge',
  referral_bonus: 'Referral Bonus',
  signup_bonus: 'Signup Bonus',
  purchase_debit: 'Order Purchase Debit',
  withdrawal_debit: 'Wallet Withdrawal',
  manual_adjustment: 'Wallet Adjustment',
};

const UserWalletSection = ({
  balance = 0,
  transactions = [],
  withdrawals = [],
  loading = false,
  user = {},
  onWalletUpdate,
}) => {
  const [txFilter, setTxFilter] = useState('all'); // all | credits | debits

  // Recharge Modal State
  const [showRechargeModal, setShowRechargeModal] = useState(false);
  const [rechargeAmount, setRechargeAmount] = useState('1000');
  const [recharging, setRecharging] = useState(false);

  // Withdraw Modal State
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [payoutMethod, setPayoutMethod] = useState('upi');
  const [upiId, setUpiId] = useState('');
  const [accountHolderName, setAccountHolderName] = useState(user?.fullName || user?.name || '');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [bankName, setBankName] = useState('');
  const [withdrawing, setWithdrawing] = useState(false);

  const stats = useMemo(() => {
    let totalCredited = 0;
    let totalDebited = 0;
    let referralEarnings = 0;
    let signupBonuses = 0;
    let refundCredits = 0;
    let rechargeTotal = 0;
    let withdrawnTotal = 0;
    let thisMonthEarnings = 0;

    const now = new Date();
    const curMonth = now.getMonth();
    const curYear = now.getFullYear();

    transactions.forEach((tx) => {
      if (tx.status !== 'active') return;
      const amt = Number(tx.amount || 0);
      if (amt > 0) {
        totalCredited += amt;
        if (tx.type === 'referral_bonus') referralEarnings += amt;
        else if (tx.type === 'signup_bonus') signupBonuses += amt;
        else if (tx.type === 'refund_credit') refundCredits += amt;
        else if (tx.type === 'wallet_recharge') rechargeTotal += amt;

        if (tx.type === 'referral_bonus' || tx.type === 'signup_bonus') {
          const txDate = new Date(tx.createdAt);
          if (txDate.getMonth() === curMonth && txDate.getFullYear() === curYear) {
            thisMonthEarnings += amt;
          }
        }
      } else {
        const absAmt = Math.abs(amt);
        totalDebited += absAmt;
        if (tx.type === 'withdrawal_debit') withdrawnTotal += absAmt;
      }
    });

    const totalRewardEarnings = referralEarnings + signupBonuses;
    return {
      totalCredited,
      totalDebited,
      referralEarnings,
      signupBonuses,
      refundCredits,
      rechargeTotal,
      withdrawnTotal,
      totalRewardEarnings,
      thisMonthEarnings,
    };
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    if (txFilter === 'credits') return transactions.filter((t) => t.amount > 0);
    if (txFilter === 'debits') return transactions.filter((t) => t.amount < 0);
    return transactions;
  }, [transactions, txFilter]);

  const handleRechargeSubmit = async (e) => {
    e.preventDefault();
    const numericAmount = Number(rechargeAmount);
    if (!Number.isFinite(numericAmount) || numericAmount < 10) {
      toast.error('Minimum recharge amount is ₹10');
      return;
    }

    setRecharging(true);
    try {
      const { data } = await api.post('/wallets/user/recharge/create-order', {
        amount: numericAmount,
      });
      if (!data?.success) {
        toast.error(data?.error || 'Failed to initiate recharge');
        setRecharging(false);
        return;
      }

      if (data.razorpayConfigured && data.order) {
        const loaded = await loadRazorpayScript();
        if (!loaded) {
          toast.error('Failed to load Razorpay Checkout');
          setRecharging(false);
          return;
        }
        const options = {
          key: data.key,
          amount: data.order.amount,
          currency: data.order.currency || 'INR',
          name: 'Riddha Interior Mart',
          description: 'Riddha Wallet Recharge',
          order_id: data.order.id,
          prefill: {
            name: user?.fullName || user?.name || '',
            email: user?.email || '',
            contact: user?.phone || user?.mobileNumber || '',
          },
          theme: { color: '#189D91' },
          handler: async (response) => {
            try {
              const verifyRes = await api.post('/wallets/user/recharge/verify', {
                amount: numericAmount,
                paymentMethod: 'Razorpay',
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              });
              if (verifyRes.data?.success) {
                onWalletUpdate?.(verifyRes.data.data);
                toast.success(`₹${numericAmount.toLocaleString('en-IN')} added to your wallet!`);
                setShowRechargeModal(false);
              }
            } catch (err) {
              toast.error(err.response?.data?.error || 'Payment verification failed');
            } finally {
              setRecharging(false);
            }
          },
          modal: {
            ondismiss: () => setRecharging(false),
          },
        };
        const rzp = new window.Razorpay(options);
        rzp.open();
      } else {
        const verifyRes = await api.post('/wallets/user/recharge/verify', {
          amount: numericAmount,
          paymentMethod: 'Online',
          mockOrderId: data.mockOrderId,
        });
        if (verifyRes.data?.success) {
          onWalletUpdate?.(verifyRes.data.data);
          toast.success(`₹${numericAmount.toLocaleString('en-IN')} added to your wallet!`);
          setShowRechargeModal(false);
        }
        setRecharging(false);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Wallet recharge failed');
      setRecharging(false);
    }
  };

  const handleWithdrawSubmit = async (e) => {
    e.preventDefault();
    const numericAmount = Number(withdrawAmount);
    if (!Number.isFinite(numericAmount) || numericAmount < 1) {
      toast.error('Please enter a valid withdrawal amount');
      return;
    }
    if (numericAmount > Number(balance || 0)) {
      toast.error('Insufficient wallet balance');
      return;
    }

    setWithdrawing(true);
    try {
      const { data } = await api.post('/wallets/user/withdraw', {
        amount: numericAmount,
        payoutMethod,
        upiId,
        accountHolderName,
        accountNumber,
        ifscCode,
        bankName,
      });
      if (data?.success) {
        onWalletUpdate?.(data.data);
        toast.success('Withdrawal request submitted successfully!');
        setShowWithdrawModal(false);
        setWithdrawAmount('');
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to submit withdrawal request');
    } finally {
      setWithdrawing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Wallet Overview Card */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-5 sm:p-6 space-y-5">
        <div className="bg-gradient-to-br from-[#189D91] to-[#0E746C] rounded-2xl p-5 sm:p-6 text-white shadow-md flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <p className="text-[11px] font-black uppercase tracking-widest text-white/80 flex items-center gap-1.5">
              <FiCreditCard size={14} /> Riddha Wallet Balance
            </p>
            <h3 className="text-3xl sm:text-4xl font-sans font-black tracking-tight">
              {balance === null ? '...' : `₹${Number(balance || 0).toLocaleString('en-IN')}`}
            </h3>
            <p className="text-xs text-white/85 max-w-md">
              Use your balance for any product order at checkout or withdraw return refunds directly to your Bank Account or UPI ID.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowRechargeModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white text-[#0E746C] hover:bg-teal-50 font-black text-xs shadow-sm transition-colors cursor-pointer"
            >
              <FiPlus size={15} /> Recharge Wallet
            </button>
            <button
              type="button"
              disabled={!balance || Number(balance) <= 0}
              onClick={() => setShowWithdrawModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 font-black text-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <FiArrowUpRight size={15} /> Withdraw
            </button>
          </div>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-100">
            <p className="text-[10px] font-black uppercase tracking-wider text-emerald-700">Total Credited</p>
            <p className="text-lg font-extrabold text-slate-900 mt-1">
              ₹{stats.totalCredited.toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-slate-500">Refunds, recharges &amp; bonuses</p>
          </div>
          <div className="p-4 rounded-xl bg-rose-50/60 border border-rose-100">
            <p className="text-[10px] font-black uppercase tracking-wider text-rose-700">Total Used / Withdrawn</p>
            <p className="text-lg font-extrabold text-slate-900 mt-1">
              ₹{stats.totalDebited.toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-slate-500">Order payments &amp; bank payouts</p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80">
            <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">Withdrawal Requests</p>
            <p className="text-lg font-extrabold text-slate-900 mt-1">{withdrawals.length}</p>
            <p className="text-[11px] text-slate-500">
              {withdrawals.filter((w) => w.status === 'Pending').length} pending approval
            </p>
          </div>
        </div>
      </div>

      {/* Earnings Overview Section */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-3">
          <div>
            <h4 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
              <FiTrendingUp className="text-[#189D91]" size={18} />
              Earnings Overview
            </h4>
            <p className="text-xs text-gray-500">
              Breakdown of your referral rewards, signup bonuses, refunds, and payouts
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-teal-50 text-[#0E746C] border border-teal-100 px-3 py-1 rounded-full">
            <FiGift size={12} />
            This Month: ₹{stats.thisMonthEarnings.toLocaleString('en-IN')}
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-teal-50/60 border border-teal-100">
            <p className="text-[10px] font-black uppercase tracking-wider text-[#0E746C]">Total Rewards Earned</p>
            <p className="text-lg font-extrabold text-slate-900 mt-1">
              ₹{stats.totalRewardEarnings.toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-slate-500">
              {user?.referralCount ? `${user.referralCount} referrals` : 'Referrals & signup'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-indigo-50/60 border border-indigo-100">
            <p className="text-[10px] font-black uppercase tracking-wider text-indigo-700">Referral Earnings</p>
            <p className="text-lg font-extrabold text-slate-900 mt-1">
              ₹{stats.referralEarnings.toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-slate-500">From friend invites</p>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-100">
            <p className="text-[10px] font-black uppercase tracking-wider text-amber-700">Refunds Credited</p>
            <p className="text-lg font-extrabold text-slate-900 mt-1">
              ₹{stats.refundCredits.toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-slate-500">Return &amp; order refunds</p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
            <p className="text-[10px] font-black uppercase tracking-wider text-slate-600">Total Withdrawn</p>
            <p className="text-lg font-extrabold text-slate-900 mt-1">
              ₹{stats.withdrawnTotal.toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-slate-500">
              Recharged: ₹{stats.rechargeTotal.toLocaleString('en-IN')}
            </p>
          </div>
        </div>
      </div>

      {/* Withdrawal Requests History */}
      {withdrawals.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <div>
              <h4 className="text-sm sm:text-base font-extrabold text-slate-900">Withdrawal Requests</h4>
              <p className="text-xs text-gray-500">Bank &amp; UPI payouts requested from your wallet</p>
            </div>
            <span className="text-[11px] font-bold bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full">
              {withdrawals.length} requests
            </span>
          </div>

          <div className="space-y-2.5">
            {withdrawals.map((wd) => (
              <div
                key={wd._id}
                className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/50 text-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-[#189D91] shrink-0">
                    {wd.payoutMethod === 'upi' ? <FiSmartphone size={16} /> : <FiHome size={16} />}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 truncate">
                      {wd.payoutMethod === 'upi'
                        ? `UPI: ${wd.upiId}`
                        : `${wd.accountHolderName} • A/C ••••${String(wd.accountNumber || '').slice(-4)} (${wd.ifscCode})`}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {new Date(wd.createdAt).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                      {wd.transactionRef ? ` • Ref: ${wd.transactionRef}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-black text-slate-900 text-sm">
                    ₹{Number(wd.amount || 0).toLocaleString('en-IN')}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                      wd.status === 'Approved'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : wd.status === 'Rejected'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}
                  >
                    {wd.status === 'Approved' ? (
                      <FiCheckCircle size={11} />
                    ) : wd.status === 'Rejected' ? (
                      <FiXCircle size={11} />
                    ) : (
                      <FiClock size={11} />
                    )}
                    {wd.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Transaction History & Credit Ledger */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
          <div>
            <h4 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
              <FiCreditCard className="text-[#189D91]" /> Transaction History &amp; Credit Ledger
            </h4>
            <p className="text-xs text-gray-500">
              Complete record of return refunds, wallet recharges, withdrawals, and order payments.
            </p>
          </div>
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-bold">
            {[
              { id: 'all', label: `All (${transactions.length})` },
              { id: 'credits', label: 'Credits' },
              { id: 'debits', label: 'Debits' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTxFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  txFilter === tab.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
            <FiRefreshCw className="animate-spin text-[#189D91]" size={20} />
            <span>Loading wallet transactions...</span>
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-slate-200 rounded-2xl bg-slate-50/50 space-y-2">
            <FiCreditCard className="mx-auto text-slate-300" size={28} />
            <p className="text-sm font-bold text-slate-800">No Transactions Yet</p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Refund credits, wallet recharges, order payments, and withdrawals will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredTransactions.map((tx, idx) => {
              const isCredit = Number(tx.amount) >= 0;
              return (
                <div
                  key={tx._id || idx}
                  className="py-3.5 flex items-center justify-between gap-4 text-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isCredit ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
                      }`}
                    >
                      {isCredit ? <FiArrowDownLeft size={16} /> : <FiArrowUpRight size={16} />}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{tx.description}</p>
                      <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] text-slate-500">
                        <span className="font-semibold text-[#189D91]">
                          {TX_LABELS[tx.type] || 'Wallet Transaction'}
                        </span>
                        <span>&bull;</span>
                        <span>
                          {new Date(tx.createdAt).toLocaleString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`text-sm font-black ${
                        isCredit ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {isCredit ? '+' : '-'}₹{Math.abs(Number(tx.amount || 0)).toLocaleString('en-IN')}
                    </p>
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                      {tx.status || 'active'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recharge Wallet Modal */}
      {showRechargeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-100">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-black uppercase tracking-wider text-[#189D91]">
                  Add Money
                </p>
                <h3 className="text-base font-extrabold text-slate-900">Recharge Riddha Wallet</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowRechargeModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
              >
                <FiX size={18} />
              </button>
            </div>

            <form onSubmit={handleRechargeSubmit} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Quick Select Amount
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {QUICK_RECHARGE_AMOUNTS.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setRechargeAmount(String(amt))}
                      className={`py-2 rounded-xl font-bold border transition-all cursor-pointer ${
                        Number(rechargeAmount) === amt
                          ? 'bg-[#189D91] text-white border-[#189D91]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#189D91]'
                      }`}
                    >
                      ₹{amt.toLocaleString('en-IN')}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Recharge Amount (₹)
                </label>
                <input
                  type="number"
                  min="10"
                  max="500000"
                  required
                  value={rechargeAmount}
                  onChange={(e) => setRechargeAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold text-slate-900 outline-none focus:bg-white focus:border-[#189D91]"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRechargeModal(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={recharging}
                  className="px-5 py-2.5 rounded-xl bg-[#189D91] hover:bg-[#14847a] text-white text-xs font-black cursor-pointer disabled:opacity-50"
                >
                  {recharging
                    ? 'Processing...'
                    : `Add ₹${Number(rechargeAmount || 0).toLocaleString('en-IN')}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Withdraw Money Modal */}
      {showWithdrawModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-100">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-black uppercase tracking-wider text-[#189D91]">
                  Available: ₹{Number(balance || 0).toLocaleString('en-IN')}
                </p>
                <h3 className="text-base font-extrabold text-slate-900">Withdraw to Bank / UPI</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowWithdrawModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
              >
                <FiX size={18} />
              </button>
            </div>

            <form onSubmit={handleWithdrawSubmit} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Withdrawal Amount (₹)
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min="1"
                    max={Number(balance || 0)}
                    required
                    value={withdrawAmount}
                    onChange={(e) => setWithdrawAmount(e.target.value)}
                    placeholder="Enter amount"
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold text-slate-900 outline-none focus:bg-white focus:border-[#189D91]"
                  />
                  <button
                    type="button"
                    onClick={() => setWithdrawAmount(String(balance || 0))}
                    className="px-3 py-2 rounded-xl bg-teal-50 text-[#189D91] font-black hover:bg-teal-100 cursor-pointer"
                  >
                    MAX
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Payout Method
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPayoutMethod('upi')}
                    className={`py-2.5 px-3 rounded-xl font-bold border flex items-center justify-center gap-1.5 cursor-pointer ${
                      payoutMethod === 'upi'
                        ? 'bg-[#189D91] text-white border-[#189D91]'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    <FiSmartphone size={14} /> UPI ID
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayoutMethod('bank')}
                    className={`py-2.5 px-3 rounded-xl font-bold border flex items-center justify-center gap-1.5 cursor-pointer ${
                      payoutMethod === 'bank'
                        ? 'bg-[#189D91] text-white border-[#189D91]'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    <FiHome size={14} /> Bank Account
                  </button>
                </div>
              </div>

              {payoutMethod === 'upi' ? (
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    UPI ID
                  </label>
                  <input
                    type="text"
                    required
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="e.g. yourname@okicici"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900 outline-none focus:bg-white focus:border-[#189D91]"
                  />
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Account Holder Name
                    </label>
                    <input
                      type="text"
                      required
                      value={accountHolderName}
                      onChange={(e) => setAccountHolderName(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900 outline-none focus:bg-white focus:border-[#189D91]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Account Number
                    </label>
                    <input
                      type="text"
                      required
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900 outline-none focus:bg-white focus:border-[#189D91]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        IFSC Code
                      </label>
                      <input
                        type="text"
                        required
                        value={ifscCode}
                        onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                        placeholder="e.g. HDFC0001234"
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900 outline-none focus:bg-white focus:border-[#189D91]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Bank Name (Optional)
                      </label>
                      <input
                        type="text"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        placeholder="e.g. HDFC Bank"
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900 outline-none focus:bg-white focus:border-[#189D91]"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowWithdrawModal(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={withdrawing}
                  className="px-5 py-2.5 rounded-xl bg-[#189D91] hover:bg-[#14847a] text-white text-xs font-black cursor-pointer disabled:opacity-50"
                >
                  {withdrawing ? 'Submitting...' : 'Submit Withdrawal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserWalletSection;
