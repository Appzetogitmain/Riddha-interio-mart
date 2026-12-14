import React, { useState, useEffect, useMemo } from 'react';
import PageWrapper from '../components/PageWrapper';
import {
  Activity,
  ShoppingCart,
  Bell,
  Wallet,
  RefreshCw,
  ArrowRight,
  Clock,
} from 'lucide-react';
import api from '../../../shared/utils/api';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';

const RecentActivity = () => {
  const [filter, setFilter] = useState('all');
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

  const timeline = useMemo(() => {
    const items = [];

    orders.slice(0, 20).forEach((ord) => {
      const code = ord.orderNumber || `#${String(ord._id || '').slice(-6).toUpperCase()}`;
      items.push({
        id: `ord-${ord._id}`,
        category: 'orders',
        title: `Order ${code} • ${ord.status || 'Pending'}`,
        subtitle: `${ord.orderItems?.length || 1} item(s) • ₹${Number(ord.totalPrice || 0).toLocaleString('en-IN')}`,
        time: ord.updatedAt || ord.createdAt,
        path: `/seller/orders/${ord._id}`,
        icon: ShoppingCart,
        badgeClass: 'bg-blue-50 text-blue-600',
      });
    });

    transactions.slice(0, 15).forEach((txn, idx) => {
      items.push({
        id: `txn-${txn._id || idx}`,
        category: 'settlements',
        title: txn.orderData?.productName || txn.description || (txn.type ? txn.type.replace(/_/g, ' ') : 'Wallet Transaction'),
        subtitle: `₹${Number(txn.amount || 0).toLocaleString('en-IN')} • ${txn.status || 'Pending'}`,
        time: txn.createdAt || txn.date,
        path: '/seller/dashboard/upcoming-settlements',
        icon: Wallet,
        badgeClass: 'bg-emerald-50 text-emerald-600',
      });
    });

    notifications.slice(0, 20).forEach((n) => {
      items.push({
        id: `notif-${n._id}`,
        category: 'notifications',
        title: n.title || 'Store Notification',
        subtitle: n.message || n.body || '',
        time: n.createdAt,
        path: '/seller/notifications',
        icon: Bell,
        badgeClass: 'bg-amber-50 text-amber-600',
      });
    });

    return items
      .filter((item) => filter === 'all' || item.category === filter)
      .sort((a, b) => new Date(b.time || 0) - new Date(a.time || 0));
  }, [orders, transactions, notifications, filter]);

  const formatTime = (dateVal) => {
    if (!dateVal) return '';
    return new Date(dateVal).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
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
              Live stream of orders, settlement updates, and store notifications.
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

        {/* Filter Pills */}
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

        {/* Activity Feed */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          {timeline.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {timeline.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => item.path && navigate(item.path)}
                    className="w-full text-left px-6 py-4 flex items-center justify-between gap-4 hover:bg-slate-50/80 transition-colors group"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.badgeClass}`}>
                        <Icon size={18} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{item.title}</p>
                        {item.subtitle && (
                          <p className="text-xs text-slate-500 truncate mt-0.5">{item.subtitle}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="hidden sm:inline-flex items-center gap-1 text-xs text-slate-400">
                        <Clock size={12} />
                        {formatTime(item.time)}
                      </span>
                      <ArrowRight size={15} className="text-slate-300 group-hover:text-seller-primary transition-colors" />
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="p-14 text-center flex flex-col items-center gap-3">
              <div className="w-14 h-14 rounded-full bg-slate-50 flex items-center justify-center text-slate-400">
                <Activity size={26} />
              </div>
              <p className="text-sm font-semibold text-slate-900">
                {loading ? 'Loading recent activity...' : 'No recent activity yet'}
              </p>
              <p className="text-xs text-slate-500">
                New orders, settlements, and store alerts will appear here.
              </p>
            </div>
          )}
        </div>
      </div>
    </PageWrapper>
  );
};

export default RecentActivity;
