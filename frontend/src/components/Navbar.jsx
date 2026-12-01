import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Calendar, LayoutDashboard, Shield, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import NotificationBell from './NotificationBell';
import DeltaLogo from './DeltaLogo';

export default function Navbar() {
  const { user, isLoggedIn, isAdmin, isOrganizer, isClient, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">

          {/* Logo & Brand */}
          <Link to="/" className="focus:outline-none">
            <DeltaLogo size="md" />
          </Link>

          {/* Center Navigation Links */}
          <nav className="hidden md:flex items-center gap-1 text-sm font-medium text-slate-600">
            <Link to="/" className="px-3 py-2 rounded-lg hover:text-slate-900 hover:bg-slate-100 transition-colors">
              Explorer
            </Link>

            {isClient && (
              <Link to="/mes-reservations" className="px-3 py-2 rounded-lg hover:text-slate-900 hover:bg-slate-100 transition-colors flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-brand-600" />
                Mes Réservations
              </Link>
            )}

            {isOrganizer && (
              <Link to="/organisateur" className="px-3 py-2 rounded-lg hover:text-slate-900 hover:bg-slate-100 transition-colors flex items-center gap-1.5">
                <LayoutDashboard className="w-4 h-4 text-brand-600" />
                Espace Organisateur
              </Link>
            )}

            {isAdmin && (
              <Link to="/admin" className="px-3 py-2 rounded-lg text-slate-900 bg-slate-100 hover:bg-brand-50 hover:text-brand-700 transition-colors flex items-center gap-1.5 font-semibold">
                <Shield className="w-4 h-4 text-brand-600" />
                Administration
              </Link>
            )}
          </nav>

          {/* Right Action / Auth Buttons */}
          <div className="flex items-center gap-2 sm:gap-3">
            {isLoggedIn ? (
              <div className="flex items-center gap-2 sm:gap-3">
                <NotificationBell />

                <div className="h-6 w-px bg-slate-200 hidden sm:block"></div>

                <div className="flex items-center gap-2">
                  <Link
                    to="/profil"
                    className="flex items-center gap-2 p-1 pl-2 pr-3 rounded-full hover:bg-slate-100 border border-slate-200 transition"
                  >
                    <div className="w-7 h-7 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-bold text-xs overflow-hidden">
                      {user.photo ? (
                        <img src={user.photo} alt={user.prenom} className="w-full h-full object-cover" />
                      ) : (
                        user.prenom?.[0] || 'U'
                      )}
                    </div>
                    <span className="text-xs font-semibold text-slate-700 hidden sm:inline">
                      {user.prenom}
                    </span>
                    <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-medium hidden md:inline">
                      {isAdmin ? 'Admin' : isOrganizer ? 'Organisateur' : 'Client'}
                    </span>
                  </Link>

                  <button
                    onClick={() => {
                      logout();
                      navigate('/');
                    }}
                    className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-full transition"
                    title="Déconnexion"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/connexion"
                  className="text-xs sm:text-sm font-semibold text-slate-700 hover:text-brand-600 px-3 py-2 rounded-lg hover:bg-slate-100 transition"
                >
                  Connexion
                </Link>
                <Link
                  to="/inscription"
                  className="text-xs sm:text-sm font-semibold bg-brand-600 hover:bg-brand-700 text-white px-3.5 py-2 rounded-xl shadow-xs transition"
                >
                  S'inscrire
                </Link>
              </div>
            )}

            {/* Mobile menu button */}
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="md:hidden p-2 text-slate-600 hover:text-slate-900 rounded-lg"
            >
              {menuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {menuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 pt-2 pb-6 space-y-2">
          <Link
            to="/"
            onClick={() => setMenuOpen(false)}
            className="block px-3 py-2 rounded-lg font-medium text-slate-700 hover:bg-slate-100"
          >
            Explorer les excursions
          </Link>
          {isClient && (
            <Link
              to="/mes-reservations"
              onClick={() => setMenuOpen(false)}
              className="block px-3 py-2 rounded-lg font-medium text-slate-700 hover:bg-slate-100"
            >
              Mes Réservations
            </Link>
          )}
          {isOrganizer && (
            <Link
              to="/organisateur"
              onClick={() => setMenuOpen(false)}
              className="block px-3 py-2 rounded-lg font-medium text-slate-700 hover:bg-slate-100"
            >
              Tableau de bord Organisateur
            </Link>
          )}
          {isAdmin && (
            <Link
              to="/admin"
              onClick={() => setMenuOpen(false)}
              className="block px-3 py-2 rounded-lg font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100"
            >
              Administration
            </Link>
          )}
          {isLoggedIn && (
            <Link
              to="/profil"
              onClick={() => setMenuOpen(false)}
              className="block px-3 py-2 rounded-lg font-medium text-slate-700 hover:bg-slate-100"
            >
              Mon Profil
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
