import React, { useState, useEffect, useRef } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  QrCode, Camera, Keyboard, X, CheckCircle2, AlertTriangle,
  XCircle, Upload, User, MapPin, Calendar, Clock, ShieldCheck, RefreshCw
} from 'lucide-react';
import { scanTicketApi } from '../services/api';

const playBeep = (isSuccess) => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isSuccess ? 'sine' : 'sawtooth';
    osc.frequency.setValueAtTime(isSuccess ? 880 : 260, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.22);
  } catch {
    // ignore audio restrictions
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
  const fileInputRef = useRef(null);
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

  const processScannedCode = async (rawCode) => {
    if (!rawCode || processingRef.current) return;
    processingRef.current = true;
    setScanning(true);

    try {
      const data = await scanTicketApi(rawCode);
      playBeep(true);
      const entry = {
        status: 'success',
        code: data.code || 'CHECKIN_SUCCESS',
        message: data.message,
        billet: data.billet,
        progress: data.progress,
        at: new Date()
      };
      setResult(entry);
      setHistory((prev) => [entry, ...prev].slice(0, 10));
      setManualCode('');
      if (onTicketScanned) onTicketScanned(data);
    } catch (err) {
      playBeep(false);
      const errCode = err.data?.code || 'ERROR';
      const isDuplicate = errCode === 'ALREADY_SCANNED';
      const entry = {
        status: isDuplicate ? 'duplicate' : 'error',
        code: errCode,
        message: err.message || 'Billet invalide ou non reconnu.',
        billet: err.data?.billet || null,
        at: new Date()
      };
      setResult(entry);
      setHistory((prev) => [entry, ...prev].slice(0, 10));
    } finally {
      setScanning(false);
      setTimeout(() => {
        processingRef.current = false;
      }, 1500);
    }
  };

  const startCamera = async () => {
    setCameraError('');
    await stopCamera();

    try {
      const html5QrCode = new Html5Qrcode(readerRegionId);
      scannerInstanceRef.current = html5QrCode;

      await html5QrCode.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 230, height: 230 } },
        (decodedText) => {
          if (!processingRef.current) {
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

  const handleScanImageFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError('');
    await stopCamera();

    try {
      const tempScanner = new Html5Qrcode('delta-qr-file-hidden');
      const decoded = await tempScanner.scanFile(file, false);
      tempScanner.clear();
      await processScannedCode(decoded);
    } catch {
      setCameraError("Aucun QR code lisible n'a été détecté sur cette image. Essayez une capture plus nette ou saisissez le code manuellement.");
    } finally {
      e.target.value = '';
    }
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    processScannedCode(manualCode.trim());
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/70 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-lg w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 to-emerald-950 text-white p-5 flex items-center justify-between sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center">
              <QrCode className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <h3 className="text-base font-extrabold leading-tight">Contrôle &amp; Scan des Billets QR</h3>
              <p className="text-[11px] text-emerald-200/90">
                Point de rendez-vous — Validation individuelle par participant
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="p-1.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition"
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
              onClick={() => setTab('camera')}
              className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl transition ${
                tab === 'camera' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Camera className="w-4 h-4 text-brand-600" />
              Caméra / Image QR
            </button>
            <button
              type="button"
              onClick={() => setTab('manual')}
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
              <div className="relative rounded-2xl overflow-hidden bg-slate-950 border border-slate-200 min-h-[240px] flex flex-col items-center justify-center">
                <div id={readerRegionId} className="w-full" />
                {!cameraActive && (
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
                  type="text"
                  required
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  placeholder="Ex : DE-2026-0013-P1-A7F3"
                  className="w-full p-3 rounded-xl border border-slate-300 font-mono text-sm uppercase focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                />
              </div>
              <button
                type="submit"
                disabled={scanning}
                className="w-full inline-flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-500 text-white font-extrabold text-xs sm:text-sm py-3 rounded-xl shadow-md transition disabled:opacity-60"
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

          {/* Verdict immédiat du scan */}
          {result && (
            <div
              className={`rounded-2xl p-4 border-2 space-y-3 ${
                result.status === 'success'
                  ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                  : result.status === 'duplicate'
                    ? 'bg-amber-50 border-amber-400 text-amber-950'
                    : 'bg-red-50 border-red-400 text-red-950'
              }`}
            >
              <div className="flex items-start gap-3">
                {result.status === 'success' ? (
                  <CheckCircle2 className="w-7 h-7 text-emerald-600 shrink-0" />
                ) : result.status === 'duplicate' ? (
                  <AlertTriangle className="w-7 h-7 text-amber-600 shrink-0" />
                ) : (
                  <XCircle className="w-7 h-7 text-red-600 shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <h4 className="text-sm font-black uppercase tracking-tight">
                    {result.status === 'success'
                      ? 'Embarquement validé !'
                      : result.status === 'duplicate'
                        ? 'Billet déjà scanné (Doublon)'
                        : 'Embarquement refusé'}
                  </h4>
                  <p className="text-xs mt-0.5 font-medium leading-relaxed">{result.message}</p>
                </div>
              </div>

              {result.billet && (
                <div className="bg-white/90 rounded-xl p-3 border border-slate-200/80 text-xs space-y-1.5 text-slate-700">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-slate-900 flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-brand-600" />
                      {result.billet.client_nom}
                    </span>
                    <span className="text-[11px] font-black bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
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
                    className="flex items-center justify-between gap-2 text-[11px] bg-slate-50 px-3 py-2 rounded-xl border border-slate-100"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          item.status === 'success'
                            ? 'bg-emerald-500'
                            : item.status === 'duplicate'
                              ? 'bg-amber-500'
                              : 'bg-red-500'
                        }`}
                      />
                      <span className="font-mono font-bold text-slate-800 truncate">
                        {item.billet?.code_unique || 'Code invalide'}
                      </span>
                      {item.billet?.client_nom && (
                        <span className="text-slate-500 truncate">· {item.billet.client_nom}</span>
                      )}
                    </div>
                    <span className="text-slate-400 shrink-0">
                      {item.at.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </span>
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
