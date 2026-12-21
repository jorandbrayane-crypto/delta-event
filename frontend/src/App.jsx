import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Bell, X } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NotificationProvider, useNotifications } from './context/NotificationContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import HomePage from './pages/HomePage';
import ExcursionsPage from './pages/ExcursionsPage';
import AboutPage from './pages/AboutPage';
import ContactPage from './pages/ContactPage';
import TermsPage from './pages/TermsPage';
import PrivacyPage from './pages/PrivacyPage';
import ExcursionDetailsPage from './pages/ExcursionDetailsPage';
import OrganizerProfilePage from './pages/OrganizerProfilePage';
import ClientDashboardPage from './pages/ClientDashboardPage';
import OrganizerDashboardPage from './pages/OrganizerDashboardPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import VerifyEmailPage from './pages/VerifyEmailPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import ProfilePage from './pages/ProfilePage';
import PaymentConfirmationPage from './pages/PaymentConfirmationPage';
import VerifyTicketPage from './pages/VerifyTicketPage';

// Protected Route Component
const ProtectedRoute = ({ children, allowedRole = null }) => {
  const { isLoggedIn, role, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="py-32 text-center">
        <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-xs text-slate-500">Chargement de la session...</p>
      </div>
    );
  }

  if (!isLoggedIn) {
    return <Navigate to="/connexion" state={{ from: location.pathname }} replace />;
  }

  if (allowedRole && role !== allowedRole) {
    return <Navigate to="/" replace />;
  }

  return children;
};

// Toast de notification temps réel Socket.io (SF-18)
const LiveNotificationToast = () => {
  const { liveToast, dismissToast } = useNotifications();
  if (!liveToast) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 max-w-sm w-full bg-slate-900 text-white rounded-2xl shadow-2xl border border-slate-700 p-4 flex items-start gap-3 animate-bounce-once">
      <div className="w-9 h-9 rounded-xl bg-brand-500/20 text-brand-400 flex items-center justify-center shrink-0">
        <Bell className="w-4 h-4" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-wider text-brand-400">
          Nouvelle notification
        </p>
        <p className="text-xs text-slate-100 mt-0.5 leading-relaxed">
          {liveToast.message}
        </p>
      </div>
      <button
        onClick={dismissToast}
        className="text-slate-400 hover:text-white p-1 rounded-lg transition"
        aria-label="Fermer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};

// Remonte automatiquement en haut de page à chaque changement de route
const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
};

export default function App() {
  return (
    <AuthProvider>
      <NotificationProvider>
        <BrowserRouter>
          <ScrollToTop />
          <div className="min-h-screen flex flex-col bg-slate-50 overflow-x-clip">
            <Navbar />
            <main className="flex-1">
              <Routes>
                {/* Public routes */}
                <Route path="/" element={<HomePage />} />
                <Route path="/excursions" element={<ExcursionsPage />} />
                <Route path="/a-propos" element={<AboutPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/conditions-utilisation" element={<TermsPage />} />
                <Route path="/politique-confidentialite" element={<PrivacyPage />} />
                <Route path="/excursions/:slug" element={<ExcursionDetailsPage />} />
                <Route path="/organisateurs/:slug" element={<OrganizerProfilePage />} />
              <Route path="/connexion" element={<LoginPage />} />
              <Route path="/inscription" element={<RegisterPage />} />
              <Route path="/verifier-email/:token" element={<VerifyEmailPage />} />
              <Route path="/verifier-email" element={<VerifyEmailPage />} />
              <Route path="/reinitialiser-mot-de-passe/:token" element={<ResetPasswordPage />} />
              <Route path="/reinitialiser-mot-de-passe" element={<ResetPasswordPage />} />
              <Route path="/verifier-billet/:code" element={<VerifyTicketPage />} />

              {/* Client protected routes */}
              <Route
                path="/mes-reservations"
                element={
                  <ProtectedRoute>
                    <ClientDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/confirmation-paiement/:id"
                element={
                  <ProtectedRoute>
                    <PaymentConfirmationPage />
                  </ProtectedRoute>
                }
              />

              {/* Organizer protected routes */}
              <Route
                path="/organisateur"
                element={
                  <ProtectedRoute allowedRole="organisateur">
                    <OrganizerDashboardPage />
                  </ProtectedRoute>
                }
              />

              {/* Admin protected routes */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRole="admin">
                    <AdminDashboardPage />
                  </ProtectedRoute>
                }
              />

              {/* Profile protected route */}
              <Route
                path="/profil"
                element={
                  <ProtectedRoute>
                    <ProfilePage />
                  </ProtectedRoute>
                }
              />

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <Footer />
          <LiveNotificationToast />
        </div>
        </BrowserRouter>
      </NotificationProvider>
    </AuthProvider>
  );
}
