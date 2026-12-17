import React, { useState, useEffect } from 'react';
import { useParams, Link, useLocation } from 'react-router-dom';
import DeltaQrCode from '../components/DeltaQrCode';
import {
  CheckCircle2, AlertTriangle, XCircle, Calendar, Clock, MapPin,
  Navigation, ShieldCheck, Users, QrCode, ArrowRight, LogIn
} from 'lucide-react';
import { verifyTicketApi, scanTicketApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { DeltaLogoMark } from '../components/DeltaLogo';

export default function VerifyTicketPage() {
  const { code } = useParams();
  const location = useLocation();
  const { isLoggedIn, isAdmin, isOrganizer } = useAuth();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [checkInLoading, setCheckInLoading] = useState(false);
  const [checkInMessage, setCheckInMessage] = useState('');
  const [justValidated, setJustValidated] = useState(false);

  const loadTicket = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await verifyTicketApi(code);
      setData(res);
    } catch (err) {
      setError(err.message || 'Billet introuvable ou invalide.');
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setJustValidated(false);
    setCheckInMessage('');
    loadTicket();
  }, [code, isLoggedIn]);

  const handleCheckIn = async () => {
    try {
      setCheckInLoading(true);
      setCheckInMessage('');
      const res = await scanTicketApi(code);
      setJustValidated(true);
      setCheckInMessage(res.message || 'Ticket validé avec succès !');
      await loadTicket();
    } catch (err) {
      setJustValidated(false);
      setError(err.message || 'Impossible de valider ce billet.');
    } finally {
      setCheckInLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="py-32 text-center">
        <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-xs text-slate-500">Vérification cryptographique du billet Delta-Events...</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-lg mx-auto px-4 py-14 text-center">
        <div className="bg-white rounded-3xl border-2 border-red-200 shadow-xl p-8 space-y-4">
          <div className="w-16 h-16 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
            <XCircle className="w-10 h-10" />
          </div>
          <h1 className="text-xl font-black text-red-800">Billet non reconnu</h1>
          <p className="text-xs text-slate-600 leading-relaxed">{error}</p>
          <div className="font-mono text-xs bg-slate-100 text-slate-600 px-3 py-2 rounded-xl inline-block">
            {code}
          </div>
          <div className="pt-2">
            <Link
              to="/"
              className="inline-flex items-center gap-2 bg-slate-900 text-white text-xs font-bold px-5 py-2.5 rounded-xl"
            >
              Retour à Delta-Events <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { billet, reservation, excursion, canCheckIn, alreadyScanned, isCancelled } = data;
  const showRedDuplicate = alreadyScanned && !justValidated;
  const headerClass = isCancelled || showRedDuplicate
    ? 'from-red-600 to-rose-700'
    : 'from-emerald-600 to-brand-700';

  const statusTitle = isCancelled
    ? 'Billet annulé'
    : justValidated
      ? 'Ticket validé avec succès !'
      : showRedDuplicate
        ? 'Ticket déjà scanné'
        : 'Billet authentique & valide';

  const currentUrl = typeof window !== 'undefined' ? window.location.href : code;

  return (
    <div className="max-w-lg mx-auto px-4 py-10 space-y-5">
      <div className={`bg-white rounded-3xl shadow-xl overflow-hidden ${
        isCancelled || showRedDuplicate
          ? 'border-2 border-red-500 ring-4 ring-red-500/20'
          : justValidated
            ? 'border-2 border-emerald-500 ring-4 ring-emerald-500/20'
            : 'border border-slate-200'
      }`}>
        {/* Bandeau statut */}
        <div className={`bg-gradient-to-br ${headerClass} text-white p-6 text-center space-y-2.5`}>
          <div className="flex items-center justify-center gap-2">
            <DeltaLogoMark className="w-7 h-7" />
            <span className="font-extrabold text-xs tracking-wider uppercase opacity-95">
              Contrôle Billet Delta-Events
            </span>
          </div>

          <div className="w-14 h-14 rounded-full bg-white/15 flex items-center justify-center mx-auto">
            {isCancelled ? (
              <XCircle className="w-9 h-9 text-white" />
            ) : showRedDuplicate ? (
              <AlertTriangle className="w-9 h-9 text-white" />
            ) : (
              <CheckCircle2 className="w-9 h-9 text-white" />
            )}
          </div>

          <h1 className="text-xl sm:text-2xl font-black">{statusTitle}</h1>

          <div className="inline-flex items-center gap-1.5 bg-white text-slate-900 text-xs font-black px-3.5 py-1 rounded-full">
            <Users className="w-3.5 h-3.5 text-brand-600" />
            Participant {billet.numero_place} / {billet.total_places}
          </div>

          {alreadyScanned && billet.date_scan && (
            <p className={`text-[11px] ${showRedDuplicate ? 'text-red-100 font-semibold' : 'text-emerald-100'}`}>
              {showRedDuplicate ? 'Déjà scanné le ' : 'Validé le '}
              {new Date(billet.date_scan).toLocaleString('fr-FR', {
                day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
              })}
            </p>
          )}
        </div>

        {/* Corps du pass */}
        <div className="p-6 space-y-5">
          {checkInMessage && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{checkInMessage}</span>
            </div>
          )}

          {/* Code unique + QR */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="space-y-1.5 text-center sm:text-left">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">
                Code billet unique
              </span>
              <div className="font-mono text-sm sm:text-base font-black text-slate-900 tracking-wide">
                {billet.code_unique}
              </div>
              <div className="text-xs text-slate-600">
                Titulaire : <strong className="text-slate-900">{reservation.client_nom}</strong>
              </div>
              <span className={`inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full ${
                reservation.statut_paiement === 'payé'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}>
                <ShieldCheck className="w-3 h-3" />
                {reservation.statut_paiement === 'payé'
                  ? `Payé${reservation.mode_paiement ? ` · ${reservation.mode_paiement}` : ''}`
                  : 'Paiement en attente'}
              </span>
            </div>

            <div className="bg-white p-2 rounded-xl border border-slate-200 shrink-0">
              <DeltaQrCode value={currentUrl} size={114} />
            </div>
          </div>

          {/* Détails excursion */}
          <div className="space-y-2.5 text-xs text-slate-700 border border-slate-200 rounded-2xl p-4">
            <h2 className="text-sm font-extrabold text-slate-900">{excursion.titre}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                <span>
                  {excursion.date_excursion
                    ? new Date(excursion.date_excursion).toLocaleDateString('fr-FR', {
                        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
                      })
                    : '—'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                <span>Départ à <strong>{excursion.heure_debut}</strong></span>
              </div>
              <div className="flex items-center gap-1.5 sm:col-span-2">
                <MapPin className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                <span>{excursion.lieu} ({excursion.organisateur || 'Delta-Events'})</span>
              </div>
            </div>
            {excursion.point_rendez_vous && (
              <div className="mt-2 p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-start gap-2 text-xs text-emerald-950">
                <Navigation className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span><strong>Point de RDV :</strong> {excursion.point_rendez_vous}</span>
              </div>
            )}
          </div>

          {/* Bouton Check-in réservé à l'organisateur / admin */}
          {canCheckIn && !alreadyScanned && !isCancelled && (
            <button
              type="button"
              onClick={handleCheckIn}
              disabled={checkInLoading}
              className="w-full inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm py-3.5 rounded-2xl shadow-lg transition disabled:opacity-60"
            >
              <QrCode className="w-5 h-5" />
              {checkInLoading ? 'Validation en cours...' : "Valider l'embarquement (Check-in)"}
            </button>
          )}

          {/* Raccourci direct pour enchaîner sur un autre ticket (Organisateur / Admin) */}
          {(isAdmin || isOrganizer) && (justValidated || alreadyScanned || isCancelled) && (
            <Link
              to={isAdmin ? '/admin?scan=1' : '/organisateur?scan=1'}
              className={`w-full inline-flex items-center justify-center gap-2 font-black text-sm py-3.5 rounded-2xl shadow-md transition text-white ${
                showRedDuplicate || isCancelled
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              <QrCode className="w-5 h-5" />
              <span>Scanner un autre ticket</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          )}

          {!isLoggedIn && !isCancelled && (
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 text-xs">
              <span className="text-slate-600">
                Vous êtes l'organisateur au point de rendez-vous ?
              </span>
              <Link
                to="/connexion"
                state={{ from: location.pathname }}
                className="inline-flex items-center gap-1.5 font-bold text-brand-700 hover:text-brand-800 whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                Connexion
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
