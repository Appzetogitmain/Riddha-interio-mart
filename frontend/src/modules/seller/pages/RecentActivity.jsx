import React, { useState, useEffect, useMemo } from 'react';
import PageWrapper from '../components/PageWrapper';
import {
  Activity,
  ShoppingCart,
  Bell,
  Wallet,
  RefreshCw,
  Clock,
  Search,
  RotateCcw,
  Eye,
} from 'lucide-react';
import api from '../../../shared/utils/api';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import Pagination, { usePagination } from '../../../shared/components/Pagination';

const RecentActivity = () => {
  const [filter, setFilter] = useState('all'); // all | orders | settlements | notifications
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [orders, setOrders] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const fetchActivity = async () => {
    try {
      setLoading(true);
      const [ordersRes, notifRes, walletRes] = await Promise.allSettled([
        api.get('/orders'),
        api.get('/notifications'),
        api.get('/wallets/seller/me'),
      ]);

      if (ordersRes.status === 'fulfilled') {
        const list = ordersRes.value?.data?.data || ordersRes.value?.data?.orders || [];
        setOrders(Array.isArray(list) ? list : []);
      }
      if (notifRes.status === 'fulfilled') {
        const list = notifRes.value?.data?.data || notifRes.value?.data?.notifications || [];
        setNotifications(Array.isArray(list) ? list : []);
      }
      if (walletRes.status === 'fulfilled') {
        const txns = walletRes.value?.data?.data?.transactions || [];
        setTransactions(Array.isArray(txns) ? txns : []);
      }
    } catch (err) {
      console.error('Failed to fetch recent activity:', err);
      toast.error('Failed to load recent activity');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchActivity();
  }, []);

  const resetFilters = () => {
    setSearchTerm('');
    setStatusFilter('all');
    setStartDate('');
    setEndDate('');
  };

  const hasFilters =
    searchTerm.trim() !== '' || statusFilter !== 'all' || startDate !== '' || endDate !== '';

  const timeline = useMemo(() => {
    const items = [];

    orders.forEach((ord) => {
      const code = ord.orderNumber || `#${String(ord._id || '').slice(-8).toUpperCase()}`;
      const firstItem = ord.orderItems?.[0]?.name || 'Order Items';
      const extraCount = Math.max(0, (ord.orderItems?.length || 1) - 1);
      items.push({
        id: `ord-${ord._id}`,
        category: 'orders',
        typeLabel: 'Order',
        reference: code,
        itemSummary: `${firstItem}${extraCount > 0 ? ` +${extraCount} more` : ''}`,
        party: ord.shippingAddress?.fullName || ord.user?.fullName || 'Customer',
        partyMeta: [ord.shippingAddress?.city, ord.paymentMethod].filter(Boolean).join(' • '),
        amount: Number(ord.totalPrice || 0),
        status: ord.status || 'Pending',
        time: ord.updatedAt || ord.createdAt,
        path: `/seller/orders/${ord._id}`,
        icon: ShoppingCart,
        badgeClass: 'bg-blue-50 text-blue-600',
      });
    });

    transactions.forEach((txn, idx) => {
      items.push({
        id: `txn-${txn._id || idx}`,
        category: 'settlements',
        typeLabel: 'Settlement',
        reference: txn.orderData?.orderNumber || String(txn.type || 'Transaction').replace(/_/g, ' '),
        itemSummary: txn.orderData?.productName || 'Wallet Transaction',
        party: txn.orderData?.customerName || 'Store Wallet',
        partyMeta: String(txn.type || '').replace(/_/g, ' '),
        amount: Number(txn.amount || 0),
        status: txn.status || 'Pending',
        time: txn.createdAt || txn.date,
        path: '/seller/dashboard/upcoming-settlements',
        icon: Wallet,
        badgeClass: 'bg-emerald-50 text-emerald-600',
      });
    });

    notifications.forEach((n) => {
      items.push({
        id: `notif-${n._id}`,
        category: 'notifications',
        typeLabel: 'Notification',
        reference: n.title || 'Store Alert',
        itemSummary: n.message || n.body || '',
        party: 'System Notification',
        partyMeta: n.type || 'Alert',
        amount: null,
        status: n.isRead ? 'Read' : 'Unread',
        time: n.createdAt,
        path: '/seller/notifications',
        icon: Bell,
        badgeClass: 'bg-amber-50 text-amber-600',
      });
    });

    const q = searchTerm.trim().toLowerCase();

    return items
      .filter((item) => filter === 'all' || item.category === filter)
      .filter((item) => statusFilter === 'all' || String(item.status).toLowerCase() === statusFilter.toLowerCase())
      .filter((item) => {
        if (startDate) {
          const d = new Date(item.time);
          const s = new Date(startDate);
          s.setHours(0, 0, 0, 0);
          if (d < s) return false;
        }
        if (endDate) {
          const d = new Date(item.time);
          const e = new Date(endDate);
          e.setHours(23, 59, 59, 999);
          if (d > e) return false;
        }
        return true;
      })
      .filter((item) => {
        if (!q) return true;
        return `${item.reference} ${item.itemSummary} ${item.party} ${item.partyMeta} ${item.status}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => new Date(b.time || 0) - new Date(a.time || 0));
  }, [orders, transactions, notifications, filter, statusFilter, startDate, endDate, searchTerm]);

  const statusOptions = useMemo(() => {
    const vals = timeline.map((t) => t.status).filter(Boolean);
    return [...new Set(['Pending', 'Processing', 'Packed', 'Shipped', 'Delivered', 'Cancelled', 'Cleared', ...vals])];
  }, [timeline]);

  const { pageItems: pagedRows, paginationProps } = usePagination(
    timeline,
    10,
    `${filter}-${statusFilter}-${searchTerm}-${startDate}-${endDate}`
  );

  const formatTime = (dateVal) => {
    if (!dateVal) return '—';
    return new Date(dateVal).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <PageWrapper>
      <div className="w-full space-y-6 pb-10">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-seller-primary">
              Dashboard • Recent Activity
            </p>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">Recent Activity</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Order details, settlement updates, and store notifications in one table.
            </p>
          </div>
          <button
            onClick={fetchActivity}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors self-start sm:self-auto"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'all', label: 'All Activity' },
            { id: 'orders', label: 'Orders' },
            { id: 'settlements', label: 'Settlements' },
            { id: 'notifications', label: 'Notifications' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                filter === tab.id
                  ? 'bg-seller-primary text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search & Filter Toolbar */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                type="text"
                placeholder="Search order #, product, customer, or alert..."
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
                {timeline.length} {timeline.length === 1 ? 'record' : 'records'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full min-w-0 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-none focus:border-seller-primary"
            >
              <option value="all">All Statuses</option>
              {statusOptions.map((st) => (
                <option key={st} value={st}>{st}</option>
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

        {/* Activity Table */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          {pagedRows.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50/70 border-b border-slate-100">
                  <tr>
                    <th className="px-5 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Type</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Order / Reference</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Customer / Details</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Status</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase text-right whitespace-nowrap">Amount</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase whitespace-nowrap">Date</th>
                    <th className="px-5 py-4 text-[11px] font-semibold text-slate-500 uppercase text-right whitespace-nowrap">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedRows.map((item) => {
                    const Icon = item.icon;
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-5 py-4 whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${item.badgeClass}`}>
                            <Icon size={12} />
                            {item.typeLabel}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <p className="text-sm font-bold text-slate-900 whitespace-nowrap">{item.reference}</p>
                          <p className="text-xs text-slate-500 truncate max-w-[240px]">{item.itemSummary}</p>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <p className="text-sm font-semibold text-slate-800">{item.party}</p>
                          {item.partyMeta && <p className="text-[11px] text-slate-400 capitalize">{item.partyMeta}</p>}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <span className="px-2.5 py-1 rounded-full text-xs font-semibold capitalize bg-slate-100 text-slate-700">
                            {item.status}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-right text-sm font-bold text-slate-900 whitespace-nowrap">
                          {item.amount !== null ? `₹${item.amount.toLocaleString('en-IN')}` : '—'}
                        </td>
                        <td className="px-4 py-4 text-xs text-slate-500 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1">
                            <Clock size={12} className="text-slate-400" />
                            {formatTime(item.time)}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => item.path && navigate(item.path)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Eye size={13} /> View
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-14 text-center flex flex-col items-center gap-3">
              <div className="w-14 h-14 rounded-full bg-slate-50 flex items-center justify-center text-slate-400">
                <Activity size={26} />
              </div>
              <p className="text-sm font-semibold text-slate-900">
                {loading ? 'Loading recent activity...' : 'No recent activity matches'}
              </p>
              <p className="text-xs text-slate-500">
                Try adjusting your filters or check back as new orders arrive.
              </p>
            </div>
          )}
          <Pagination {...paginationProps} />
        </div>
      </div>
    </PageWrapper>
  );
};

export default RecentActivity;
