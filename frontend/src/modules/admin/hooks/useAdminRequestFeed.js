import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../../../shared/utils/api';
import { connectSocket } from '../../../shared/utils/socket';
import { playNotificationSound } from '../../../shared/utils/notificationSound';
import { registerFCMToken, revokeFCMToken, onForegroundMessage } from '../../../shared/utils/fcmService';

// Admin notification feed (requests submitted to admin: seller/delivery signups, product batches,
// returns, payouts, support tickets, ...). Each item carries `link` = the page where it is handled.
const normalise = (n) => ({
  ...n,
  read: Boolean(n.isRead),
  link: n.actionUrl || n.data?.actionUrl || '',
});

export default function useAdminRequestFeed(token, { limit = 30 } = {}) {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const alive = useRef(true);

  const refresh = useCallback(async () => {
    try {
      const res = await api.get(`/notifications?limit=${limit}`);
      if (!alive.current) return;
      setNotifications((res.data.data || []).map(normalise));
      setUnreadCount(res.data.unreadCount || 0);
    } catch {
      /* feed is best-effort; the sidebar still works without it */
    } finally {
      if (alive.current) setLoading(false);
    }
  }, [limit]);

  useEffect(() => {
    alive.current = true;
    refresh();
    const poll = setInterval(refresh, 60000);

    // New notification pushed over the socket -> reload so ids/read-state are this admin's own
    let socket;
    // Every notification persisted for admins arrives here, including ones with no pop-up
    const onNew = () => {
      playNotificationSound();
      refresh();
    };
    if (token) {
      socket = connectSocket({ token });
      socket.on('notification:new', onNew);
      registerFCMToken(api.post.bind(api)).catch(() => {});
    } else {
      revokeFCMToken(api.delete.bind(api)).catch(() => {});
    }

    let unsubscribeFcm = () => {};
    if (token) {
      onForegroundMessage(() => {
        refresh();
      }).then((unsub) => {
        if (typeof unsub === 'function') unsubscribeFcm = unsub;
      });
    }

    return () => {
      alive.current = false;
      clearInterval(poll);
      if (socket) socket.off('notification:new', onNew);
      unsubscribeFcm();
    };
  }, [token, refresh]);

  const markAsRead = useCallback(async (id) => {
    setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, read: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
    try {
      await api.put(`/notifications/${id}/read`);
    } catch {
      refresh();
    }
  }, [refresh]);

  const markAllAsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
    try {
      await api.put('/notifications/read-all');
    } catch {
      refresh();
    }
  }, [refresh]);

  const deleteNotification = useCallback(async (id) => {
    setNotifications((prev) => prev.filter((n) => n._id !== id));
    try {
      await api.delete(`/notifications/${id}`);
    } catch {
      refresh();
    }
    refresh();
  }, [refresh]);

  return { notifications, unreadCount, loading, markAsRead, markAllAsRead, deleteNotification, refresh };
}
