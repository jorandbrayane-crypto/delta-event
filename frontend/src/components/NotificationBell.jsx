import React, { useState, useEffect, useRef } from 'react';
import { Bell, Check, Clock, Info, CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';
import { useNotifications } from '../context/NotificationContext';

export default function NotificationBell() {
  const {
    notifications,
    unreadCount,
    loading,
    syncing,
    socketConnected,
    markAsRead,
    markAllAsRead,
    resyncNotifications
  } = useNotifications();

  const [open, setOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Ouvre/ferme le panneau directement depuis l'état centralisé du contexte (0 requête API au clic)
  const handleToggle = () => {
    setOpen((prev) => !prev);
  };

  // Close when clicked outside or Escape
  useEffect(() => {
    if (!open) return undefined;
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const getIcon = (type) => {
    switch (type) {
      case 'confirmation':
        return <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />;
      case 'annulation':
        return <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />;
      default:
        return <Info className="w-4 h-4 text-blue-500 shrink-0" />;
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={handleToggle}
        aria-label="Notifications"
        aria-expanded={open}
        className="relative p-2 rounded-full text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors focus:outline-none"
        title="Notifications"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white shadow-md animate-pulse">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed left-3 right-3 top-[4.5rem] sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96 rounded-2xl bg-white shadow-xl ring-1 ring-slate-900/10 z-50 overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 bg-slate-50">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-semibold text-sm text-slate-800">Notifications</span>
              {unreadCount > 0 && (
                <span className="bg-emerald-100 text-emerald-800 text-xs px-2 py-0.5 rounded-full font-medium shrink-0">
                  {unreadCount} non lue{unreadCount > 1 ? 's' : ''}
                </span>
              )}
              <span
                title={socketConnected ? 'Synchronisation WebSocket active' : 'Hors ligne'}
                className={`w-2 h-2 rounded-full shrink-0 ${
                  socketConnected ? 'bg-emerald-500' : 'bg-slate-300'
                }`}
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {notifications.some((n) => !n.lu) && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  className="text-xs text-brand-600 hover:text-brand-700 font-medium hover:underline flex items-center gap-1"
                >
                  <Check className="w-3 h-3" /> Tout marquer lu
                </button>
              )}
              <button
                type="button"
                onClick={resyncNotifications}
                disabled={syncing}
                title="Resynchroniser les notifications"
                aria-label="Resynchroniser les notifications"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {loading ? (
              <div className="py-8 text-center text-xs text-slate-500">Chargement...</div>
            ) : notifications.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">Aucune notification</div>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif.id}
                  onClick={() => !notif.lu && markAsRead(notif.id)}
                  className={`p-3.5 flex gap-3 items-start transition-colors cursor-pointer ${
                    notif.lu ? 'bg-white hover:bg-slate-50' : 'bg-emerald-50/50 hover:bg-emerald-50'
                  }`}
                >
                  <div className="mt-0.5">{getIcon(notif.type)}</div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-xs ${notif.lu ? 'text-slate-600' : 'text-slate-900 font-medium'}`}>
                      {notif.message}
                    </p>
                    <div className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
                      <Clock className="w-3 h-3" />
                      <span>
                        {new Date(notif.created_at).toLocaleString('fr-FR', {
                          dateStyle: 'short',
                          timeStyle: 'short'
                        })}
                      </span>
                    </div>
                  </div>
                  {!notif.lu && (
                    <span className="h-2 w-2 rounded-full bg-brand-500 shrink-0 self-center" />
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
