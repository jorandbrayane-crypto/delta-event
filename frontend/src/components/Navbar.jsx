import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  LogOut, Calendar, LayoutDashboard, Shield, Menu, X, User,
  QrCode, Compass, Info, Mail, LogIn, UserPlus, Home
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { resolveAssetUrl } from '../services/api';
import NotificationBell from './NotificationBell';
import DeltaLogo from './DeltaLogo';

function HeaderAvatar({ user, sizeClass = 'w-8 h-8', textClass = 'text-xs' }) {
  const [imgFailed, setImgFailed] = useState(false);
  const photoUrl = resolveAssetUrl(user?.photo);

  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl]);

  const initial = (user?.prenom?.[0] || user?.nom?.[0] || 'U').toUpperCase();

  return (
    <div
      className={`${sizeClass} rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-extrabold ${textClass} overflow-hidden shrink-0 ring-2 ring-white shadow-xs`}
    >
      {photoUrl && !imgFailed ? (
        <img
          src={photoUrl}
          alt={user?.prenom ? `Photo de ${user.prenom}` : 'Photo de profil'}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span className="select-none">{initial}</span>
      )}
    </div>
  );
}

export default function Navbar() {
  const { user, isLoggedIn, isAdmin, isOrganizer, isClient, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  // Ferme automatiquement le menu lors d'un changement de page
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.search]);

  // Ferme le menu avec la touche Échap
  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen]);

  const handleLogout = () => {
    setMenuOpen(false);
    logout();
    navigate('/');
  };

  const isActive = (path) => {
    if (path === '/excursions') {
      return location.pathname === '/excursions' || location.pathname.startsWith('/excursions/');
    }
    return location.pathname === path;
  };

  const navLinkClass = (path) =>
    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
      isActive(path)
        ? 'bg-brand-50 text-brand-700 font-bold'
        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-2 h-16">
          {/* Logo & Brand */}
          <Link to="/" onClick={() => setMenuOpen(false)} className="focus:outline-none shrink-0">
            <DeltaLogo size="md" />
          </Link>

          {/* Droite : Cloche temps réel + Photo de profil (si connecté) + Bouton Menu 3 barres desktop & mobile */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {isLoggedIn && <NotificationBell />}

            {isLoggedIn && user && (
              <Link
                to="/profil"
                onClick={() => setMenuOpen(false)}
                title={`${user.prenom || ''} ${user.nom || ''} — Mon profil`.trim()}
                aria-label="Mon profil"
                className="inline-flex items-center gap-2 p-1 md:pr-3 rounded-full bg-slate-50 hover:bg-slate-100 border border-slate-200/90 transition shrink-0"
              >
                <HeaderAvatar user={user} sizeClass="w-8 h-8" textClass="text-xs" />
                <span className="hidden md:inline text-xs font-bold text-slate-800 max-w-[110px] truncate">
                  {user.prenom || 'Profil'}
                </span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
              className={`inline-flex items-center gap-2 px-3 sm:px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-bold transition shrink-0 ${
                menuOpen
                  ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200/90'
              }`}
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              <span className="hidden sm:inline">Menu</span>
            </button>
          </div>
        </div>
      </div>

      {/* Menu déroulant / tiroir unifié (accessible sur ordinateur et mobile via les 3 barres) */}
      {menuOpen && (
        <>
          {/* Fond cliquable pour fermer le menu */}
          <div
            className="fixed inset-0 top-16 bg-slate-950/25 backdrop-blur-[1px] z-40"
            onClick={() => setMenuOpen(false)}
            aria-hidden="true"
          />

          <nav
            aria-label="Menu principal"
            className="fixed left-0 right-0 top-16 sm:left-auto sm:right-6 lg:right-8 sm:top-[72px] sm:w-80 bg-white sm:rounded-2xl border-b sm:border border-slate-200 shadow-2xl z-50 max-h-[calc(100vh-5rem)] overflow-y-auto p-4 space-y-4"
          >
            {/* Carte profil si connecté */}
            {isLoggedIn && user && (
              <Link
                to="/profil"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 transition"
              >
                <HeaderAvatar user={user} sizeClass="w-10 h-10" textClass="text-sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold text-slate-900 truncate">
                    {user.prenom} {user.nom}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider bg-brand-100 text-brand-800 px-2 py-0.5 rounded-full shrink-0">
                  {isAdmin ? 'Admin' : isOrganizer ? 'Orga' : 'Client'}
                </span>
              </Link>
            )}

            {/* Navigation publique */}
            <div className="space-y-1">
              <p className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Navigation
              </p>
              <Link to="/" onClick={() => setMenuOpen(false)} className={navLinkClass('/')}>
                <Home className="w-4 h-4 text-brand-600 shrink-0" />
                <span>Accueil</span>
              </Link>
              <Link to="/excursions" onClick={() => setMenuOpen(false)} className={navLinkClass('/excursions')}>
                <Compass className="w-4 h-4 text-brand-600 shrink-0" />
                <span>Excursions</span>
              </Link>
              <Link to="/a-propos" onClick={() => setMenuOpen(false)} className={navLinkClass('/a-propos')}>
                <Info className="w-4 h-4 text-brand-600 shrink-0" />
                <span>À propos de nous</span>
              </Link>
              <Link to="/contact" onClick={() => setMenuOpen(false)} className={navLinkClass('/contact')}>
                <Mail className="w-4 h-4 text-brand-600 shrink-0" />
                <span>Contactez-nous</span>
              </Link>
            </div>

            {/* Espace connecté */}
            {isLoggedIn && (
              <div className="pt-3 border-t border-slate-100 space-y-1">
                <p className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Mon espace
                </p>

                {isClient && (
                  <Link
                    to="/mes-reservations"
                    onClick={() => setMenuOpen(false)}
                    className={navLinkClass('/mes-reservations')}
                  >
                    <Calendar className="w-4 h-4 text-brand-600 shrink-0" />
                    <span>Mes Réservations</span>
                  </Link>
                )}

                {isOrganizer && (
                  <Link
                    to="/organisateur"
                    onClick={() => setMenuOpen(false)}
                    className={navLinkClass('/organisateur')}
                  >
                    <LayoutDashboard className="w-4 h-4 text-brand-600 shrink-0" />
                    <span>Espace Organisateur</span>
                  </Link>
                )}

                {isAdmin && (
                  <Link to="/admin" onClick={() => setMenuOpen(false)} className={navLinkClass('/admin')}>
                    <Shield className="w-4 h-4 text-brand-600 shrink-0" />
                    <span>Administration</span>
                  </Link>
                )}

                {(isAdmin || isOrganizer) && (
                  <Link
                    to={isAdmin ? '/admin?scan=1' : '/organisateur?scan=1'}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-extrabold text-white bg-emerald-600 hover:bg-emerald-500 transition shadow-xs mt-1"
                  >
                    <QrCode className="w-4 h-4 shrink-0" />
                    <span>Scanner un billet (QR)</span>
                  </Link>
                )}

                <Link to="/profil" onClick={() => setMenuOpen(false)} className={navLinkClass('/profil')}>
                  <User className="w-4 h-4 text-slate-500 shrink-0" />
                  <span>Mon Profil</span>
                </Link>
              </div>
            )}

            {/* Actions bas de menu : Connexion / Inscription ou Déconnexion */}
            <div className="pt-3 border-t border-slate-100">
              {isLoggedIn ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-red-600 bg-red-50 hover:bg-red-100 transition"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Déconnexion</span>
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    to="/connexion"
                    onClick={() => setMenuOpen(false)}
                    className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 px-3 py-2.5 rounded-xl transition"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Connexion</span>
                  </Link>
                  <Link
                    to="/inscription"
                    onClick={() => setMenuOpen(false)}
                    className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-white bg-brand-600 hover:bg-brand-700 px-3 py-2.5 rounded-xl shadow-xs transition"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>S'inscrire</span>
                  </Link>
                </div>
              )}
            </div>
          </nav>
        </>
      )}
    </header>
  );
}
