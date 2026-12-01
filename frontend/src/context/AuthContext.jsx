import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { API_ORIGIN, loginApi, fetchNotifications } from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [liveToast, setLiveToast] = useState(null);

  const socketRef = useRef(null);
  const toastTimerRef = useRef(null);

  // Initialize from localStorage
  useEffect(() => {
    try {
      const storedUser = localStorage.getItem('user');
      const storedToken = localStorage.getItem('token');
      if (storedUser && storedToken) {
        setUser(JSON.parse(storedUser));
        setToken(storedToken);
      }
    } catch (e) {
      console.error('Erreur lecture localStorage', e);
    } finally {
      setLoading(false);
    }
  }, []);

  // Refresh notifications count
  const refreshNotifications = async () => {
    if (!token) return;
    try {
      const data = await fetchNotifications();
      setUnreadCount(data.unreadCount || 0);
    } catch (err) {
      // ignore
    }
  };

  // Connexion temps réel Socket.io (SF-18) + fallback polling
  useEffect(() => {
    if (token && user?.id) {
      refreshNotifications();

      const socket = io(API_ORIGIN || undefined, {
        transports: ['websocket', 'polling']
      });
      socketRef.current = socket;

      socket.on('connect', () => {
        socket.emit('join_user_room', user.id);
      });

      socket.on('new_notification', (notification) => {
        setUnreadCount((prev) => prev + 1);
        setLiveToast(notification);
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => {
          setLiveToast(null);
        }, 6000);
      });

      const interval = setInterval(refreshNotifications, 30000);

      return () => {
        clearInterval(interval);
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        socket.disconnect();
        socketRef.current = null;
      };
    } else {
      setUnreadCount(0);
      setLiveToast(null);
    }
  }, [token, user?.id]);

  const dismissToast = () => {
    setLiveToast(null);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  };

  const login = async (email, password) => {
    const data = await loginApi({ email, mot_de_passe: password });
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
    return data;
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken('');
    setUser(null);
    setUnreadCount(0);
    setLiveToast(null);
  };

  const updateUser = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('user', JSON.stringify(updatedUser));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        role: user?.role || 'visiteur',
        isLoggedIn: !!user,
        isAdmin: user?.role === 'admin',
        isOrganizer: user?.role === 'organisateur',
        isClient: user?.role === 'utilisateur',
        loading,
        unreadCount,
        liveToast,
        dismissToast,
        refreshNotifications,
        login,
        logout,
        updateUser
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth doit être utilisé dans un AuthProvider');
  }
  return context;
};
