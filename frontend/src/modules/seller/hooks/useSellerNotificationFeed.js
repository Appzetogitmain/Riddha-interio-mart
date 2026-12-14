import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../../../shared/utils/api';
import { connectSocket } from '../../../shared/utils/socket';
import { playNotificationSound } from '../../../shared/utils/notificationSound';
import { toast } from 'react-hot-toast';

const normalise = (n) => ({
  ...n,
  read: Boolean(n.isRead ?? n.read),
  link: n.actionUrl || n.data?.actionUrl || '',
});

export default function useSellerNotificationFeed(token, { limit = 50 } = {}) {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const alive = useRef(true);

  const refresh = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get(`/notifications?limit=${limit}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!alive.current) return;
      setNotifications((res.data.data || []).map(normalise));
      setUnreadCount(res.data.unreadCount || 0);
    } catch {
      /* best-effort feed */
    } finally {
      if (alive.current) setLoading(false);
    }
  }, [token, limit]);

  useEffect(() => {
    alive.current = true;
    refresh();
    const poll = setInterval(refresh, 60000);

    let socket;
    const onNew = (notif) => {
      playNotificationSound();
      if (notif?.title) {
        toast.success(`${notif.title}: ${notif.message || ''}`, { duration: 4000 });
      }
      refresh();
    };

    if (token) {
      socket = connectSocket({ token });
      socket.on('notification:new', onNew);
      socket.on('order:new', refresh);
      socket.on('return:new', onNew);
    }

    return () => {
      alive.current = false;
      clearInterval(poll);
      if (socket) {
        socket.off('notification:new', onNew);
        socket.off('order:new', refresh);
        socket.off('return:new', onNew);
      }
    };
  }, [token, refresh]);

  const markAsRead = useCallback(async (id) => {
    setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, read: true, isRead: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
    try {
      await api.put(`/notifications/${id}/read`, {}, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
    } catch {
      refresh();
    }
  }, [token, refresh]);

  const markAllAsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true, isRead: true })));
    setUnreadCount(0);
    try {
      await api.put('/notifications/read-all', {}, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
    } catch {
      refresh();
    }
  }, [token, refresh]);

  const deleteNotification = useCallback(async (id) => {
    setNotifications((prev) => prev.filter((n) => n._id !== id));
    try {
      await api.delete(`/notifications/${id}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
    } catch {
      refresh();
    }
    refresh();
  }, [token, refresh]);

  return { notifications, unreadCount, loading, markAsRead, markAllAsRead, deleteNotification, refresh };
}
