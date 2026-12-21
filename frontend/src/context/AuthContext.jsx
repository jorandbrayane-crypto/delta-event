import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { API_ORIGIN, loginApi, getProfileApi } from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [loading, setLoading] = useState(true);
  const [socket, setSocket] = useState(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [lastDashboardEvent, setLastDashboardEvent] = useState(null);

  const socketRef = useRef(null);

  // Initialize from localStorage & synchronise le profil (dont photo) depuis le serveur
  useEffect(() => {
    let active = true;
    const initSession = async () => {
      try {
        const storedUser = localStorage.getItem('user');
        const storedToken = localStorage.getItem('token');
        if (storedUser && storedToken) {
          setUser(JSON.parse(storedUser));
          setToken(storedToken);
          setLoading(false);

          // Rafraîchit discrètement le profil (photo, nom, rôle, organisateur) depuis l'API
          try {
            const freshProfile = await getProfileApi();
            if (active && freshProfile && freshProfile.id) {
              setUser(freshProfile);
              localStorage.setItem('user', JSON.stringify(freshProfile));
            }
          } catch (profileErr) {
            if (active && profileErr?.status === 401) {
              localStorage.removeItem('token');
              localStorage.removeItem('user');
              setToken('');
              setUser(null);
            }
          }
          return;
        }
      } catch (e) {
        console.error('Erreur lecture localStorage', e);
      } finally {
        if (active) setLoading(false);
      }
    };

    initSession();
    return () => {
      active = false;
    };
  }, []);

  // Connexion temps réel Socket.io authentifiée par JWT (SF-18 & SF-30)
  // Les notifications sont gérées sans polling dans NotificationContext via ce socket partagé.
  useEffect(() => {
    if (token && user?.id) {
      const nextSocket = io(API_ORIGIN || undefined, {
        transports: ['websocket', 'polling'],
        auth: { token }
      });
      socketRef.current = nextSocket;
      setSocket(nextSocket);

      nextSocket.on('connect', () => {
        setSocketConnected(true);
      });

      nextSocket.on('disconnect', () => {
        setSocketConnected(false);
      });

      nextSocket.on('connect_error', (err) => {
        setSocketConnected(false);
        if (err?.message === 'AUTH_INVALID') {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          setToken('');
          setUser(null);
        }
      });

      nextSocket.on('dashboard_updated', (eventData) => {
        setLastDashboardEvent({
          ...eventData,
          _receivedAt: Date.now()
        });
      });

      return () => {
        setSocketConnected(false);
        nextSocket.disconnect();
        socketRef.current = null;
        setSocket(null);
      };
    }

    setSocket(null);
    setSocketConnected(false);
    setLastDashboardEvent(null);
    return undefined;
  }, [token, user?.id, user?.role, user?.organisateur?.id]);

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
    setLastDashboardEvent(null);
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
        socket,
        socketConnected,
        lastDashboardEvent,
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
