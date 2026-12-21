import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import {
  fetchNotifications,
  markNotificationRead,
  markAllNotificationsRead
} from '../services/api';
import { useAuth } from './AuthContext';

const MAX_NOTIFICATIONS = 50;

const NotificationContext = createContext(null);

export const NotificationProvider = ({ children }) => {
  const { user, token, socket, socketConnected } = useAuth();

  // État atomique unique pour éviter toute désynchronisation en React 18 StrictMode
  const [state, setState] = useState({ items: [], unreadCount: 0 });
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [liveToast, setLiveToast] = useState(null);

  const toastTimerRef = useRef(null);
  const inFlightRef = useRef(false);
  const hasConnectedOnceRef = useRef(false);
  const needsResyncOnReconnectRef = useRef(false);

  const showToast = useCallback((notification) => {
    setLiveToast(notification);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setLiveToast(null);
    }, 6000);
  }, []);

  const dismissToast = useCallback(() => {
    setLiveToast(null);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, []);

  // Requête API réservée au chargement initial et à la resynchronisation (reconnexion / retour en ligne / bouton manuel)
  const syncNotifications = useCallback(
    async ({ initial = false } = {}) => {
      if (!token || !user?.id || inFlightRef.current) return;
      inFlightRef.current = true;
      if (initial) {
        setLoading(true);
      } else {
        setSyncing(true);
      }
      try {
        const data = await fetchNotifications();
        const list = Array.isArray(data?.notifications) ? data.notifications.slice(0, MAX_NOTIFICATIONS) : [];
        const serverUnread =
          typeof data?.unreadCount === 'number'
            ? data.unreadCount
            : list.filter((n) => !n.lu).length;
        setState({ items: list, unreadCount: serverUnread });
        setHasLoaded(true);
      } catch (err) {
        console.error('Erreur synchronisation notifications:', err);
      } finally {
        inFlightRef.current = false;
        setLoading(false);
        setSyncing(false);
      }
    },
    [token, user?.id]
  );

  // 1) Chargement initial unique à l'ouverture de session
  useEffect(() => {
    if (token && user?.id) {
      hasConnectedOnceRef.current = false;
      needsResyncOnReconnectRef.current = false;
      syncNotifications({ initial: true });
    } else {
      setState({ items: [], unreadCount: 0 });
      setHasLoaded(false);
      setLoading(false);
      setSyncing(false);
      setLiveToast(null);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    }
  }, [token, user?.id, syncNotifications]);

  // 2) Application directe des mises à jour reçues par WebSocket (aucun polling, aucun fetch au clic)
  useEffect(() => {
    if (!socket || !user?.id) return undefined;

    const handleConnect = () => {
      if (hasConnectedOnceRef.current && needsResyncOnReconnectRef.current) {
        needsResyncOnReconnectRef.current = false;
        syncNotifications({ initial: false });
      }
      hasConnectedOnceRef.current = true;
    };

    const handleDisconnect = () => {
      if (hasConnectedOnceRef.current) {
        needsResyncOnReconnectRef.current = true;
      }
    };

    const handleNewNotification = (notification) => {
      if (!notification) return;

      setState((prev) => {
        const exists = prev.items.some((item) => Number(item.id) === Number(notification.id));
        if (exists) {
          return {
            ...prev,
            items: prev.items.map((item) => (Number(item.id) === Number(notification.id) ? notification : item))
          };
        }
        return {
          items: [notification, ...prev.items].slice(0, MAX_NOTIFICATIONS),
          unreadCount: notification.lu ? prev.unreadCount : prev.unreadCount + 1
        };
      });

      showToast(notification);
    };

    const handleNotificationRead = ({ id } = {}) => {
      const targetId = Number(id);
      if (!targetId) return;

      setState((prev) => {
        let changed = false;
        const nextItems = prev.items.map((item) => {
          if (Number(item.id) === targetId && !item.lu) {
            changed = true;
            return { ...item, lu: true };
          }
          return item;
        });
        if (!changed) return prev;
        return {
          items: nextItems,
          unreadCount: Math.max(0, prev.unreadCount - 1)
        };
      });
    };

    const handleAllNotificationsRead = () => {
      setState((prev) => ({
        items: prev.items.map((item) => (item.lu ? item : { ...item, lu: true })),
        unreadCount: 0
      }));
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('new_notification', handleNewNotification);
    socket.on('notification_read', handleNotificationRead);
    socket.on('notifications_all_read', handleAllNotificationsRead);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('new_notification', handleNewNotification);
      socket.off('notification_read', handleNotificationRead);
      socket.off('notifications_all_read', handleAllNotificationsRead);
    };
  }, [socket, user?.id, syncNotifications, showToast]);

  // 3) Resynchronisation automatique au retour de la connexion réseau du navigateur
  useEffect(() => {
    if (!token || !user?.id) return undefined;
    const handleOnline = () => {
      syncNotifications({ initial: false });
    };
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('online', handleOnline);
    };
  }, [token, user?.id, syncNotifications]);

  // Nettoyage du minuteur toast au démontage
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Mise à jour optimiste sans appel GET supplémentaire
  const markAsRead = useCallback(
    async (id) => {
      const targetId = Number(id);
      if (!targetId) return;

      setState((prev) => {
        let changed = false;
        const nextItems = prev.items.map((item) => {
          if (Number(item.id) === targetId && !item.lu) {
            changed = true;
            return { ...item, lu: true };
          }
          return item;
        });
        if (!changed) return prev;
        return {
          items: nextItems,
          unreadCount: Math.max(0, prev.unreadCount - 1)
        };
      });

      try {
        await markNotificationRead(targetId);
      } catch (err) {
        console.error('Erreur markAsRead:', err);
        syncNotifications({ initial: false });
      }
    },
    [syncNotifications]
  );

  const markAllAsRead = useCallback(async () => {
    setState((prev) => ({
      items: prev.items.map((item) => (item.lu ? item : { ...item, lu: true })),
      unreadCount: 0
    }));

    try {
      await markAllNotificationsRead();
    } catch (err) {
      console.error('Erreur markAllAsRead:', err);
      syncNotifications({ initial: false });
    }
  }, [syncNotifications]);

  const resyncNotifications = useCallback(() => {
    return syncNotifications({ initial: false });
  }, [syncNotifications]);

  return (
    <NotificationContext.Provider
      value={{
        notifications: state.items,
        unreadCount: state.unreadCount,
        loading,
        syncing,
        hasLoaded,
        socketConnected,
        liveToast,
        dismissToast,
        markAsRead,
        markAllAsRead,
        resyncNotifications
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications doit être utilisé dans un NotificationProvider');
  }
  return context;
};
