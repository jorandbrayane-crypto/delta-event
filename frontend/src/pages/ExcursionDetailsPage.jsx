import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import {
  MapPin, Calendar, Clock, Star, Users, ArrowLeft, ShieldCheck,
  CheckCircle, AlertCircle, MessageSquare, Send, Sparkles, AlertTriangle,
  Bus, Utensils, Backpack, Navigation, XCircle, Smartphone,
  Mountain, Landmark, Trees, QrCode, Receipt, ArrowRight
} from 'lucide-react';
import {
  API_ORIGIN,
  fetchExcursionById,
  createReservation,
  submitReview,
  resolveAssetUrl,
  getExcursionFallbackPhoto
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import MobileMoneyModal from '../components/MobileMoneyModal';

export default function ExcursionDetailsPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user, isLoggedIn, socket: authSocket } = useAuth();

  const [excursion, setExcursion] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [stockFlash, setStockFlash] = useState(false);
  const flashTimerRef = useRef(null);
  const excursionIdRef = useRef(null);

  // Booking & Mobile Money state (SF-13)
  const [nbPlaces, setNbPlaces] = useState(1);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState(null);
  const [bookingError, setBookingError] = useState('');

  // Review state (SF-16)
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewSuccess, setReviewSuccess] = useState('');
  const [reviewError, setReviewError] = useState('');

  const loadData = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await fetchExcursionById(slug);
      excursionIdRef.current = data?.id || null;
      setExcursion(data);
    } catch (err) {
      console.error(err);
      setError(err.message || 'Impossible de charger les détails de cette excursion.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [slug, user?.id]);

  // Synchronisation temps réel des places restantes sur cette excursion
  useEffect(() => {
    const ownSocket = authSocket
      ? null
      : io(API_ORIGIN || undefined, {
          transports: ['websocket', 'polling']
        });
    const activeSocket = authSocket || ownSocket;

    const handleStockUpdated = (payload) => {
      if (!payload) return;
      const matchesSlug = Boolean(payload.excursionSlug && payload.excursionSlug === slug);
      const matchesId = Boolean(excursionIdRef.current && Number(payload.excursionId) === Number(excursionIdRef.current));
      if (!matchesSlug && !matchesId) return;

      setExcursion((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          nb_places_restantes: payload.nb_places_restantes,
          ...(payload.nb_places_total !== undefined ? { nb_places_total: payload.nb_places_total } : {}),
          ...(payload.statut ? { statut: payload.statut } : {})
        };
      });
      setNbPlaces((prev) => Math.min(prev, Math.max(1, Number(payload.nb_places_restantes || 1))));
      setStockFlash(true);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      flashTimerRef.current = setTimeout(() => setStockFlash(false), 4500);
    };

    activeSocket.on('stock_updated', handleStockUpdated);

    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      activeSocket.off('stock_updated', handleStockUpdated);
      if (ownSocket) ownSocket.disconnect();
    };
  }, [slug, authSocket]);

  // Ouvrir la modale Mobile Money avant validation de la réservation (SF-13)
  const handleBooking = (e) => {
    e.preventDefault();
    if (!isLoggedIn) {
      navigate('/connexion');
      return;
    }
    if (existingReservation) {
      setBookingError('Vous avez déjà une réservation confirmée pour cette excursion.');
      return;
    }
    setBookingError('');
    setPaymentModalOpen(true);
  };

  // Exécuté par MobileMoneyModal après l'animation USSD Push (4s)
  const handleMobileMoneyConfirm = async ({ mode_paiement, telephone_paiement }) => {
    try {
      const res = await createReservation({
        excursion_id: excursion.id,
        excursion_slug: excursion.slug,
        nb_places: parseInt(nbPlaces, 10),
        mode_paiement,
        telephone_paiement
      });
      return res;
    } catch (err) {
      if (err?.data?.code === 'ALREADY_BOOKED') {
        if (err.data.reservation) {
          setExcursion((prev) => (prev ? { ...prev, ma_reservation: err.data.reservation } : prev));
        } else {
          loadData();
        }
        setPaymentModalOpen(false);
        setBookingError(err.message || 'Vous avez déjà réservé cette excursion.');
      }
      throw err;
    }
  };

  const handleMobileMoneySuccess = (res) => {
    setPaymentModalOpen(false);
    navigate(`/confirmation-paiement/${res.reservation_id}`, {
      state: { reservation: res.reservation }
    });
  };

  // Handle review submit (SF-16)
  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!isLoggedIn) {
      navigate('/connexion');
      return;
    }

    try {
      setReviewLoading(true);
      setReviewError('');
      await submitReview({
        excursion_id: excursion.id,
        excursion_slug: excursion.slug,
        note: reviewRating,
        commentaire: reviewComment
      });
      setReviewSuccess('Votre avis a été publié avec succès !');
      setReviewComment('');
      // Refresh excursion to show new review
      await loadData();
    } catch (err) {
      setReviewError(err.message || 'Erreur lors de la publication de l’avis.');
    } finally {
      setReviewLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="py-32 text-center">
        <div className="w-12 h-12 border-4 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-sm text-slate-500">Chargement de la fiche excursion...</p>
      </div>
    );
  }

  if (error || !excursion) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <div className="bg-red-50 border border-red-200 rounded-2xl p-8">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-red-800 mb-2">Excursion introuvable</h2>
          <p className="text-xs text-red-600 mb-6">{error || 'Cette excursion n’existe pas ou a été supprimée.'}</p>
          <Link
            to="/excursions"
            className="inline-flex items-center gap-2 bg-slate-900 text-white text-xs font-bold px-4 py-2.5 rounded-xl hover:bg-slate-800"
          >
            <ArrowLeft className="w-4 h-4" /> Retour à la liste
          </Link>
        </div>
      </div>
    );
  }

  const formatDuration = (mins) => {
    if (!mins) return '';
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `${h}h${m}` : `${h}h`;
  };

  const placesRestantes = excursion.nb_places_restantes ?? 0;
  const isComplet = placesRestantes <= 0;
  const totalAmount = (excursion.prix || 0) * nbPlaces;

  // Vérifier si l'utilisateur connecté possède déjà une réservation active sur cette excursion
  const existingReservation = isLoggedIn ? excursion.ma_reservation || null : null;
  const userHasBooked = Boolean(existingReservation);
  const userHasReviewed = isLoggedIn && Boolean(excursion.deja_note);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Back link */}
      <div>
        <Link
          to="/excursions"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 transition"
        >
          <ArrowLeft className="w-4 h-4" /> Retour aux excursions
        </Link>
      </div>

      {/* Main Grid: Details (Left) + Booking Sticky Card (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* LEFT COLUMN: Excursion Details (SF-11) */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* Header Info */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 bg-brand-100 text-brand-800 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">
                {excursion.type === 'randonnee' ? (
                  <>
                    <Mountain className="w-3.5 h-3.5 shrink-0" />
                    Randonnée
                  </>
                ) : excursion.type === 'visite' ? (
                  <>
                    <Landmark className="w-3.5 h-3.5 shrink-0" />
                    Visite Culturelle
                  </>
                ) : (
                  <>
                    <Trees className="w-3.5 h-3.5 shrink-0" />
                    Pique-nique
                  </>
                )}
              </span>
              <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                excursion.difficulte === 'facile' ? 'bg-emerald-100 text-emerald-800' :
                excursion.difficulte === 'moyen' ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800'
              }`}>
                Niveau : {excursion.difficulte}
              </span>
              {excursion.statut === 'annule' && (
                <span className="bg-red-600 text-white text-xs font-bold px-2.5 py-0.5 rounded-full">
                  Annulée
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
              {excursion.titre}
            </h1>

            <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-slate-500">
              <span className="flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-brand-600" />
                <strong className="text-slate-800">{excursion.lieu}</strong>
              </span>
              <span>•</span>
              <span className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-slate-400" />
                {new Date(excursion.date_excursion).toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              </span>
              <span>•</span>
              <span className="flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-slate-400" />
                Départ {excursion.heure_debut} ({formatDuration(excursion.duree_minutes)})
              </span>
            </div>
          </div>

          {/* Hero Image */}
          <div className="rounded-3xl overflow-hidden shadow-md bg-slate-100 h-72 sm:h-96">
            <img
              src={resolveAssetUrl(excursion.photo) || getExcursionFallbackPhoto(excursion.type)}
              alt={excursion.titre}
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = getExcursionFallbackPhoto(excursion.type);
              }}
              className="w-full h-full object-cover"
            />
          </div>

          {/* Description Section */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Description du programme</h2>
            <div className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
              {excursion.description}
            </div>

            <div className="pt-4 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[11px] text-slate-400 font-bold uppercase block">Type</span>
                <span className="text-xs font-bold text-slate-800 capitalize">{excursion.type}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[11px] text-slate-400 font-bold uppercase block">Difficulté</span>
                <span className="text-xs font-bold text-slate-800 capitalize">{excursion.difficulte}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[11px] text-slate-400 font-bold uppercase block">Durée</span>
                <span className="text-xs font-bold text-slate-800">{formatDuration(excursion.duree_minutes)}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[11px] text-slate-400 font-bold uppercase block">Places totales</span>
                <span className="text-xs font-bold text-slate-800">{excursion.nb_places_total}</span>
              </div>
            </div>
          </div>

          {/* Détails pratiques avant réservation */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-5">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-brand-600" />
              <h2 className="text-lg font-bold text-slate-900">Détails pratiques &amp; Inclus dans le tarif</h2>
            </div>

            {/* Point de rendez-vous exact */}
            <div className="p-4 rounded-2xl bg-brand-50/70 border border-brand-200/70 flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-brand-600 text-white flex items-center justify-center shrink-0">
                <Navigation className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-brand-700 block">
                  Point de rendez-vous exact
                </span>
                <p className="text-sm font-bold text-slate-900 mt-0.5">
                  {excursion.point_rendez_vous || `${excursion.lieu} — Lieu exact communiqué par l'organisateur`}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Heure de départ : <strong>{excursion.heure_debut}</strong> · Arrivée conseillée 15 min avant
                </p>
              </div>
            </div>

            {/* Prestations incluses */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                Ce qui est compris dans le tarif ({Number(excursion.prix).toLocaleString('fr-FR')} FCFA / pers.)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className={`p-3.5 rounded-2xl border flex items-center gap-3 ${
                  excursion.inclus_transport
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                    : 'bg-slate-50 border-slate-200/70 text-slate-400'
                }`}>
                  <Bus className={`w-5 h-5 shrink-0 ${excursion.inclus_transport ? 'text-emerald-600' : 'text-slate-300'}`} />
                  <div className="text-xs">
                    <span className="font-bold block">Transport</span>
                    <span className="text-[11px] inline-flex items-center gap-1">
                      {excursion.inclus_transport ? (
                        <><CheckCircle className="w-3 h-3 text-emerald-600" /> Inclus</>
                      ) : (
                        <><XCircle className="w-3 h-3 text-slate-400" /> Non inclus</>
                      )}
                    </span>
                  </div>
                </div>

                <div className={`p-3.5 rounded-2xl border flex items-center gap-3 ${
                  excursion.inclus_repas
                    ? 'bg-amber-50/70 border-amber-200 text-amber-950'
                    : 'bg-slate-50 border-slate-200/70 text-slate-400'
                }`}>
                  <Utensils className={`w-5 h-5 shrink-0 ${excursion.inclus_repas ? 'text-amber-600' : 'text-slate-300'}`} />
                  <div className="text-xs">
                    <span className="font-bold block">Repas / Collation</span>
                    <span className="text-[11px] inline-flex items-center gap-1">
                      {excursion.inclus_repas ? (
                        <><CheckCircle className="w-3 h-3 text-emerald-600" /> Inclus</>
                      ) : (
                        <><XCircle className="w-3 h-3 text-slate-400" /> Non inclus</>
                      )}
                    </span>
                  </div>
                </div>

                <div className={`p-3.5 rounded-2xl border flex items-center gap-3 ${
                  excursion.inclus_equipement
                    ? 'bg-sky-50/70 border-sky-200 text-sky-950'
                    : 'bg-slate-50 border-slate-200/70 text-slate-400'
                }`}>
                  <Backpack className={`w-5 h-5 shrink-0 ${excursion.inclus_equipement ? 'text-sky-600' : 'text-slate-300'}`} />
                  <div className="text-xs">
                    <span className="font-bold block">Équipement</span>
                    <span className="text-[11px] inline-flex items-center gap-1">
                      {excursion.inclus_equipement ? (
                        <><CheckCircle className="w-3 h-3 text-emerald-600" /> Fourni</>
                      ) : (
                        <><XCircle className="w-3 h-3 text-slate-400" /> À prévoir</>
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {excursion.autres_inclus && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {excursion.autres_inclus.split(',').map((item) => item.trim()).filter(Boolean).map((item, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-1 rounded-full"
                    >
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      {item}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Conditions d'annulation détaillées */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs">
                <span className="font-bold text-slate-900 uppercase tracking-wider block">
                  Conditions d&apos;annulation détaillées
                </span>
                <p className="text-slate-600 leading-relaxed">
                  {excursion.conditions_annulation ||
                    (excursion.date_limite_annulation
                      ? `Annulation gratuite possible jusqu'au ${new Date(excursion.date_limite_annulation).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}. Passé ce délai, la réservation ne peut plus être annulée en ligne.`
                      : 'Annulation gratuite possible jusqu’à 24h avant le départ.')}
                </p>
                {excursion.date_limite_annulation && (
                  <p className="text-[11px] font-semibold text-brand-700">
                    Date limite enregistrée : {new Date(excursion.date_limite_annulation).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* ORGANIZER CARD (SF-12 LINK) */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4 text-center sm:text-left">
              <div className="w-16 h-16 rounded-2xl bg-brand-100 text-brand-800 flex items-center justify-center font-bold text-xl overflow-hidden shrink-0">
                {excursion.organisateur?.utilisateur?.photo ? (
                  <img src={resolveAssetUrl(excursion.organisateur.utilisateur.photo)} alt="Organisateur" className="w-full h-full object-cover" />
                ) : (
                  excursion.organisateur?.nom_structure?.[0] || 'O'
                )}
              </div>
              <div>
                <span className="text-[10px] text-brand-600 font-bold uppercase tracking-wider block">Organisateur certifié</span>
                <h3 className="font-extrabold text-base text-slate-900">
                  {excursion.organisateur?.nom_structure || 'Structure Partenaire'}
                </h3>
                <p className="text-xs text-slate-500 line-clamp-1 max-w-md">
                  {excursion.organisateur?.description || 'Guide professionnel pour activités de plein air.'}
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <div className="flex items-center gap-1 text-amber-500 text-xs font-bold">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    <span>{excursion.organisateur?.note_moyenne ? Number(excursion.organisateur.note_moyenne).toFixed(1) : '5.0'} / 5</span>
                  </div>
                </div>
              </div>
            </div>

            <Link
              to={`/organisateurs/${encodeURIComponent(excursion.organisateur?.slug || excursion.organisateur_id)}`}
              className="shrink-0 text-xs font-bold bg-slate-100 hover:bg-brand-50 hover:text-brand-700 text-slate-700 px-4 py-2.5 rounded-xl transition"
            >
              Consulter son profil public →
            </Link>
          </div>

          {/* REVIEWS & RATINGS SECTION (SF-16, SF-17) */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Avis et retours d'expérience ({excursion.avis?.length || 0})</h2>
                <p className="text-xs text-slate-500">Avis authentiques rédigés par les participants certifiés.</p>
              </div>
            </div>

            {/* Review form if user has booked and hasn't reviewed yet */}
            {isLoggedIn && !userHasReviewed && (
              <form onSubmit={handleReviewSubmit} className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">Laisser un avis sur cette sortie</span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        className="p-1 focus:outline-none"
                      >
                        <Star className={`w-5 h-5 ${star <= reviewRating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                      </button>
                    ))}
                  </div>
                </div>

                <textarea
                  required
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Partagez votre expérience sur le guide, l'ambiance, les paysages..."
                  className="w-full p-3 text-xs sm:text-sm bg-white rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500"
                />

                {reviewError && (
                  <p className="text-xs text-red-600 font-semibold">{reviewError}</p>
                )}
                {reviewSuccess && (
                  <p className="text-xs text-emerald-600 font-semibold">{reviewSuccess}</p>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={reviewLoading}
                    className="bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-xs transition flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {reviewLoading ? 'Publication...' : 'Publier mon avis'}
                  </button>
                </div>
              </form>
            )}

            {/* List of reviews */}
            <div className="divide-y divide-slate-100">
              {excursion.avis?.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  Aucun avis n'a encore été publié pour cette excursion. Soyez le premier après votre sortie !
                </div>
              ) : (
                excursion.avis?.map((avis) => (
                  <div key={avis.id} className="py-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-xs overflow-hidden">
                          {avis.utilisateur?.photo ? (
                            <img src={resolveAssetUrl(avis.utilisateur.photo)} alt={avis.utilisateur.prenom} className="w-full h-full object-cover" />
                          ) : (
                            avis.utilisateur?.prenom?.[0] || 'U'
                          )}
                        </div>
                        <div>
                          <span className="font-bold text-xs text-slate-800">
                            {avis.utilisateur?.prenom} {avis.utilisateur?.nom}
                          </span>
                          <span className="text-[10px] text-slate-400 block">
                            {new Date(avis.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-0.5 text-amber-400">
                        {[...Array(5)].map((_, i) => (
                          <Star
                            key={i}
                            className={`w-3.5 h-3.5 ${i < avis.note ? 'fill-amber-400 text-amber-400' : 'text-slate-200'}`}
                          />
                        ))}
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-600 pl-10 leading-relaxed">
                      {avis.commentaire}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Real-Time Booking Widget (SF-13) */}
        <div className="space-y-6">
          <div className="sticky top-24 bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/90 shadow-xl space-y-6">
            
            {/* Price display */}
            <div className="flex items-baseline justify-between pb-4 border-b border-slate-100">
              <div>
                <span className="text-xs text-slate-400 uppercase font-semibold">Tarif / participant</span>
                <div className="text-2xl sm:text-3xl font-black text-slate-900">
                  {Number(excursion.prix).toLocaleString('fr-FR')} <span className="text-sm font-bold text-brand-600">FCFA</span>
                </div>
              </div>

              <div className="text-right space-y-1">
                <span className="text-xs text-slate-400 font-semibold block">Disponibilité</span>
                <span className={`inline-block text-xs font-bold px-2.5 py-0.5 rounded-full transition-all ${
                  stockFlash ? 'ring-2 ring-emerald-400 scale-105 ' : ''
                }${
                  isComplet ? 'bg-red-100 text-red-700' : placesRestantes <= 5 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                }`}>
                  {isComplet ? 'Complet' : `${placesRestantes} place${placesRestantes > 1 ? 's' : ''}`}
                </span>
                {stockFlash && (
                  <span className="block text-[10px] font-bold text-emerald-600 animate-pulse">
                    Mis à jour en direct
                  </span>
                )}
              </div>
            </div>

            {/* Booking Form ou Réservation existante */}
            {bookingSuccess ? (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 text-center space-y-3">
                <CheckCircle className="w-10 h-10 text-emerald-600 mx-auto" />
                <h3 className="font-extrabold text-sm text-emerald-900">Réservation confirmée !</h3>
                <p className="text-xs text-emerald-700">
                  Votre réservation #{bookingSuccess.reservation_id} pour {nbPlaces} place(s) a été validée avec succès.
                </p>
                <div className="pt-2">
                  <Link
                    to="/mes-reservations"
                    className="inline-block bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl transition"
                  >
                    Voir dans mes réservations →
                  </Link>
                </div>
              </div>
            ) : existingReservation ? (
              <div className="bg-emerald-50/90 border border-emerald-200 rounded-2xl p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <CheckCircle className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                      Réservation existante
                    </span>
                    <h3 className="font-extrabold text-sm text-slate-900 leading-snug">
                      Vous êtes déjà inscrit à cette excursion
                    </h3>
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3.5 border border-emerald-200/80 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">N° de réservation</span>
                    <span className="font-mono font-extrabold text-slate-900">#{existingReservation.id}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Statut</span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 capitalize">
                      {existingReservation.statut || 'confirmée'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Places réservées</span>
                    <span className="font-bold text-slate-900">
                      {existingReservation.nb_places} place{existingReservation.nb_places > 1 ? 's' : ''}
                    </span>
                  </div>
                  {existingReservation.montant_total !== undefined && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Montant total</span>
                      <span className="font-extrabold text-brand-700">
                        {Number(existingReservation.montant_total).toLocaleString('fr-FR')} FCFA
                      </span>
                    </div>
                  )}
                  {existingReservation.statut_paiement && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Paiement</span>
                      <span className={`font-bold ${
                        existingReservation.statut_paiement === 'payé' ? 'text-emerald-700' : 'text-amber-700'
                      }`}>
                        {existingReservation.statut_paiement === 'payé'
                          ? `Payé${existingReservation.mode_paiement ? ` · ${existingReservation.mode_paiement}` : ''}`
                          : 'En attente de règlement'}
                      </span>
                    </div>
                  )}
                  {existingReservation.reference_transaction && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Référence</span>
                      <span className="font-mono text-[11px] font-bold text-slate-700">
                        {existingReservation.reference_transaction}
                      </span>
                    </div>
                  )}
                  {Array.isArray(existingReservation.billets) && existingReservation.billets.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-emerald-700 font-bold">
                      <span className="inline-flex items-center gap-1.5">
                        <QrCode className="w-3.5 h-3.5" />
                        Billets QR individuels
                      </span>
                      <span>
                        {existingReservation.billets.length} prêt{existingReservation.billets.length > 1 ? 's' : ''}
                      </span>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Link
                    to={`/confirmation-paiement/${existingReservation.id}`}
                    className="w-full inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs py-3 px-4 rounded-xl shadow-md transition"
                  >
                    <QrCode className="w-4 h-4" />
                    <span>Voir mon reçu &amp; billets QR</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    to="/mes-reservations"
                    className="w-full inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 font-bold text-xs py-2.5 px-4 rounded-xl transition"
                  >
                    <Receipt className="w-3.5 h-3.5 text-brand-600" />
                    <span>Gérer dans mes réservations</span>
                  </Link>
                </div>

                <p className="text-[11px] text-center text-slate-500 leading-relaxed">
                  Un même compte ne peut détenir qu&apos;une seule réservation active par excursion.
                </p>
              </div>
            ) : excursion.statut === 'annule' ? (
              <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-center text-xs text-red-700 font-medium">
                Cette excursion a été annulée par l'organisateur. Les réservations sont fermées.
              </div>
            ) : isComplet ? (
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-center text-xs text-slate-600 font-medium">
                Désolé, cette sortie est complète. Consultez d'autres dates ou d'autres sorties similaires.
              </div>
            ) : (
              <form onSubmit={handleBooking} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Nombre de places à réserver
                  </label>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setNbPlaces(Math.max(1, nbPlaces - 1))}
                      disabled={nbPlaces <= 1}
                      className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold disabled:opacity-40 transition"
                    >
                      -
                    </button>
                    <div className="flex-1 text-center font-extrabold text-lg text-slate-900 bg-slate-50 py-2 rounded-xl border border-slate-200">
                      {nbPlaces}
                    </div>
                    <button
                      type="button"
                      onClick={() => setNbPlaces(Math.min(placesRestantes, nbPlaces + 1))}
                      disabled={nbPlaces >= placesRestantes}
                      className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold disabled:opacity-40 transition"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Calculation breakdown */}
                <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80 space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>{excursion.prix.toLocaleString('fr-FR')} FCFA × {nbPlaces} place{nbPlaces > 1 ? 's' : ''}</span>
                    <span>{totalAmount.toLocaleString('fr-FR')} FCFA</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Frais de dossier / assurance</span>
                    <span className="text-emerald-600 font-semibold">Gratuit</span>
                  </div>
                  <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-slate-900 text-sm">
                    <span>Montant total</span>
                    <span className="text-brand-700">{totalAmount.toLocaleString('fr-FR')} FCFA</span>
                  </div>
                </div>

                {bookingError && (
                  <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs font-semibold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{bookingError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={bookingLoading}
                  className="w-full bg-brand-600 hover:bg-brand-500 text-white font-black py-3 px-4 rounded-2xl shadow-lg shadow-brand-600/20 transition-all text-sm flex items-center justify-center gap-2"
                >
                  <Smartphone className="w-4 h-4" />
                  {isLoggedIn ? `Payer par Mobile Money (${totalAmount.toLocaleString('fr-FR')} FCFA)` : 'Se connecter pour réserver'}
                </button>

                <div className="flex items-center justify-center gap-2 pt-0.5">
                  <span className="text-[10px] font-extrabold bg-red-50 text-red-700 border border-red-200 px-2 py-0.5 rounded-md">
                    Airtel Money
                  </span>
                  <span className="text-[10px] font-extrabold bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded-md">
                    Moov Money
                  </span>
                </div>

                <p className="text-[11px] text-center text-slate-500 leading-relaxed">
                  {excursion.conditions_annulation
                    ? excursion.conditions_annulation
                    : excursion.date_limite_annulation
                      ? `Confirmation immédiate • Annulation possible jusqu'au ${new Date(excursion.date_limite_annulation).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}`
                      : 'Confirmation immédiate • Annulation possible avant la date limite'}
                </p>
              </form>
            )}

            {/* Quick Guarantees & Meeting Point */}
            <div className="pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-500">
              {excursion.point_rendez_vous && (
                <div className="flex items-start gap-2 text-slate-700">
                  <Navigation className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
                  <span><strong>RDV :</strong> {excursion.point_rendez_vous}</span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Vérification de disponibilité en temps réel</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Guide certifié & assistance sur le parcours</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Notifications automatiques</span>
              </div>
            </div>

          </div>
        </div>

      </div>

      {/* Modale de paiement Mobile Money (Airtel Money / Moov Money) */}
      <MobileMoneyModal
        isOpen={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        amount={totalAmount}
        excursionTitle={excursion.titre}
        nbPlaces={nbPlaces}
        defaultPhone={user?.telephone || ''}
        onConfirmPayment={handleMobileMoneyConfirm}
        onPaymentSuccess={handleMobileMoneySuccess}
      />

    </div>
  );
}
