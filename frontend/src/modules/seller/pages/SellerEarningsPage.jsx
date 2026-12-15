import React, { useState, useEffect, useMemo } from 'react';
import PageWrapper from '../components/PageWrapper';
import StatCard from '../components/StatCard';
import {
  Wallet as WalletIcon,
  Clock,
  CheckCircle2,
  ShieldCheck,
  Percent,
  RotateCcw,
  AlertTriangle,
  SlidersHorizontal,
  History,
  RefreshCw,
  Download,
  Search,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';
import api from '../../../shared/utils/api';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import Pagination, { usePagination } from '../../../shared/components/Pagination';

const ESCROW_DAYS = 7;

const MODE_META = {
  overview: {
    title: 'Earnings Overview',
    subtitle: 'Complete view of your store earnings, 7-day admin hold, and withdrawable balance',
  },
  orders: {
    title: 'Order-wise Earnings',
    subtitle: 'Net seller earnings, commission, and escrow status for every order',
  },
  pending: {
    title: 'Pending Earnings',
    subtitle: 'Earnings from active orders awaiting customer delivery',
  },
  eligible: {
    title: 'Eligible Earnings',
    subtitle: 'Cleared earnings past the 7-day admin hold period — ready to withdraw',
  },
  'on-hold': {
    title: 'On Hold (7-Day Admin Hold)',
    subtitle: 'Delivered order earnings held for 7 days before becoming eligible for withdrawal',
  },
  commission: {
    title: 'Commission & Fees',
    subtitle: 'Platform commission breakdown across your fulfilled and active orders',
  },
  'return-deductions': {
    title: 'Return Deductions',
    subtitle: 'Wallet deductions for returned or refunded customer orders',
  },
  'loss-recovery': {
    title: 'Loss Recovery',
    subtitle: 'Penalty, cancellation, or dispute recovery entries on your seller account',
  },
  adjustments: {
    title: 'Adjustments',
    subtitle: 'Manual credits, debits, and settlement adjustments by admin',
  },
  'payment-history': {
    title: 'Payment History',
    subtitle: 'Complete ledger of wallet credits, withdrawals, and payout transfers',
  },
};

const getOrderCode = (orderOrId) => {
  if (!orderOrId) return '—';
  if (typeof orderOrId === 'object') {
    return orderOrId.orderNumber || `#${String(orderOrId._id || '').slice(-8).toUpperCase()}`;
  }
  return `#${String(orderOrId).slice(-8).toUpperCase()}`;
};

const getHoldInfo = (deliveredAt) => {
  if (!deliveredAt) return { inHold: false, unlocksAt: null, daysLeft: 0 };
  const deliveredMs = new Date(deliveredAt).getTime();
  const unlocksAt = new Date(deliveredMs + ESCROW_DAYS * 24 * 60 * 60 * 1000);
  const diffMs = unlocksAt.getTime() - Date.now();
  const daysLeft = Math.max(0, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
  return {
    inHold: diffMs > 0,
    unlocksAt,
    daysLeft,
  };
};

const formatTxDescription = (tx) => {
  if (!tx) return 'Wallet Transaction';
  const prod = tx.orderData?.productName;
  const cust = tx.orderData?.customerName;
  const rawDesc = String(tx.description || '');
  const feeMatch = rawDesc.match(/\(inclusive of [^)]+\)/i);
  const feeNote = feeMatch ? ` ${feeMatch[0]}` : '';

  if (prod) {
    const prefix = tx.type === 'refund_debit' ? 'Return deduction: ' : 'Earnings: ';
    return `${prefix}${prod}${cust ? ` • ${cust}` : ''}${feeNote}`;
  }

  // Strip raw 24-char Mongo ObjectId strings from fallback descriptions
  const cleaned = rawDesc
    .replace(/\bfor\s+Order\s+[0-9a-fA-F]{24}\b/gi, '')
    .replace(/\bin\s+Order\s+[0-9a-fA-F]{24}\b/gi, '')
    .replace(/\bOrder\s+#?[0-9a-fA-F]{24}\b/gi, 'Order')
    .replace(/\b[0-9a-fA-F]{24}\b/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return cleaned || 'Wallet Transaction';
};

const SellerEarningsPage = ({ mode = 'overview' }) => {
  const navigate = useNavigate();
  const [wallet, setWallet] = useState({
    pendingBalance: 0,
    withdrawableBalance: 0,
    totalEarnings: 0,
    totalWithdrawn: 0,
    transactions: [],
  });
  const [orders, setOrders] = useState([]);
  const [accountSummary, setAccountSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [claimingId, setClaimingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const resetFilters = () => {
    setSearchTerm('');
    setStatusFilter('all');
    setPaymentFilter('all');
    setStartDate('');
    setEndDate('');
  };

  const hasFilters =
    searchTerm.trim() !== '' ||
    statusFilter !== 'all' ||
    paymentFilter !== 'all' ||
    startDate !== '' ||
    endDate !== '';

  useEffect(() => {
    resetFilters();
  }, [mode]);

  const meta = MODE_META[mode] || MODE_META.overview;

  const fetchData = async (showToast = false) => {
    try {
      setLoading(true);
      const [walletRes, ordersRes, summaryRes] = await Promise.allSettled([
        api.get('/wallets/seller/me'),
        api.get('/orders'),
        api.get('/auth/seller/account-summary'),
      ]);
      if (walletRes.status === 'fulfilled' && walletRes.value?.data?.success) {
        setWallet(walletRes.value.data.data || {});
      }
      if (ordersRes.status === 'fulfilled' && ordersRes.value?.data?.success) {
        setOrders(Array.isArray(ordersRes.value.data.data) ? ordersRes.value.data.data : []);
      }
      if (summaryRes.status === 'fulfilled' && summaryRes.value?.data?.success) {
        setAccountSummary(summaryRes.value.data.data || null);
      }
      if (showToast) toast.success('Earnings updated');
    } catch (err) {
      console.error('Failed to fetch seller earnings:', err);
      toast.error('Failed to load earnings data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const transactions = Array.isArray(wallet.transactions) ? wallet.transactions : [];

  // Map wallet sale_credit transactions by orderId for fast lookup
  const txByOrderId = useMemo(() => {
    const map = {};
    transactions.forEach((tx) => {
      if (tx.type === 'sale_credit' && tx.referenceId) {
        map[String(tx.referenceId)] = tx;
      }
    });
    return map;
  }, [transactions]);

  // Build unified order-wise earnings list
  const orderWiseRows = useMemo(() => {
    return orders
      .filter((o) => !['Cancelled', 'Returned'].includes(o.status))
      .map((order) => {
        const tx = txByOrderId[String(order._id)];
        const gross = Number(
          order.itemsPrice ?? ((order.totalPrice || 0) - (order.taxAmount || 0) - (order.shippingPrice || 0))
        );
        const netEarning = tx ? Number(tx.amount || 0) : Number((gross * 0.9).toFixed(2));
        const commission = Math.max(0, Number((gross - netEarning).toFixed(2)));
        const commRate = gross > 0 ? Math.round((commission / gross) * 100) : 10;

        const isDelivered = order.status === 'Delivered' || Boolean(order.deliveredAt);
        const deliveredAt = order.deliveredAt || (order.status === 'Delivered' ? order.updatedAt : null);
        const hold = getHoldInfo(deliveredAt);

        let escrowStage = 'Pending Delivery';
        if (tx?.claimedAt || tx?.status === 'withdrawn') {
          escrowStage = 'Claimed / Withdrawn';
        } else if (tx?.claimable || tx?.status === 'cleared' || (isDelivered && !hold.inHold)) {
          escrowStage = 'Eligible to Withdraw';
        } else if (isDelivered && hold.inHold) {
          escrowStage = 'On Hold (7-Day Escrow)';
        }

        return {
          _id: order._id,
          orderNumber: getOrderCode(order),
          customerName: order.shippingAddress?.fullName || order.user?.fullName || 'Customer',
          productSummary: order.orderItems?.[0]?.name || 'Order Items',
          itemsCount: order.orderItems?.length || 1,
          orderStatus: order.status,
          paymentMethod: order.paymentMethod || 'Online',
          createdAt: order.createdAt,
          deliveredAt,
          unlocksAt: tx?.orderData?.unlocksAt || hold.unlocksAt,
          daysLeft: hold.daysLeft,
          inHold: isDelivered && (hold.inHold || tx?.status === 'pending'),
          isPendingDelivery: !isDelivered,
          isEligible: !tx?.claimedAt && (tx?.claimable || tx?.status === 'cleared' || (isDelivered && !hold.inHold)),
          grossSubtotal: Number(gross.toFixed(2)),
          commission,
          commRate,
          netEarning,
          escrowStage,
          claimable: Boolean(tx?.claimable),
        };
      });
  }, [orders, txByOrderId]);

  const onHoldOrders = useMemo(() => orderWiseRows.filter((r) => r.inHold), [orderWiseRows]);
  const pendingOrders = useMemo(() => orderWiseRows.filter((r) => r.isPendingDelivery), [orderWiseRows]);
  const eligibleOrders = useMemo(() => orderWiseRows.filter((r) => r.isEligible), [orderWiseRows]);

  const onHoldTotal = useMemo(() => onHoldOrders.reduce((s, r) => s + r.netEarning, 0), [onHoldOrders]);
  const pendingDeliveryTotal = useMemo(() => pendingOrders.reduce((s, r) => s + r.netEarning, 0), [pendingOrders]);
  const eligibleTotal = Number(wallet.withdrawableBalance || 0);
  const totalCommission = useMemo(() => orderWiseRows.reduce((s, r) => s + r.commission, 0), [orderWiseRows]);

  const returnDeductions = useMemo(
    () => transactions.filter((t) => t.type === 'refund_debit' || String(t.type || '').includes('refund')),
    [transactions]
  );
  const lossRecoveries = useMemo(
    () =>
      transactions.filter((t) =>
        ['loss', 'penalty', 'recovery', 'chargeback'].some((k) => String(t.type || '').toLowerCase().includes(k))
      ),
    [transactions]
  );
  const adjustments = useMemo(
    () =>
      transactions.filter((t) =>
        ['adjustment', 'manual_credit', 'manual_debit', 'bonus'].some((k) =>
          String(t.type || '').toLowerCase().includes(k)
        )
      ),
    [transactions]
  );

  const handleClaimOrder = async (orderId) => {
    try {
      setClaimingId(orderId);
      const { data } = await api.post(`/wallets/seller/claim/${orderId}`);
      if (data?.success) {
        toast.success('Earning moved to withdrawable balance!');
        fetchData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || err.response?.data?.error || 'Unable to claim yet');
    } finally {
      setClaimingId(null);
    }
  };

  const formatDate = (val) => {
    if (!val) return '—';
    return new Date(val).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  // Pick rows for active mode + apply filters & search
  const activeRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    let base = orderWiseRows;
    if (mode === 'pending') base = pendingOrders;
    else if (mode === 'eligible') base = eligibleOrders;
    else if (mode === 'on-hold') base = onHoldOrders;
    else if (mode === 'return-deductions') base = returnDeductions;
    else if (mode === 'loss-recovery') base = lossRecoveries;
    else if (mode === 'adjustments') base = adjustments;
    else if (mode === 'payment-history') base = [...transactions].reverse();

    return base
      .filter((row) => {
        if (statusFilter !== 'all') {
          const st = String(row.orderStatus || row.status || row.escrowStage || '').toLowerCase();
          if (!st.includes(statusFilter.toLowerCase())) return false;
        }
        if (paymentFilter !== 'all' && row.paymentMethod) {
          if (String(row.paymentMethod).toLowerCase() !== paymentFilter.toLowerCase()) return false;
        }
        if (startDate && row.createdAt) {
          const d = new Date(row.createdAt);
          const s = new Date(startDate);
          s.setHours(0, 0, 0, 0);
          if (d < s) return false;
        }
        if (endDate && row.createdAt) {
          const d = new Date(row.createdAt);
          const e = new Date(endDate);
          e.setHours(23, 59, 59, 999);
          if (d > e) return false;
        }
        if (q) {
          return JSON.stringify(row).toLowerCase().includes(q);
        }
        return true;
      });
  }, [
    mode,
    searchTerm,
    statusFilter,
    paymentFilter,
    startDate,
    endDate,
    orderWiseRows,
    pendingOrders,
    eligibleOrders,
    onHoldOrders,
    returnDeductions,
    lossRecoveries,
    adjustments,
    transactions,
  ]);

  const { pageItems: pagedRows, paginationProps } = usePagination(
    activeRows,
    10,
    `${mode}-${searchTerm}-${statusFilter}-${paymentFilter}-${startDate}-${endDate}`
  );

  const exportCsv = () => {
    if (!activeRows.length) {
      toast.error('No records to export');
      return;
    }
    const isTxMode = ['return-deductions', 'loss-recovery', 'adjustments', 'payment-history'].includes(mode);
    const headers = isTxMode
      ? ['Type', 'Description', 'Amount', 'Status', 'Date']
      : ['Order', 'Customer', 'Gross', 'Commission %', 'Commission Fee', 'Net Earning', 'Stage', 'Date'];
    const rows = isTxMode
      ? activeRows.map((t) => [
          t.type,
          formatTxDescription(t),
          t.amount,
          t.status,
          formatDate(t.createdAt),
        ])
      : activeRows.map((r) => [
          r.orderNumber,
          r.customerName,
          r.grossSubtotal,
          `${r.commRate}%`,
          r.commission,
          r.netEarning,
          r.escrowStage,
          formatDate(r.createdAt),
        ]);
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${v ?? ''}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `seller_${mode}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Exported CSV!');
  };

  const isTxView = ['return-deductions', 'loss-recovery', 'adjustments', 'payment-history'].includes(mode);

  return (
    <PageWrapper>
      <div className="w-full space-y-6 pb-12">
        {/* Header */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-seller-primary">
              My Earnings &amp; Payments • {meta.title}
            </p>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">{meta.title}</h1>
            <p className="text-sm text-slate-500 mt-0.5">{meta.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => fetchData(true)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Download size={14} />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => navigate('/seller/wallet')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-seller-primary text-white text-xs font-semibold hover:bg-seller-dark shadow-sm"
            >
              Withdraw Funds <ArrowRight size={14} />
            </button>
          </div>
        </div>

        {/* 7-Day Escrow Policy Banner on On Hold / Eligible */}
        {(mode === 'on-hold' || mode === 'eligible' || mode === 'overview') && (
          <div className="bg-teal-50/70 border border-teal-100 rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <ShieldCheck size={20} className="text-[#189D91] shrink-0" />
              <p className="text-xs text-slate-700">
                <strong className="text-slate-900">7-Day Admin Hold Policy:</strong> Order earnings stay <strong>On Hold</strong> for <strong>7 days</strong> after customer delivery (return window). Once 7 days complete, they move to <strong>Eligible Earnings</strong> for withdrawal.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate(mode === 'on-hold' ? '/seller/earnings/eligible' : '/seller/earnings/on-hold')}
              className="text-xs font-bold text-[#189D91] hover:underline whitespace-nowrap"
            >
              {mode === 'on-hold' ? 'View Eligible Earnings →' : 'View On Hold (7 Days) →'}
            </button>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          <StatCard
            icon={WalletIcon}
            label="Eligible / Withdrawable"
            value={`₹${eligibleTotal.toLocaleString('en-IN')}`}
            onClick={() => navigate('/seller/wallet')}
            linkLabel="Withdraw"
          />
          <StatCard
            icon={ShieldCheck}
            label="On Hold (7-Day Escrow)"
            value={`₹${onHoldTotal.toLocaleString('en-IN')}`}
            onClick={() => navigate('/seller/earnings/on-hold')}
            linkLabel={`${onHoldOrders.length} orders`}
          />
          <StatCard
            icon={Clock}
            label="Pending Delivery"
            value={`₹${pendingDeliveryTotal.toLocaleString('en-IN')}`}
            onClick={() => navigate('/seller/earnings/pending')}
            linkLabel={`${pendingOrders.length} orders`}
          />
          <StatCard
            icon={Percent}
            label="Commission Deducted"
            value={`₹${totalCommission.toLocaleString('en-IN')}`}
            onClick={() => navigate('/seller/earnings/commission')}
            linkLabel="Details"
          />
        </div>

        {/* Search & Filter Toolbar */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                type="text"
                placeholder="Search order #, customer, product, or description..."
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
                {activeRows.length} {activeRows.length === 1 ? 'record' : 'records'}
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
              <option value="processing">Processing</option>
              <option value="packed">Packed</option>
              <option value="shipped">Shipped</option>
              <option value="delivered">Delivered</option>
              <option value="cleared">Cleared</option>
            </select>

            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="w-full min-w-0 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-none focus:border-seller-primary"
            >
              <option value="all">All Payment Modes</option>
              <option value="Online">Online</option>
              <option value="COD">COD</option>
              <option value="Wallet">Wallet</option>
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

        {/* Main Table */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-16 text-center">
              <div className="w-10 h-10 border-4 border-seller-light border-t-seller-primary rounded-full animate-spin mx-auto" />
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mt-4">
                Loading earnings...
              </p>
            </div>
          ) : activeRows.length === 0 ? (
            <div className="p-14 text-center space-y-2">
              <p className="text-base font-semibold text-slate-900">No records in {meta.title}</p>
              <p className="text-xs text-slate-500">
                {mode === 'on-hold'
                  ? 'No delivered orders are currently within the 7-day admin hold period.'
                  : mode === 'eligible'
                  ? 'No cleared order payouts are waiting to be claimed right now.'
                  : 'Records will appear here as orders and wallet transactions are processed.'}
              </p>
            </div>
          ) : isTxView ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50/70 border-b border-slate-100">
                  <tr>
                    <th className="px-5 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Type</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Description</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Status</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Date</th>
                    <th className="px-5 py-4 text-[11px] font-semibold text-slate-500 uppercase text-right whitespace-nowrap">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedRows.map((tx, idx) => (
                    <tr key={tx._id || idx} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold capitalize">
                          {String(tx.type || 'transaction').replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-sm text-slate-800 max-w-md truncate">
                        {formatTxDescription(tx)}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold capitalize bg-teal-50 text-teal-700">
                          {tx.status || 'completed'}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-500 whitespace-nowrap">
                        {formatDate(tx.createdAt)}
                      </td>
                      <td className="px-5 py-4 text-right text-sm font-bold text-slate-900 whitespace-nowrap">
                        ₹{Number(tx.amount || 0).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50/70 border-b border-slate-100">
                  <tr>
                    <th className="px-5 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Order</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Customer</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase text-right whitespace-nowrap">Order Value</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase text-right whitespace-nowrap">Commission</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase text-right whitespace-nowrap">Net Earning</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">
                      {mode === 'on-hold' ? '7-Day Release' : 'Escrow Status'}
                    </th>
                    <th className="px-5 py-4 text-[11px] font-semibold text-slate-500 uppercase text-right whitespace-nowrap">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedRows.map((row) => (
                    <tr key={row._id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4 whitespace-nowrap">
                        <p className="text-sm font-bold text-slate-900">{row.orderNumber}</p>
                        <p className="text-xs text-slate-500 truncate max-w-[180px]">{row.productSummary}</p>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <p className="text-sm font-semibold text-slate-800">{row.customerName}</p>
                        <p className="text-[11px] text-slate-400">{formatDate(row.createdAt)}</p>
                      </td>
                      <td className="px-4 py-4 text-right text-sm font-semibold text-slate-900 whitespace-nowrap">
                        ₹{row.grossSubtotal.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-4 text-right whitespace-nowrap">
                        <p className="text-sm font-semibold text-rose-600">-₹{row.commission.toLocaleString('en-IN')}</p>
                        <p className="text-[11px] text-slate-400">{row.commRate}% fee</p>
                      </td>
                      <td className="px-4 py-4 text-right text-sm font-bold text-emerald-600 whitespace-nowrap">
                        ₹{row.netEarning.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        {row.inHold ? (
                          <div>
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-100">
                              <Clock size={12} /> {row.daysLeft} {row.daysLeft === 1 ? 'day' : 'days'} left
                            </span>
                            {row.unlocksAt && (
                              <p className="text-[11px] text-slate-400 mt-0.5">
                                Releases {formatDate(row.unlocksAt)}
                              </p>
                            )}
                          </div>
                        ) : row.isEligible ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100">
                            <CheckCircle2 size={12} /> Eligible to Withdraw
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                            {row.escrowStage}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {row.claimable && (
                            <button
                              type="button"
                              onClick={() => handleClaimOrder(row._id)}
                              disabled={claimingId === row._id}
                              className="px-3 py-1.5 rounded-lg bg-seller-primary text-white text-xs font-semibold hover:bg-seller-dark disabled:opacity-50"
                            >
                              {claimingId === row._id ? 'Claiming...' : 'Claim'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => navigate(`/seller/orders/${row._id}`)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            View <ExternalLink size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pagination {...paginationProps} />
        </div>
      </div>
    </PageWrapper>
  );
};

export default SellerEarningsPage;
