import React, { useState, useEffect, useRef } from 'react';
import {
  X, Smartphone, ShieldCheck, CheckCircle2, AlertCircle,
  Loader2, Lock, ArrowRight, RotateCcw, Wifi
} from 'lucide-react';

const OPERATORS = [
  {
    id: 'Airtel Money',
    label: 'Airtel Money',
    prefixHint: '074 / 076 / 077',
    placeholder: '077 12 34 56',
    badgeBg: 'bg-red-600',
    ringActive: 'border-red-500 bg-red-50/70 ring-2 ring-red-200',
    btnClass: 'bg-red-600 hover:bg-red-700 shadow-red-600/25',
    accentText: 'text-red-600',
    shortCode: 'AM'
  },
  {
    id: 'Moov Money',
    label: 'Moov Money',
    prefixHint: '060 / 062 / 065 / 066',
    placeholder: '066 12 34 56',
    badgeBg: 'bg-blue-600',
    ringActive: 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-200',
    btnClass: 'bg-blue-600 hover:bg-blue-700 shadow-blue-600/25',
    accentText: 'text-blue-600',
    shortCode: 'MM'
  }
];

/**
 * Modale de paiement Mobile Money (Airtel Money / Moov Money - Gabon)
 * - Étape 1 : Choix de l'opérateur + saisie du numéro (077... / 066...)
 * - Étape 2 : Attente USSD Push (4 secondes) : "Veuillez valider la transaction en saisissant votre code PIN sur votre téléphone..."
 * - Étape 3 : Succès (redirection confirmation) ou Erreur (ex: solde insuffisant pour numéro finissant par 00)
 */
