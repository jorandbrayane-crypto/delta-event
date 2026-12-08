import React, { useState, useEffect } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import DeltaQrCode from '../components/DeltaQrCode';
import {
  CheckCircle2, Calendar, MapPin, Navigation, Clock, Users,
  Smartphone, Printer, ArrowRight, ShieldCheck, AlertCircle, Receipt,
  FileDown, MailCheck, QrCode, Copy, Check, ExternalLink, RefreshCw
} from 'lucide-react';
import {
  fetchReservationById,
  downloadReservationInvoicePdf,
  resendReservationEmailApi
} from '../services/api';
import { DeltaLogoMark } from '../components/DeltaLogo';

export default function PaymentConfirmationPage() {
  const { id } = useParams();
  const location = useLocation();
  const [reservation, setReservation] = useState(location.state?.reservation || null);
  const [loading, setLoading] = useState(!location.state?.reservation);
  const [error, setError] = useState('');
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [copiedCode, setCopiedCode] = useState('');
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailFeedback, setEmailFeedback] = useState(null);

  const handleResendEmail = async () => {
    try {
      setEmailLoading(true);
      setEmailFeedback(null);
      const res = await resendReservationEmailApi(reservation.id);
      setEmailFeedback({
        type: res.emailSent ? 'success' : 'error',
        text: res.message
      });
    } catch (err) {
      setEmailFeedback({
        type: 'error',
        text: err.message || "Impossible de renvoyer l'e-mail pour le moment."
      });
    } finally {
      setEmailLoading(false);
    }
  };

  const handleCopyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode((prev) => (prev === code ? '' : prev)), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadPdf = async () => {
    try {
      setPdfLoading(true);
      setPdfError('');
      await downloadReservationInvoicePdf(reservation.id);
    } catch (err) {
      setPdfError(err.message || 'Erreur lors du téléchargement de la facture PDF.');
    } finally {
      setPdfLoading(false);
    }
  };

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const data = await fetchReservationById(id);
        setReservation(data);
      } catch (err) {
        if (!reservation) {
          setError(err.message || 'Impossible de charger le reçu de paiement.');
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  if (loading && !reservation) {
    return (
      <div className="py-32 text-center">
        <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-xs text-slate-500">Chargement de votre reçu de paiement...</p>
      </div>
    );
  }

  if (error || !reservation) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-red-50 border border-red-200 rounded-3xl p-8 space-y-4">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto" />
          <h1 className="text-lg font-extrabold text-red-800">Reçu introuvable</h1>
          <p className="text-xs text-red-600">{error || 'Cette réservation est introuvable.'}</p>
          <Link
            to="/mes-reservations"
            className="inline-flex items-center gap-2 bg-slate-900 text-white text-xs font-bold px-5 py-2.5 rounded-xl"
          >
            Voir mes réservations <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  const exc = reservation.excursion || {};
  const isPaid = reservation.statut_paiement === 'payé';
  const isAirtel = (reservation.mode_paiement || '').toLowerCase().includes('airtel');

  return (
    <div className="max-w-2xl mx-auto px-4 py-10 space-y-6">
      {/* Carte Reçu Officiel */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xl overflow-hidden">
        {/* En-tête succès */}
        <div className="bg-gradient-to-br from-emerald-600 to-brand-700 text-white p-7 sm:p-8 text-center space-y-3">
          <div className="flex items-center justify-center gap-2 mb-1">
            <DeltaLogoMark className="w-8 h-8" />
            <span className="font-extrabold tracking-tight text-sm opacity-95">Delta-Events</span>
          </div>
          <div className="w-16 h-16 rounded-full bg-white/15 backdrop-blur-xs flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            {isPaid ? 'Paiement confirmé !' : 'Réservation enregistrée'}
          </h1>
          <p className="text-xs sm:text-sm text-emerald-50 max-w-md mx-auto">
            Votre réservation <strong>#{reservation.id}</strong> est confirmée. Conservez ce reçu électronique pour le jour du départ.
          </p>
          <div className="pt-1">
            <span className="inline-flex items-center gap-1.5 bg-white text-emerald-800 text-xs font-black px-4 py-1.5 rounded-full shadow-xs">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Statut : {isPaid ? 'Payé' : reservation.statut_paiement || 'En attente'}
            </span>
          </div>
        </div>

        {/* Détails de la transaction Mobile Money */}
        <div className="p-6 sm:p-8 space-y-6">
          <div className="bg-slate-50 rounded-2xl border border-slate-200/80 p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Receipt className="w-4 h-4 text-brand-600" /> Détails du paiement
              </span>
              {reservation.mode_paiement && (
                <span className={`text-[11px] font-black text-white px-2.5 py-0.5 rounded-full ${
                  isAirtel ? 'bg-red-600' : 'bg-blue-600'
                }`}>
                  {reservation.mode_paiement}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-400 block">Référence de transaction</span>
                <span className="font-mono font-extrabold text-slate-900">
                  {reservation.reference_transaction || `RES-${reservation.id}`}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Numéro Mobile Money</span>
                <span className="font-mono font-bold text-slate-800 flex items-center gap-1">
                  <Smartphone className="w-3.5 h-3.5 text-slate-400" />
                  {reservation.telephone_paiement || '—'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Date du règlement</span>
                <span className="font-semibold text-slate-800">
                  {new Date(reservation.date_paiement || reservation.created_at).toLocaleString('fr-FR', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Montant réglé</span>
                <span className="text-base font-black text-emerald-700">
                  {Number(reservation.montant_total || 0).toLocaleString('fr-FR')} FCFA
                </span>
              </div>
            </div>
          </div>

          {/* Récapitulatif de l'excursion */}
          <div className="space-y-3">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Excursion réservée
            </h2>
            <div className="border border-slate-200 rounded-2xl p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900">{exc.titre}</h3>
                <span className="inline-flex items-center gap-1 bg-brand-50 text-brand-700 text-xs font-bold px-3 py-1 rounded-full">
                  <Users className="w-3.5 h-3.5" /> {reservation.nb_places} place{reservation.nb_places > 1 ? 's' : ''}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-brand-600 shrink-0" />
                  <span>
                    {exc.date_excursion
                      ? new Date(exc.date_excursion).toLocaleDateString('fr-FR', {
                          weekday: 'long',
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric'
                        })
                      : '—'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-brand-600 shrink-0" />
                  <span>Départ à <strong>{exc.heure_debut || '08:00'}</strong></span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-brand-600 shrink-0" />
                  <span>{exc.lieu || '—'}</span>
                </div>
                {exc.organisateur?.nom_structure && (
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-brand-600 shrink-0" />
                    <span>Organisé par <strong>{exc.organisateur.nom_structure}</strong></span>
                  </div>
                )}
              </div>

              {exc.point_rendez_vous && (
                <div className="mt-2 p-3 rounded-xl bg-brand-50/70 border border-brand-200/70 flex items-start gap-2 text-xs text-slate-800">
                  <Navigation className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
                  <span><strong>Point de rendez-vous :</strong> {exc.point_rendez_vous}</span>
                </div>
              )}
            </div>
          </div>

          {/* BILLETS INDIVIDUELS AVEC QR CODE UNIQUE PAR PARTICIPANT (SF-31) */}
          {Array.isArray(reservation.billets) && reservation.billets.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-brand-700 flex items-center gap-1.5">
                  <QrCode className="w-4 h-4" />
                  Billets d'embarquement individuels ({reservation.billets.length} QR code{reservation.billets.length > 1 ? 's' : ''})
                </h2>
                <span className="text-[11px] font-semibold text-slate-500">
                  1 QR code unique par participant à présenter au départ
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3.5">
                {reservation.billets.map((billet) => {
                  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://delta-event.netlify.app';
                  const verifyPath = `/verifier-billet/${encodeURIComponent(billet.code_unique)}`;
                  const qrValue = `${origin}${verifyPath}`;
                  const isUsed = billet.statut === 'utilisé';
                  const isCanceled = billet.statut === 'annulé' || reservation.statut === 'annulée';

                  return (
                    <div
                      key={billet.id || billet.code_unique}
                      className="rounded-2xl border border-slate-200 border-l-4 border-l-emerald-600 bg-white p-4 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4 break-inside-avoid"
                    >
                      <div className="space-y-2 flex-1 min-w-0 w-full">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full">
                            Participant {billet.numero_place} / {reservation.billets.length}
                          </span>
                          <span className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
                            isCanceled
                              ? 'bg-red-100 text-red-700'
                              : isUsed
                                ? 'bg-sky-100 text-sky-800'
                                : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            {isCanceled
                              ? 'Annulé'
                              : isUsed
                                ? `Scanné${billet.date_scan ? ` à ${new Date(billet.date_scan).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : ''}`
                                : 'Valide · Prêt à scanner'}
                          </span>
                        </div>

                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                            Code de billet unique
                          </span>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <code className="font-mono text-xs sm:text-sm font-black text-slate-900 bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200 select-all">
                              {billet.code_unique}
                            </code>
                            <button
                              type="button"
                              onClick={() => handleCopyCode(billet.code_unique)}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-brand-700 bg-slate-100 hover:bg-brand-50 px-2.5 py-1.5 rounded-lg transition print:hidden"
                              title="Copier le code du billet"
                            >
                              {copiedCode === billet.code_unique ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-600" /> Copié
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" /> Copier
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        <p className="text-[11px] text-slate-500 leading-snug">
                          Présentez ce QR code à l'organisateur au point de rendez-vous ({exc.point_rendez_vous || exc.lieu}).
                        </p>

                        <Link
                          to={verifyPath}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-700 hover:text-brand-800 hover:underline print:hidden"
                        >
                          <ExternalLink className="w-3 h-3" /> Ouvrir la fiche de vérification de ce billet
                        </Link>
                      </div>

                      {/* QR Code vectoriel haute netteté */}
                      <div className="flex flex-col items-center gap-1.5 sm:border-l sm:border-dashed sm:border-slate-200 sm:pl-4 shrink-0">
                        <div className="bg-white p-2 rounded-xl border border-slate-200 shadow-xs">
                          <DeltaQrCode value={qrValue} size={132} />
                        </div>
                        <span className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400">
                          Scan organisateur
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Notification e-mail + bouton Renvoyer */}
          <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200/80 text-xs text-emerald-900 space-y-2.5 print:hidden">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <MailCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">
                    Billets QR &amp; récapitulatif envoyés{reservation.utilisateur?.email ? ` à ${reservation.utilisateur.email}` : ''}
                  </p>
                  <p className="text-[11px] text-emerald-800/90 mt-0.5">
                    Facture n° <strong>FAC-{new Date(reservation.date_paiement || reservation.created_at).getFullYear()}-{String(reservation.id).padStart(4, '0')}</strong> et <strong>{reservation.nb_places} QR code(s) individuel(s)</strong>. Non reçu ? Vérifiez vos Spams/Promotions ou cliquez sur Renvoyer.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleResendEmail}
                disabled={emailLoading}
                className="shrink-0 inline-flex items-center justify-center gap-1.5 bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-[11px] px-3 py-2 rounded-xl transition disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${emailLoading ? 'animate-spin' : ''}`} />
                {emailLoading ? 'Envoi...' : 'Renvoyer par e-mail'}
              </button>
            </div>
            {emailFeedback && (
              <div className={`p-2.5 rounded-xl text-[11px] font-semibold ${
                emailFeedback.type === 'success'
                  ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                  : 'bg-amber-50 text-amber-900 border border-amber-200'
              }`}>
                {emailFeedback.text}
              </div>
            )}
          </div>

          {pdfError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 print:hidden">
              {pdfError}
            </div>
          )}

          {/* Actions (masquées à l'impression) */}
          <div className="flex flex-col sm:flex-row items-center gap-3 pt-1 print:hidden">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={pdfLoading}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs px-5 py-3 rounded-xl shadow-md transition disabled:opacity-60"
            >
              {pdfLoading ? (
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <FileDown className="w-4 h-4" />
              )}
              {pdfLoading ? 'Génération PDF...' : 'Facture & Billets PDF'}
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs px-4 py-3 rounded-xl transition"
            >
              <Printer className="w-4 h-4" />
              Imprimer
            </button>

            <Link
              to="/mes-reservations"
              className="w-full sm:flex-1 inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm px-5 py-3 rounded-xl shadow-xs transition"
            >
              <span>Voir mes réservations</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
