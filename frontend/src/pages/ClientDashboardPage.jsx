import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar, MapPin, AlertTriangle, CheckCircle, XCircle,
  Star, ArrowRight, RefreshCw, Clock, X, Send, Smartphone, Receipt, FileDown, QrCode
} from 'lucide-react';
import {
  fetchMyReservations,
  cancelReservation,
  submitReview,
  payReservationApi,
  downloadReservationInvoicePdf,
  resolveAssetUrl,
  getExcursionFallbackPhoto
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import MobileMoneyModal from '../components/MobileMoneyModal';

export default function ClientDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [reservations, setReservations] = useState([]);
  const [statusFilter, setStatusFilter] = useState('toutes'); // 'toutes' | 'confirmée' | 'terminée' | 'annulée'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelLoadingId, setCancelLoadingId] = useState(null);
  const [actionMessage, setActionMessage] = useState({ type: '', text: '' });

  // Paiement Mobile Money d'une réservation en attente
  const [paymentTarget, setPaymentTarget] = useState(null);
  const [pdfLoadingId, setPdfLoadingId] = useState(null);

  const handleDownloadPdf = async (reservationId) => {
    try {
      setPdfLoadingId(reservationId);
      setActionMessage({ type: '', text: '' });
      await downloadReservationInvoicePdf(reservationId);
    } catch (err) {
      setActionMessage({ type: 'error', text: err.message || 'Impossible de télécharger la facture PDF.' });
    } finally {
      setPdfLoadingId(null);
    }
  };

  // Modale de notation directe depuis l'historique (SF-16: UC_History <.. UC_Rate)
  const [ratingTarget, setRatingTarget] = useState(null);
  const [ratingStars, setRatingStars] = useState(5);
  const [ratingComment, setRatingComment] = useState('');
  const [ratingLoading, setRatingLoading] = useState(false);
  const [ratingError, setRatingError] = useState('');

  const loadReservations = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await fetchMyReservations();
      setReservations(data);
    } catch (err) {
      console.error(err);
      setError('Impossible de récupérer vos réservations.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReservations();
  }, []);

  const handleCancel = async (id, title) => {
    if (!window.confirm(`Confirmez-vous l'annulation de votre réservation pour "${title}" ?`)) {
      return;
    }

    try {
      setCancelLoadingId(id);
      setActionMessage({ type: '', text: '' });
      await cancelReservation(id);
      setActionMessage({ type: 'success', text: `Réservation annulée avec succès pour "${title}".` });
      await loadReservations();
    } catch (err) {
      setActionMessage({ type: 'error', text: err.message || 'Erreur lors de l’annulation de la réservation.' });
    } finally {
      setCancelLoadingId(null);
    }
  };

  const openRatingModal = (reservation) => {
    setRatingTarget(reservation);
    setRatingStars(5);
    setRatingComment('');
    setRatingError('');
  };

  const handleRatingSubmit = async (e) => {
    e.preventDefault();
    if (!ratingTarget) return;

    try {
      setRatingLoading(true);
      setRatingError('');
      await submitReview({
        organisateur_id: ratingTarget.excursion.organisateur.id,
        excursion_id: ratingTarget.excursion.id,
        note: ratingStars,
        commentaire: ratingComment
      });
      setRatingTarget(null);
      setActionMessage({
        type: 'success',
        text: `Merci ! Votre note de ${ratingStars}/5 pour "${ratingTarget.excursion.titre}" a été publiée.`
      });
      await loadReservations();
    } catch (err) {
      setRatingError(err.message || 'Impossible de publier votre avis.');
    } finally {
      setRatingLoading(false);
    }
  };

  const getStatusBadge = (statut) => {
    switch (statut) {
      case 'confirmée':
        return (
          <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 text-xs px-2.5 py-1 rounded-full font-bold">
            <CheckCircle className="w-3.5 h-3.5" /> Confirmée
          </span>
        );
      case 'annulée':
        return (
          <span className="inline-flex items-center gap-1 bg-red-100 text-red-800 text-xs px-2.5 py-1 rounded-full font-bold">
            <XCircle className="w-3.5 h-3.5" /> Annulée
          </span>
        );
      case 'terminée':
        return (
          <span className="inline-flex items-center gap-1 bg-indigo-100 text-indigo-800 text-xs px-2.5 py-1 rounded-full font-bold">
            <CheckCircle className="w-3.5 h-3.5" /> Terminée
          </span>
        );
      default:
        return (
          <span className="bg-slate-100 text-slate-700 text-xs px-2.5 py-1 rounded-full font-bold">
            {statut}
          </span>
        );
    }
  };

  const confirmedCount = reservations.filter(r => r.statut === 'confirmée').length;
  const completedCount = reservations.filter(r => r.statut === 'terminée').length;
  const cancelledCount = reservations.filter(r => r.statut === 'annulée').length;
  const totalDepenses = reservations
    .filter(r => r.statut === 'confirmée' || r.statut === 'terminée')
    .reduce((sum, r) => sum + r.montant_total, 0);

  const filteredReservations = statusFilter === 'toutes'
    ? reservations
    : reservations.filter(r => r.statut === statusFilter);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Historique de mes Réservations
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Filtrez vos sorties par statut, annulez avant la date limite ou notez l’organisateur après participation.
          </p>
        </div>

        <button
          onClick={loadReservations}
          className="inline-flex items-center gap-2 text-xs font-semibold bg-white border border-slate-200 px-3.5 py-2 rounded-xl text-slate-700 hover:bg-slate-50 transition shadow-xs self-start"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Actualiser
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-[11px] font-bold uppercase text-slate-400">Total Réservations</span>
          <div className="text-2xl font-black text-slate-900 mt-1">{reservations.length}</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-[11px] font-bold uppercase text-slate-400">Confirmées / Terminées</span>
          <div className="text-2xl font-black text-emerald-600 mt-1">
            {confirmedCount} <span className="text-xs font-semibold text-indigo-600">/ {completedCount} terminée(s)</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-[11px] font-bold uppercase text-slate-400">Total Dépenses</span>
          <div className="text-2xl font-black text-slate-900 mt-1">
            {totalDepenses.toLocaleString('fr-FR')} <span className="text-xs text-brand-600 font-semibold">FCFA</span>
          </div>
        </div>
      </div>

      {/* Filtres de statut (SF-15) */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: 'toutes', label: `Toutes (${reservations.length})` },
          { key: 'confirmée', label: `Confirmées (${confirmedCount})` },
          { key: 'terminée', label: `Terminées (${completedCount})` },
          { key: 'annulée', label: `Annulées (${cancelledCount})` }
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setStatusFilter(tab.key)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
              statusFilter === tab.key
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-4 rounded-2xl text-xs font-semibold bg-red-50 text-red-800 border border-red-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {actionMessage.text && (
        <div className={`p-4 rounded-2xl text-xs font-semibold flex items-center gap-2 ${
          actionMessage.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-red-50 text-red-800 border border-red-200'
        }`}>
          {actionMessage.type === 'success' ? <CheckCircle className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span>{actionMessage.text}</span>
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="py-24 text-center">
          <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs text-slate-500">Chargement de vos réservations...</p>
        </div>
      ) : filteredReservations.length === 0 ? (
        <div className="py-20 text-center bg-white rounded-3xl border border-slate-200 p-8 space-y-4">
          <div className="w-16 h-16 bg-slate-100 text-slate-400 rounded-full flex items-center justify-center mx-auto">
            <Calendar className="w-8 h-8" />
          </div>
          <h3 className="font-bold text-slate-800 text-base">
            {statusFilter === 'toutes' ? "Vous n'avez aucune réservation" : `Aucune réservation avec le statut "${statusFilter}"`}
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Découvrez nos randonnées et excursions disponibles et réservez dès maintenant votre prochaine aventure !
          </p>
          <Link
            to="/excursions"
            className="inline-block bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs px-5 py-2.5 rounded-xl transition"
          >
            Explorer les excursions →
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredReservations.map((reservation) => {
            const exc = reservation.excursion;
            const isConfirmed = reservation.statut === 'confirmée';
            const excCancelled = exc.statut === 'annule';
            const alreadyReviewed = exc.avis && exc.avis.length > 0;
            const canReview = (reservation.statut === 'terminée' || reservation.statut === 'confirmée') && !alreadyReviewed;

            const deadline = exc.date_limite_annulation ? new Date(exc.date_limite_annulation) : null;
            const deadlinePassed = deadline ? new Date() > deadline : false;

            return (
              <div
                key={reservation.id}
                className="bg-white rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-6"
              >
                {/* Left details */}
                <div className="flex gap-4 items-start flex-1 min-w-0">
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden bg-slate-100 shrink-0">
                    <img
                      src={resolveAssetUrl(exc.photo) || getExcursionFallbackPhoto(exc.type)}
                      alt={exc.titre}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = getExcursionFallbackPhoto(exc.type);
                      }}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {getStatusBadge(reservation.statut)}
                      {reservation.statut_paiement === 'payé' ? (
                        <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full">
                          <Smartphone className="w-3 h-3" />
                          Payé{reservation.mode_paiement ? ` · ${reservation.mode_paiement}` : ''}
                        </span>
                      ) : reservation.statut_paiement === 'remboursé' ? (
                        <span className="inline-flex items-center gap-1 bg-sky-100 text-sky-800 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                          Remboursé
                        </span>
                      ) : reservation.statut !== 'annulée' ? (
                        <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-800 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                          Paiement en attente
                        </span>
                      ) : null}
                      <span className="text-[11px] font-bold text-slate-400 uppercase">
                        Réf #{reservation.id}
                      </span>
                      {alreadyReviewed && (
                        <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-700 text-[11px] font-bold px-2 py-0.5 rounded-full">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" /> Déjà notée
                        </span>
                      )}
                    </div>

                    <h3 className="font-extrabold text-base text-slate-900 truncate">
                      {exc.titre}
                    </h3>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        {exc.lieu}
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        {new Date(exc.date_excursion).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </span>
                      <span>•</span>
                      <span>Départ {exc.heure_debut}</span>
                    </div>

                    <div className="text-xs text-slate-600 pt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span>
                        Réservé pour <strong className="text-slate-800">{reservation.nb_places} place(s)</strong> • Montant : <strong className="text-brand-700">{reservation.montant_total.toLocaleString('fr-FR')} FCFA</strong>
                      </span>
                      {reservation.reference_transaction && (
                        <span className="text-[11px] font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                          {reservation.reference_transaction}
                        </span>
                      )}
                      {Array.isArray(reservation.billets) && reservation.billets.length > 0 && reservation.statut !== 'annulée' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                          <QrCode className="w-3 h-3" />
                          {reservation.billets.length} billet{reservation.billets.length > 1 ? 's' : ''} QR
                          {reservation.billets.some((b) => b.statut === 'utilisé') && (
                            <span className="text-sky-700">
                              · {reservation.billets.filter((b) => b.statut === 'utilisé').length} scanné(s)
                            </span>
                          )}
                        </span>
                      )}
                    </div>

                    {isConfirmed && deadline && (
                      <div className={`text-[11px] flex items-center gap-1 ${deadlinePassed ? 'text-red-500 font-semibold' : 'text-slate-400'}`}>
                        <Clock className="w-3 h-3" />
                        {deadlinePassed
                          ? "Délai d'annulation dépassé"
                          : `Annulation possible jusqu'au ${deadline.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}`}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Actions (Paiement Mobile Money, Reçu, SF-14 Annulation & SF-16 Notation) */}
                <div className="flex flex-wrap md:flex-col items-end gap-2 shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-slate-100">
                  {reservation.statut_paiement === 'payé' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleDownloadPdf(reservation.id)}
                        disabled={pdfLoadingId === reservation.id}
                        className="text-xs font-extrabold text-white bg-emerald-600 hover:bg-emerald-500 px-3 py-2 rounded-xl shadow-xs transition flex items-center gap-1.5 disabled:opacity-60"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        {pdfLoadingId === reservation.id ? 'Téléchargement...' : 'Facture & QR PDF'}
                      </button>
                      <Link
                        to={`/confirmation-paiement/${reservation.id}`}
                        className="text-xs font-bold text-emerald-800 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-2 rounded-xl transition flex items-center gap-1.5"
                      >
                        <QrCode className="w-3.5 h-3.5" /> Billets QR &amp; Reçu
                      </Link>
                    </>
                  ) : isConfirmed && !excCancelled ? (
                    <>
                      <button
                        onClick={() => setPaymentTarget(reservation)}
                        className="text-xs font-extrabold text-white bg-brand-600 hover:bg-brand-500 px-3.5 py-2 rounded-xl shadow-xs transition flex items-center gap-1.5"
                      >
                        <Smartphone className="w-3.5 h-3.5" /> Payer (Mobile Money)
                      </button>
                      <Link
                        to={`/confirmation-paiement/${reservation.id}`}
                        className="text-xs font-bold text-emerald-800 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-2 rounded-xl transition flex items-center gap-1.5"
                      >
                        <QrCode className="w-3.5 h-3.5" /> Mes billets QR
                      </Link>
                    </>
                  ) : null}

                  <Link
                    to={`/excursions/${encodeURIComponent(exc.slug || exc.id)}`}
                    className="text-xs font-bold text-slate-700 hover:text-brand-600 bg-slate-100 hover:bg-slate-200 px-3 py-2 rounded-xl transition flex items-center gap-1"
                  >
                    Fiche détaillée <ArrowRight className="w-3.5 h-3.5" />
                  </Link>

                  {/* Notation directe depuis l'historique (SF-16) */}
                  {canReview && (
                    <button
                      onClick={() => openRatingModal(reservation)}
                      className="text-xs font-bold text-amber-800 hover:text-amber-900 bg-amber-100 hover:bg-amber-200 px-3 py-2 rounded-xl transition flex items-center gap-1"
                    >
                      <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                      Noter l’organisateur
                    </button>
                  )}

                  {/* Cancel button SF-14 */}
                  {isConfirmed && !excCancelled && (
                    <button
                      onClick={() => handleCancel(reservation.id, exc.titre)}
                      disabled={cancelLoadingId === reservation.id || deadlinePassed}
                      title={deadlinePassed ? "Délai d'annulation dépassé" : 'Annuler cette réservation'}
                      className={`text-xs font-bold px-3 py-2 rounded-xl transition flex items-center gap-1 ${
                        deadlinePassed
                          ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                          : 'text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100'
                      }`}
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      {cancelLoadingId === reservation.id ? 'Annulation...' : 'Annuler la réservation'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODALE DE NOTATION DIRECTE (SF-16) */}
      {ratingTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Noter l’organisateur</h3>
                <p className="text-xs text-slate-500 truncate max-w-xs">
                  {ratingTarget.excursion.titre} — {ratingTarget.excursion.organisateur?.nom_structure}
                </p>
              </div>
              <button
                onClick={() => setRatingTarget(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRatingSubmit} className="space-y-4 text-xs">
              <div className="text-center space-y-2 py-2">
                <span className="font-bold text-slate-700 block">Votre note ({ratingStars}/5 étoiles)</span>
                <div className="flex items-center justify-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRatingStars(star)}
                      className="p-1 focus:outline-none hover:scale-110 transition-transform"
                    >
                      <Star
                        className={`w-7 h-7 ${
                          star <= ratingStars ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Votre commentaire *</label>
                <textarea
                  rows={4}
                  required
                  value={ratingComment}
                  onChange={(e) => setRatingComment(e.target.value)}
                  placeholder="Partagez votre retour sur l'organisation, le guide et l'expérience..."
                  className="w-full p-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500"
                />
              </div>

              {ratingError && (
                <div className="p-2.5 bg-red-50 text-red-600 rounded-xl font-semibold">
                  {ratingError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setRatingTarget(null)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={ratingLoading}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5" />
                  {ratingLoading ? 'Envoi...' : 'Publier mon avis'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODALE PAIEMENT MOBILE MONEY POUR RÉSERVATION EN ATTENTE */}
      <MobileMoneyModal
        isOpen={Boolean(paymentTarget)}
        onClose={() => setPaymentTarget(null)}
        amount={paymentTarget?.montant_total || 0}
        excursionTitle={paymentTarget?.excursion?.titre || ''}
        nbPlaces={paymentTarget?.nb_places || 1}
        defaultPhone={user?.telephone || ''}
        onConfirmPayment={({ mode_paiement, telephone_paiement }) =>
          payReservationApi(paymentTarget.id, { mode_paiement, telephone_paiement })
        }
        onPaymentSuccess={(res) => {
          const targetId = res.reservation_id || paymentTarget?.id;
          setPaymentTarget(null);
          navigate(`/confirmation-paiement/${targetId}`, {
            state: { reservation: res.reservation }
          });
        }}
      />

    </div>
  );
}