export default function MobileMoneyModal({
  isOpen,
  onClose,
  amount,
  excursionTitle,
  nbPlaces,
  defaultPhone = '',
  onConfirmPayment,
  onPaymentSuccess
}) {
  const [operator, setOperator] = useState(OPERATORS[0]);
  const [phone, setPhone] = useState('');
  const [step, setStep] = useState('form'); // 'form' | 'ussd' | 'error' | 'success'
  const [progress, setProgress] = useState(0);
  const [errorInfo, setErrorInfo] = useState({ title: '', message: '' });
  const [successData, setSuccessData] = useState(null);
  const [validationError, setValidationError] = useState('');

  const timersRef = useRef([]);

  const clearAllTimers = () => {
    timersRef.current.forEach((t) => {
      clearTimeout(t);
      clearInterval(t);
    });
    timersRef.current = [];
  };

  useEffect(() => {
    if (isOpen) {
      setStep('form');
      setProgress(0);
      setErrorInfo({ title: '', message: '' });
      setSuccessData(null);
      setValidationError('');
      // Pré-remplir avec le téléphone profil s'il correspond à un préfixe Gabon 07/06
      const cleanDefault = String(defaultPhone || '').replace(/^\+?241\s*/, '').trim();
      if (cleanDefault.startsWith('06')) {
        setOperator(OPERATORS[1]);
        setPhone(cleanDefault);
      } else if (cleanDefault.startsWith('07')) {
        setOperator(OPERATORS[0]);
        setPhone(cleanDefault);
      } else {
        setPhone('');
      }
    } else {
      clearAllTimers();
    }
    return () => clearAllTimers();
  }, [isOpen, defaultPhone]);

  if (!isOpen) return null;

  const handleOperatorSwitch = (op) => {
    setOperator(op);
    setValidationError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setValidationError('');

    const digits = phone.replace(/\D/g, '');
    let localDigits = digits;
    if (localDigits.startsWith('241') && localDigits.length >= 11) {
      localDigits = localDigits.slice(3);
      if (!localDigits.startsWith('0')) localDigits = '0' + localDigits;
    }

    if (localDigits.length < 8 || localDigits.length > 10) {
      setValidationError('Veuillez saisir un numéro valide à 8 ou 9 chiffres (ex : ' + operator.placeholder + ').');
      return;
    }

    if (operator.id === 'Airtel Money' && !localDigits.startsWith('07')) {
      setValidationError('Un numéro Airtel Money commence par 07 (ex : 074, 076 ou 077).');
      return;
    }

    if (operator.id === 'Moov Money' && !localDigits.startsWith('06')) {
      setValidationError('Un numéro Moov Money commence par 06 (ex : 060, 062, 065 ou 066).');
      return;
    }

    // Démarrer l'animation d'attente USSD Push (4 secondes)
    setStep('ussd');
    setProgress(8);

    const startTime = Date.now();
    const durationMs = 4000;

    const progressTimer = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const pct = Math.min(95, Math.round((elapsed / durationMs) * 100));
      setProgress(pct);
    }, 100);
    timersRef.current.push(progressTimer);

    const finishTimer = setTimeout(async () => {
      clearInterval(progressTimer);
      setProgress(100);

      try {
        const res = await onConfirmPayment({
          mode_paiement: operator.id,
          telephone_paiement: localDigits
        });

        setSuccessData(res);
        setStep('success');

        const redirectTimer = setTimeout(() => {
          onPaymentSuccess?.(res);
        }, 1000);
        timersRef.current.push(redirectTimer);
      } catch (err) {
        const isInsufficient = err.status === 402 || err.data?.code === 'INSUFFICIENT_FUNDS';
        const isPinRejected = err.data?.code === 'PIN_REJECTED';
        setErrorInfo({
          title: isInsufficient
            ? 'Solde insuffisant'
            : isPinRejected
              ? 'Transaction annulée'
              : 'Paiement refusé',
          message: err.message || 'La transaction Mobile Money n’a pas pu aboutir.'
        });
        setStep('error');
      }
    }, durationMs);
    timersRef.current.push(finishTimer);
  };

  const handleRetry = () => {
    clearAllTimers();
    setStep('form');
    setProgress(0);
    setErrorInfo({ title: '', message: '' });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200">

        {/* En-tête de la modale */}
        <div className="bg-slate-900 text-white px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center">
              <Smartphone className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold tracking-tight">Paiement Mobile Money</h3>
              <p className="text-[11px] text-slate-300 flex items-center gap-1">
                <Lock className="w-3 h-3 text-emerald-400" /> Transaction sécurisée · Gabon
              </p>
            </div>
          </div>

          {step !== 'ussd' && step !== 'success' && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition"
              aria-label="Fermer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Bandeau récapitulatif montant */}
        <div className="bg-slate-50 border-b border-slate-200/80 px-6 py-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Réservation ({nbPlaces} place{nbPlaces > 1 ? 's' : ''})
            </span>
            <p className="text-xs font-bold text-slate-800 truncate">{excursionTitle}</p>
          </div>
          <div className="text-right shrink-0">
            <span className="text-[10px] font-bold uppercase text-slate-400 block">Total à payer</span>
            <span className="text-lg font-black text-brand-700">
              {Number(amount || 0).toLocaleString('fr-FR')} <span className="text-xs">FCFA</span>
            </span>
          </div>
        </div>

        {/* CONTENU DYNAMIQUE SELON L'ÉTAPE */}
        <div className="p-6">
          {/* ÉTAPE 1 : FORMULAIRE OPÉRATEUR + NUMÉRO */}
          {step === 'form' && (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                  1. Choisissez votre opérateur
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {OPERATORS.map((op) => {
                    const active = operator.id === op.id;
                    return (
                      <button
                        key={op.id}
                        type="button"
                        onClick={() => handleOperatorSwitch(op)}
                        className={`p-3.5 rounded-2xl border-2 text-left transition-all ${
                          active
                            ? op.ringActive
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className={`inline-flex items-center justify-center px-2 py-0.5 rounded-lg text-[10px] font-black text-white tracking-wider ${op.badgeBg}`}>
                            {op.shortCode}
                          </span>
                          {active && <CheckCircle2 className={`w-4 h-4 ${op.accentText}`} />}
                        </div>
                        <span className="block font-extrabold text-sm text-slate-900">{op.label}</span>
                        <span className="block text-[10px] text-slate-500 mt-0.5">{op.prefixHint}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  2. Numéro de téléphone {operator.label}
                </label>
                <div className="flex items-center rounded-xl border border-slate-300 bg-white focus-within:ring-2 focus-within:ring-brand-500 focus-within:border-brand-500 overflow-hidden">
                  <span className="inline-flex items-center gap-1.5 px-3 py-3 bg-slate-100 text-slate-700 text-xs font-extrabold border-r border-slate-200 select-none">
                    <svg
                      viewBox="0 0 18 12"
                      className="w-[18px] h-3 rounded-[2px] shadow-sm shrink-0"
                      aria-hidden="true"
                    >
                      <rect width="18" height="4" y="0" fill="#009E60" />
                      <rect width="18" height="4" y="4" fill="#FCD116" />
                      <rect width="18" height="4" y="8" fill="#3A75C4" />
                    </svg>
                    +241
                  </span>
                  <input
                    type="tel"
                    required
                    autoFocus
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (validationError) setValidationError('');
                    }}
                    placeholder={operator.placeholder}
                    className="flex-1 px-3 py-3 text-sm font-mono font-bold text-slate-900 tracking-wider outline-none"
                  />
                </div>
                <p className="text-[11px] text-slate-400 mt-1.5">
                  Une demande de validation (USSD Push) sera envoyée sur ce numéro.
                </p>
              </div>

              {validationError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{validationError}</span>
                </div>
              )}

              <button
                type="submit"
                className={`w-full text-white font-black text-sm py-3.5 px-4 rounded-2xl shadow-lg transition flex items-center justify-center gap-2 ${operator.btnClass}`}
              >
                <span>Payer {Number(amount || 0).toLocaleString('fr-FR')} FCFA</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <p className="text-[11px] text-center text-slate-400 flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                Frais de transaction : 0 FCFA · Confirmation instantanée
              </p>
            </form>
          )}

          {/* ÉTAPE 2 : ATTENTE USSD PUSH (4 SECONDES) */}
          {step === 'ussd' && (
            <div className="py-4 text-center space-y-5">
              {/* Animation téléphone + ondes */}
              <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
                <span className={`absolute inset-0 rounded-full animate-ping opacity-25 ${operator.badgeBg}`} />
                <div className={`relative w-16 h-16 rounded-2xl ${operator.badgeBg} text-white flex items-center justify-center shadow-lg`}>
                  <Smartphone className="w-8 h-8 animate-pulse" />
                </div>
              </div>

              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 bg-slate-100 px-3 py-1 rounded-full">
                  <Wifi className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
                  Requête USSD Push envoyée ({operator.label})
                </div>
                <h4 className="text-base font-extrabold text-slate-900 leading-snug px-2">
                  Veuillez valider la transaction en saisissant votre code PIN sur votre téléphone...
                </h4>
                <p className="text-xs text-slate-500">
                  Numéro sollicité : <strong className="font-mono text-slate-800">{phone}</strong>
                </p>
              </div>

              {/* Aperçu visuel fenêtre USSD */}
              <div className="bg-slate-900 text-slate-100 rounded-2xl p-4 text-left font-mono text-[11px] space-y-1.5 border border-slate-700 shadow-inner">
                <div className="flex items-center justify-between text-[10px] text-slate-400 border-b border-slate-700 pb-1.5">
                  <span>{operator.label} USSD</span>
                  <span className="text-emerald-400 flex items-center gap-1">
                    <Loader2 className="w-3 h-3 animate-spin" /> En attente PIN...
                  </span>
                </div>
                <p>Marchand : <strong>DELTA-EVENTS</strong></p>
                <p>Montant : <strong className="text-emerald-400">{Number(amount || 0).toLocaleString('fr-FR')} FCFA</strong></p>
                <p className="text-slate-400">Entrez votre code secret pour confirmer.</p>
              </div>

              {/* Barre de progression */}
              <div className="space-y-1">
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-150 rounded-full ${operator.badgeBg}`}
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-400">Ne fermez pas cette fenêtre...</p>
              </div>
            </div>
          )}

          {/* ÉTAPE 3 : ERREUR (SOLDE INSUFFISANT / PIN REFUSÉ) */}
          {step === 'error' && (
            <div className="py-3 text-center space-y-5">
              <div className="w-16 h-16 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
                <AlertCircle className="w-9 h-9" />
              </div>

              <div className="space-y-1.5">
                <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider bg-red-100 text-red-700 px-2.5 py-0.5 rounded-full">
                  Échec de la transaction · {operator.label}
                </span>
                <h4 className="text-lg font-black text-slate-900">{errorInfo.title}</h4>
                <p className="text-xs text-slate-600 leading-relaxed bg-red-50/70 border border-red-200 rounded-xl p-3">
                  {errorInfo.message}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={handleRetry}
                  className="flex-1 inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs py-3 px-4 rounded-xl transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Réessayer avec un autre numéro
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition"
                >
                  Annuler
                </button>
              </div>
            </div>
          )}

          {/* ÉTAPE 4 : SUCCÈS */}
          {step === 'success' && (
            <div className="py-5 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <div className="space-y-1">
                <h4 className="text-lg font-black text-emerald-900">Paiement confirmé !</h4>
                <p className="text-xs text-slate-600">
                  Statut de votre réservation : <strong className="text-emerald-700">Payé</strong> via <strong>{successData?.mode_paiement || operator.label}</strong>
                </p>
                {successData?.reference_transaction && (
                  <p className="text-[11px] font-mono text-slate-500 bg-slate-100 inline-block px-3 py-1 rounded-lg mt-1">
                    Réf : {successData.reference_transaction}
                  </p>
                )}
              </div>
              <p className="text-xs text-brand-600 font-semibold flex items-center justify-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Redirection vers votre reçu de confirmation...
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
