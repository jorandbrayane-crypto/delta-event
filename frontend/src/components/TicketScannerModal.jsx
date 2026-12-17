import React, { useState, useEffect, useRef } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  QrCode, Camera, Keyboard, X, CheckCircle2, AlertTriangle,
  XCircle, Upload, User, MapPin, ShieldCheck, RefreshCw, ArrowRight
} from 'lucide-react';
import { scanTicketApi } from '../services/api';

const playFeedbackSound = (isSuccess) => {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(isSuccess ? 80 : [140, 80, 140]);
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();

    if (isSuccess) {
      // Double bip ascendant clair de validation
      const notes = [880, 1175];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = ctx.currentTime + idx * 0.11;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.09, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.16);
      });
    } else {
      // Double alerte grave (ticket déjà scanné / refusé)
      [0, 0.16].forEach((offset) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = ctx.currentTime + offset;
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, start);
        gain.gain.setValueAtTime(0.09, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.13);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.13);
      });
    }
  } catch {
    // ignore audio/vibration restrictions
  }
};

export default function TicketScannerModal({ isOpen, onClose, onTicketScanned = null }) {
  const [tab, setTab] = useState('camera'); // 'camera' | 'manual'
  const [manualCode, setManualCode] = useState('');
  const [scanning, setScanning] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [result, setResult] = useState(null); // { status: 'success' | 'duplicate' | 'error', message, code, billet, progress }
  const [history, setHistory] = useState([]);

  const scannerInstanceRef = useRef(null);
  const processingRef = useRef(false);
  const scanLockedRef = useRef(false); // Empêche tout double-scan involontaire tant que l'opérateur ne passe pas au ticket suivant
  const fileInputRef = useRef(null);
  const manualInputRef = useRef(null);
  const readerRegionId = 'delta-qr-camera-region';

  const stopCamera = async () => {
    const instance = scannerInstanceRef.current;
    if (instance) {
      try {
        if (instance.isScanning) {
          await instance.stop();
        }
        await instance.clear();
      } catch {
        // ignore stop cleanup error
      }
      scannerInstanceRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setResult(null);
      setCameraError('');
      setManualCode('');
      scanLockedRef.current = false;
      processingRef.current = false;
    }
    return () => {
      stopCamera();
    };
  }, [isOpen]);

  useEffect(() => {
    if (tab !== 'camera') {
      stopCamera();
    }
  }, [tab]);

  const pauseCameraSafely = () => {
    const instance = scannerInstanceRef.current;
    if (!instance) return;
    try {
      if (instance.isScanning) {
        instance.pause(true);
      }
    } catch {
      // fallback : scanLockedRef bloque déjà tout nouveau décodage
    }
  };

  const processScannedCode = async (rawCode) => {
    if (!rawCode || processingRef.current || scanLockedRef.current) return;
    processingRef.current = true;
    scanLockedRef.current = true;
    setScanning(true);
    pauseCameraSafely();

    try {
      const data = await scanTicketApi(rawCode);
      playFeedbackSound(true);
      const entry = {
        status: 'success',
        code: data.code || 'CHECKIN_SUCCESS',
        message: data.message || 'Ticket validé avec succès !',
        billet: data.billet,
        progress: data.progress,
        at: new Date()
      };
      setResult(entry);
      setHistory((prev) => [entry, ...prev].slice(0, 12));
      setManualCode('');
      if (onTicketScanned) onTicketScanned(data);
    } catch (err) {
      playFeedbackSound(false);
      const errCode = err.data?.code || 'ERROR';
      const isDuplicate = errCode === 'ALREADY_SCANNED';
      const entry = {
        status: isDuplicate ? 'duplicate' : 'error',
        code: errCode,
        message: err.message || 'Ticket invalide ou non reconnu.',
        billet: err.data?.billet || null,
        at: new Date()
      };
      setResult(entry);
      setHistory((prev) => [entry, ...prev].slice(0, 12));
    } finally {
      setScanning(false);
      processingRef.current = false;
    }
  };

  const startCamera = async () => {
    setCameraError('');
    setResult(null);
    scanLockedRef.current = false;
    await stopCamera();

    try {
      const html5QrCode = new Html5Qrcode(readerRegionId);
      scannerInstanceRef.current = html5QrCode;

      await html5QrCode.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 230, height: 230 } },
        (decodedText) => {
          if (!processingRef.current && !scanLockedRef.current) {
            processScannedCode(decodedText);
          }
        },
        () => {}
      );
      setCameraActive(true);
    } catch (err) {
      console.error('Erreur caméra QR:', err);
      setCameraActive(false);
      setCameraError(
        "Impossible d'accéder à la caméra sur cet appareil (permission refusée ou aucune webcam détectée). Vous pouvez importer une image QR ou saisir le code unique manuellement."
      );
    }
  };

  const handleScanNextTicket = async () => {
    setResult(null);
    setCameraError('');
    setManualCode('');
    scanLockedRef.current = false;
    processingRef.current = false;

    if (tab === 'camera') {
      const instance = scannerInstanceRef.current;
      if (instance && cameraActive) {
        try {
          // Etat 3 = PAUSED dans html5-qrcode
          if (typeof instance.getState === 'function' ? instance.getState() === 3 : true) {
            instance.resume();
          }
        } catch {
          await startCamera();
        }
      }
    } else {
      setTimeout(() => {
        manualInputRef.current?.focus();
      }, 40);
    }
  };

  const handleScanImageFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError('');
    setResult(null);
    scanLockedRef.current = false;
    await stopCamera();

    try {
      const tempScanner = new Html5Qrcode('delta-qr-file-hidden');
      const decoded = await tempScanner.scanFile(file, false);
      tempScanner.clear();
      await processScannedCode(decoded);
    } catch {
      setCameraError(
        "Aucun QR code lisible n'a été détecté sur cette image. Essayez une capture plus nette ou saisissez le code manuellement."
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    scanLockedRef.current = false;
    processScannedCode(manualCode.trim());
  };

  if (!isOpen) return null;

  const isSuccess = result?.status === 'success';
  const isDuplicate = result?.status === 'duplicate';
  const isRedAlert = isDuplicate || result?.status === 'error';

  const modalFrameClass = isRedAlert
    ? 'border-2 border-red-600 ring-4 ring-red-600/35'
    : isSuccess
      ? 'border-2 border-emerald-500 ring-4 ring-emerald-500/25'
      : 'border border-slate-200';

  const headerBgClass = isRedAlert
    ? 'bg-gradient-to-r from-red-700 to-rose-700'
    : isSuccess
      ? 'bg-gradient-to-r from-emerald-600 to-brand-700'
      : 'bg-gradient-to-r from-slate-900 to-emerald-950';

  const cameraFrameClass = isRedAlert
    ? 'border-4 border-red-600 bg-red-950 ring-4 ring-red-500/35'
    : isSuccess
      ? 'border-4 border-emerald-500 bg-emerald-950 ring-4 ring-emerald-500/30'
      : 'border-2 border-slate-200 bg-slate-950';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/75 backdrop-blur-xs">
      <div className={`bg-white rounded-3xl max-w-lg w-full max-h-[92vh] overflow-y-auto shadow-2xl transition-all duration-200 ${modalFrameClass}`}>
        {/* Header dynamique (Neutre / Vert succès / Rouge alerte doublon) */}
        <div className={`${headerBgClass} text-white p-5 flex items-center justify-between sticky top-0 z-20 transition-colors duration-200`}>
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              isRedAlert
                ? 'bg-white/20 border border-white/30'
                : isSuccess
                  ? 'bg-white/20 border border-white/30'
                  : 'bg-emerald-500/20 border border-emerald-400/30'
            }`}>
              {isRedAlert ? (
                <XCircle className="w-5 h-5 text-white" />
              ) : isSuccess ? (
                <CheckCircle2 className="w-5 h-5 text-white" />
              ) : (
                <QrCode className="w-5 h-5 text-emerald-300" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-extrabold leading-tight truncate">
                {isSuccess
                  ? 'Ticket validé avec succès'
                  : isDuplicate
                    ? 'Ticket déjà scanné'
                    : isRedAlert
                      ? 'Ticket refusé'
                      : 'Contrôle & Scan des Billets QR'}
              </h3>
              <p className={`text-[11px] truncate ${
                isRedAlert ? 'text-red-100' : isSuccess ? 'text-emerald-100' : 'text-emerald-200/90'
              }`}>
                {isSuccess
                  ? 'Embarquement enregistré — prêt pour le participant suivant'
                  : isDuplicate
                    ? 'Alerte doublon : ce billet a déjà été validé'
                    : isRedAlert
                      ? 'Ce ticket ne peut pas être validé'
                      : 'Point de rendez-vous — Validation individuelle par participant'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="p-1.5 rounded-xl text-white/80 hover:text-white hover:bg-white/15 transition shrink-0"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Onglets Caméra / Saisie manuelle */}
          <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-2xl text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setTab('camera');
                setResult(null);
                scanLockedRef.current = false;
              }}
              className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl transition ${
                tab === 'camera' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Camera className="w-4 h-4 text-brand-600" />
              Caméra / Image QR
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('manual');
                setResult(null);
                scanLockedRef.current = false;
              }}
              className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl transition ${
                tab === 'manual' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Keyboard className="w-4 h-4 text-brand-600" />
              Saisir le code unique
            </button>
          </div>

          {/* Zone de scan Caméra */}
          {tab === 'camera' && (
            <div className="space-y-3">
              <div className={`relative rounded-2xl overflow-hidden min-h-[250px] flex flex-col items-center justify-center transition-all duration-200 ${cameraFrameClass}`}>
                <div id={readerRegionId} className="w-full" />

                {!cameraActive && !result && (
                  <div className="p-6 text-center space-y-3 text-slate-200">
                    <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center mx-auto">
                      <Camera className="w-7 h-7 text-emerald-400" />
                    </div>
                    <p className="text-xs text-slate-300 max-w-xs mx-auto">
                      Activez la caméra pour scanner le QR code du participant au point de rendez-vous.
                    </p>
                    <button
                      type="button"
                      onClick={startCamera}
                      className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs px-4 py-2.5 rounded-xl shadow-md transition"
                    >
                      <Camera className="w-4 h-4" />
                      Activer la caméra
                    </button>
                  </div>
                )}

                {/* Overlay plein cadre directement sur le scanner : VERT (validé) ou ROUGE (déjà scanné / refusé) */}
                {result && (
                  <div
                    className={`absolute inset-0 z-10 flex flex-col items-center justify-center p-5 text-center text-white backdrop-blur-[2px] ${
                      isSuccess ? 'bg-emerald-600/95' : 'bg-red-600/95'
                    }`}
                  >
                    <div className="w-14 h-14 rounded-full bg-white/20 border-2 border-white/40 flex items-center justify-center mb-3 shadow-lg">
                      {isSuccess ? (
                        <CheckCircle2 className="w-9 h-9 text-white" />
                      ) : isDuplicate ? (
                        <AlertTriangle className="w-9 h-9 text-white" />
                      ) : (
                        <XCircle className="w-9 h-9 text-white" />
                      )}
                    </div>

                    <h4 className="text-lg sm:text-xl font-black tracking-tight">
                      {isSuccess
                        ? 'Ticket validé avec succès !'
                        : isDuplicate
                          ? 'Ticket déjà scanné !'
                          : 'Ticket refusé !'}
                    </h4>

                    {result.billet && (
                      <p className="text-xs sm:text-sm font-bold text-white/95 mt-1">
                        {result.billet.client_nom} — Participant {result.billet.numero_place}/{result.billet.total_places}
                      </p>
                    )}

                    <p className="text-[11px] sm:text-xs text-white/90 mt-1 max-w-xs leading-relaxed">
                      {result.message}
                    </p>

                    {result.progress && isSuccess && (
                      <span className="mt-2 inline-flex items-center gap-1.5 bg-black/20 px-3 py-1 rounded-full text-[11px] font-extrabold text-white">
                        Embarquement : {result.progress.checkedIn} / {result.progress.total} présent(s)
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={handleScanNextTicket}
                      className={`mt-4 inline-flex items-center gap-2 bg-white font-black text-xs sm:text-sm px-5 py-2.5 rounded-xl shadow-lg transition hover:scale-[1.02] ${
                        isSuccess
                          ? 'text-emerald-800 hover:bg-emerald-50'
                          : 'text-red-700 hover:bg-red-50'
                      }`}
                    >
                      <QrCode className="w-4 h-4" />
                      <span>Scanner un autre ticket</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <div id="delta-qr-file-hidden" className="hidden" />

              <div className="flex flex-wrap items-center justify-between gap-2">
                {cameraActive ? (
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 px-3 py-2 rounded-xl transition"
                  >
                    Arrêter la caméra
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-500">Pas de caméra ? Importez une capture du QR :</span>
                )}

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 px-3.5 py-2 rounded-xl transition"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Scanner depuis une image
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleScanImageFile}
                  className="hidden"
                />
              </div>

              {cameraError && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 font-medium">
                  {cameraError}
                </div>
              )}
            </div>
          )}

          {/* Zone de saisie manuelle du code billet */}
          {tab === 'manual' && (
            <form onSubmit={handleManualSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Code unique du billet ou lien scanné
                </label>
                <input
                  ref={manualInputRef}
                  type="text"
                  required
                  value={manualCode}
                  onChange={(e) => {
                    setManualCode(e.target.value);
                    if (result) {
                      setResult(null);
                      scanLockedRef.current = false;
                    }
                  }}
                  placeholder="Ex : DE-2026-0013-P1-A7F3"
                  className={`w-full p-3 rounded-xl border-2 font-mono text-sm uppercase focus:outline-none focus:ring-2 transition ${
                    isRedAlert
                      ? 'border-red-500 bg-red-50/40 text-red-900 focus:ring-red-500'
                      : isSuccess
                        ? 'border-emerald-500 bg-emerald-50/40 text-emerald-900 focus:ring-emerald-500'
                        : 'border-slate-300 focus:ring-brand-500 focus:border-brand-500'
                  }`}
                />
              </div>
              <button
                type="submit"
                disabled={scanning}
                className={`w-full inline-flex items-center justify-center gap-2 text-white font-extrabold text-xs sm:text-sm py-3 rounded-xl shadow-md transition disabled:opacity-60 ${
                  isRedAlert
                    ? 'bg-red-600 hover:bg-red-500'
                    : 'bg-brand-600 hover:bg-brand-500'
                }`}
              >
                {scanning ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4" />
                )}
                {scanning ? 'Vérification en cours...' : "Vérifier et valider l'embarquement"}
              </button>
            </form>
          )}

          {/* Fiche verdict détaillée sous le scanner (Vert = validé / Rouge = déjà scanné ou refusé) */}
          {result && (
            <div
              className={`rounded-2xl border-2 overflow-hidden shadow-md ${
                isSuccess
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
                  : 'bg-red-50 border-red-600 text-red-950'
              }`}
            >
              <div
                className={`px-4 py-3 flex items-center gap-3 text-white ${
                  isSuccess ? 'bg-emerald-600' : 'bg-red-600'
                }`}
              >
                {isSuccess ? (
                  <CheckCircle2 className="w-6 h-6 shrink-0" />
                ) : isDuplicate ? (
                  <AlertTriangle className="w-6 h-6 shrink-0" />
                ) : (
                  <XCircle className="w-6 h-6 shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <h4 className="text-sm font-black uppercase tracking-tight">
                    {isSuccess
                      ? 'Ticket validé avec succès !'
                      : isDuplicate
                        ? 'Ticket déjà scanné (Doublon)'
                        : 'Ticket refusé'}
                  </h4>
                  <p className="text-xs text-white/95 font-medium leading-snug mt-0.5">
                    {result.message}
                  </p>
                </div>
              </div>

              <div className="p-4 space-y-3">
                {result.billet && (
                  <div className="bg-white rounded-xl p-3 border border-slate-200/80 text-xs space-y-1.5 text-slate-700">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-slate-900 flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-brand-600" />
                        {result.billet.client_nom}
                      </span>
                      <span className={`text-[11px] font-black px-2 py-0.5 rounded-full ${
                        isSuccess
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-red-100 text-red-800'
                      }`}>
                        Participant {result.billet.numero_place} / {result.billet.total_places}
                      </span>
                    </div>
                    <div className="font-bold text-slate-800">{result.billet.excursion_titre}</div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                      <span className="font-mono font-bold text-slate-700">{result.billet.code_unique}</span>
                      <span>•</span>
                      <span className={result.billet.statut_paiement === 'payé' ? 'text-emerald-700 font-bold' : 'text-amber-700 font-bold'}>
                        {result.billet.statut_paiement === 'payé'
                          ? `Payé (${result.billet.mode_paiement || 'Mobile Money'})`
                          : 'Paiement en attente'}
                      </span>
                    </div>
                    {result.billet.point_rendez_vous && (
                      <div className="text-[11px] text-slate-600 flex items-center gap-1 pt-0.5">
                        <MapPin className="w-3 h-3 text-brand-600 shrink-0" />
                        <span>{result.billet.point_rendez_vous}</span>
                      </div>
                    )}
                    {result.progress && (
                      <div className="pt-1.5 mt-1 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold text-emerald-700">
                        <span>Progression embarquement sortie :</span>
                        <span>{result.progress.checkedIn} / {result.progress.total} présent(s)</span>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleScanNextTicket}
                  className={`w-full inline-flex items-center justify-center gap-2 font-extrabold text-xs sm:text-sm py-2.5 px-4 rounded-xl shadow-xs transition text-white ${
                    isSuccess
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-red-600 hover:bg-red-700'
                  }`}
                >
                  <QrCode className="w-4 h-4" />
                  <span>Scanner un autre ticket</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Historique de la session de contrôle */}
          {history.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                Derniers contrôles de la session ({history.length})
              </span>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {history.map((item, idx) => (
                  <div
                    key={idx}
                    className={`flex items-center justify-between gap-2 text-[11px] px-3 py-2 rounded-xl border ${
                      item.status === 'success'
                        ? 'bg-emerald-50/60 border-emerald-200/70'
                        : 'bg-red-50/70 border-red-200/80'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          item.status === 'success' ? 'bg-emerald-500' : 'bg-red-600'
                        }`}
                      />
                      <span className="font-mono font-bold text-slate-800 truncate">
                        {item.billet?.code_unique || 'Code invalide'}
                      </span>
                      {item.billet?.client_nom && (
                        <span className="text-slate-500 truncate">· {item.billet.client_nom}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-md ${
                        item.status === 'success'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-red-100 text-red-700'
                      }`}>
                        {item.status === 'success'
                          ? 'Validé'
                          : item.status === 'duplicate'
                            ? 'Déjà scanné'
                            : 'Refusé'}
                      </span>
                      <span className="text-slate-400">
                        {item.at.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
