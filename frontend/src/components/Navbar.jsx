import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Calendar, LayoutDashboard, Shield, Menu, X, User, QrCode } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { resolveAssetUrl } from '../services/api';
import NotificationBell from './NotificationBell';
import DeltaLogo from './DeltaLogo';

export default function Navbar() {
  const { user, isLoggedIn, isAdmin, isOrganizer, isClient, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    setMenuOpen(false);
    logout();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-2 h-16">

          {/* Logo & Brand */}
          <Link to="/" onClick={() => setMenuOpen(false)} className="focus:outline-none shrink-0">
            <DeltaLogo size="md" />
          </Link>

          {/* Center Navigation Links (Desktop) */}
          <nav className="hidden md:flex items-center gap-1 text-sm font-medium text-slate-600">
            <Link to="/" className="px-3 py-2 rounded-lg hover:text-slate-900 hover:bg-slate-100 transition-colors whitespace-nowrap">
              Explorer
            </Link>

            {isClient && (
              <Link to="/mes-reservations" className="px-3 py-2 rounded-lg hover:text-slate-900 hover:bg-slate-100 transition-colors flex items-center gap-1.5 whitespace-nowrap">
                <Calendar className="w-4 h-4 text-brand-600" />
                Mes Réservations
              </Link>
            )}

            {isOrganizer && (
              <Link to="/organisateur" className="px-3 py-2 rounded-lg hover:text-slate-900 hover:bg-slate-100 transition-colors flex items-center gap-1.5 whitespace-nowrap">
                <LayoutDashboard className="w-4 h-4 text-brand-600" />
                Espace Organisateur
              </Link>
            )}

            {isAdmin && (
              <Link to="/admin" className="px-3 py-2 rounded-lg text-slate-900 bg-slate-100 hover:bg-brand-50 hover:text-brand-700 transition-colors flex items-center gap-1.5 font-semibold whitespace-nowrap">
                <Shield className="w-4 h-4 text-brand-600" />
                Administration
              </Link>
            )}

            {(isAdmin || isOrganizer) && (
              <Link
                to={isAdmin ? '/admin?scan=1' : '/organisateur?scan=1'}
                className="px-3 py-2 rounded-lg text-white bg-emerald-600 hover:bg-emerald-500 transition-colors flex items-center gap-1.5 font-bold whitespace-nowrap shadow-xs"
              >
                <QrCode className="w-4 h-4" />
                Scanner QR
              </Link>
            )}
          </nav>

          {/* Right Action / Auth Buttons */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {isLoggedIn ? (
              <div className="flex items-center gap-1.5 sm:gap-3">
                {(isAdmin || isOrganizer) && (
                  <Link
                    to={isAdmin ? '/admin?scan=1' : '/organisateur?scan=1'}
                    onClick={() => setMenuOpen(false)}
                    title="Scanner un billet QR"
                    aria-label="Scanner un billet QR"
                    className="md:hidden p-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition shrink-0"
                  >
                    <QrCode className="w-4 h-4" />
                  </Link>
                )}
                <NotificationBell />

                <div className="h-6 w-px bg-slate-200 hidden sm:block"></div>

                <div className="flex items-center gap-1.5 sm:gap-2">
                  <Link
                    to="/profil"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 p-0.5 sm:p-1 sm:pl-1.5 sm:pr-3 rounded-full hover:bg-slate-100 border border-slate-200 transition"
                    title="Mon profil"
                  >
                    <div className="w-8 h-8 sm:w-7 sm:h-7 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-bold text-xs overflow-hidden shrink-0">
                      {user.photo ? (
                        <img src={resolveAssetUrl(user.photo)} alt={user.prenom} className="w-full h-full object-cover" />
                      ) : (
                        user.prenom?.[0] || 'U'
                      )}
                    </div>
                    <span className="text-xs font-semibold text-slate-700 hidden sm:inline max-w-[110px] truncate">
                      {user.prenom}
                    </span>
                    <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-medium hidden lg:inline">
                      {isAdmin ? 'Admin' : isOrganizer ? 'Organisateur' : 'Client'}
                    </span>
                  </Link>

                  <button
                    onClick={handleLogout}
                    className="hidden sm:inline-flex p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-full transition"
                    title="Déconnexion"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <Link
                  to="/connexion"
                  onClick={() => setMenuOpen(false)}
                  className="text-xs sm:text-sm font-semibold text-slate-700 hover:text-brand-600 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg hover:bg-slate-100 transition whitespace-nowrap"
                >
                  Connexion
                </Link>
                <Link
                  to="/inscription"
                  onClick={() => setMenuOpen(false)}
                  className="hidden sm:inline-flex text-xs sm:text-sm font-semibold bg-brand-600 hover:bg-brand-700 text-white px-3.5 py-2 rounded-xl shadow-xs transition whitespace-nowrap"
                >
                  S'inscrire
                </Link>
              </div>
            )}

            {/* Mobile menu button */}
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
              className="md:hidden p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition shrink-0"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {menuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-5 space-y-1.5 shadow-lg">
          <Link
            to="/"
            onClick={() => setMenuOpen(false)}
            className="block px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 transition"
          >
            Explorer les excursions
          </Link>

          {isClient && (
            <Link
              to="/mes-reservations"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 transition"
            >
              <Calendar className="w-4 h-4 text-brand-600" />
              Mes Réservations
            </Link>
          )}

          {isOrganizer && (
            <Link
              to="/organisateur"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 transition"
            >
              <LayoutDashboard className="w-4 h-4 text-brand-600" />
              Tableau de bord Organisateur
            </Link>
          )}

          {isAdmin && (
            <Link
              to="/admin"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-bold text-brand-700 bg-brand-50 hover:bg-brand-100 transition"
            >
              <Shield className="w-4 h-4 text-brand-600" />
              Administration
            </Link>
          )}

          {(isAdmin || isOrganizer) && (
            <Link
              to={isAdmin ? '/admin?scan=1' : '/organisateur?scan=1'}
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-extrabold text-white bg-emerald-600 hover:bg-emerald-500 transition shadow-xs"
            >
              <QrCode className="w-4 h-4" />
              Scanner un billet (QR)
            </Link>
          )}

          {isLoggedIn ? (
            <div className="pt-2 mt-2 border-t border-slate-100 space-y-1.5">
              <Link
                to="/profil"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 transition"
              >
                <User className="w-4 h-4 text-slate-500" />
                Mon Profil ({user.prenom})
              </Link>
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-red-600 hover:bg-red-50 transition text-left"
              >
                <LogOut className="w-4 h-4" />
                Déconnexion
              </button>
            </div>
          ) : (
            <div className="pt-3 mt-2 border-t border-slate-100 grid grid-cols-2 gap-2.5">
              <Link
                to="/connexion"
                onClick={() => setMenuOpen(false)}
                className="text-center text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 px-3 py-2.5 rounded-xl transition"
              >
                Connexion
              </Link>
              <Link
                to="/inscription"
                onClick={() => setMenuOpen(false)}
                className="text-center text-xs font-bold text-white bg-brand-600 hover:bg-brand-700 px-3 py-2.5 rounded-xl shadow-xs transition"
              >
                S'inscrire
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
