import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Mail, Lock, AlertCircle, ArrowRight,
  RefreshCw, ExternalLink, MailWarning, KeyRound, CheckCircle2, Eye, EyeOff
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { resetPasswordApi, resendVerificationApi, verifyEmailCodeApi } from '../services/api';
import { DeltaLogoMark } from '../components/DeltaLogo';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Gestion compte non vérifié par email
  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyCodeLoading, setVerifyCodeLoading] = useState(false);
  const [verifySuccessMsg, setVerifySuccessMsg] = useState('');
  const [resendLoading, setResendLoading] = useState(false);
  const [resendFeedback, setResendFeedback] = useState(null);

  // SF-04 Forgot password
  const [resetOpen, setResetOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetFeedback, setResetFeedback] = useState(null);
  const [resetLoading, setResetLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError('');
      setUnverifiedEmail('');
      setResendFeedback(null);

      const data = await login(email, password);
      const redirectTo = location.state?.from;
      if (redirectTo && redirectTo !== '/connexion' && redirectTo !== '/inscription') {
        navigate(redirectTo, { replace: true });
      } else if (data.role === 'admin') {
        navigate('/admin');
      } else if (data.role === 'organisateur') {
        navigate('/organisateur');
      } else {
        navigate('/mes-reservations');
      }
    } catch (err) {
      setError(err.message || 'Identifiants incorrects');
      if (err.data?.needsVerification) {
        setUnverifiedEmail(err.data.email || email);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = async () => {
    if (!unverifiedEmail || !verifyCode.trim()) return;
    try {
      setVerifyCodeLoading(true);
      setResendFeedback(null);
      const res = await verifyEmailCodeApi({
        email: unverifiedEmail,
        code: verifyCode.trim()
      });
      setUnverifiedEmail('');
      setError('');
      setVerifyCode('');
      setVerifySuccessMsg(res.message || 'Email confirmé ! Vous pouvez maintenant vous connecter.');
    } catch (err) {
      setResendFeedback({
        type: 'error',
        text: err.message || 'Code de confirmation invalide.'
      });
    } finally {
      setVerifyCodeLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!unverifiedEmail) return;
    try {
      setResendLoading(true);
      setResendFeedback(null);
      const res = await resendVerificationApi(unverifiedEmail);
      setResendFeedback({
        type: 'success',
        text: res.message || 'Un nouvel email de confirmation a été envoyé.',
        previewUrl: res.previewUrl || null,
        verificationUrl: res.verificationUrl || null,
        fallbackCode: res.verificationCode || null
      });
    } catch (err) {
      setResendFeedback({
        type: 'error',
        text: err.message || 'Impossible de renvoyer l’email.'
      });
    } finally {
      setResendLoading(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    try {
      setResetLoading(true);
      setResetFeedback(null);
      const res = await resetPasswordApi(resetEmail);
      setResetFeedback({
        type: 'success',
        text: res.message || 'Lien de réinitialisation envoyé.',
        previewUrl: res.previewUrl || null,
        resetUrl: res.resetUrl || null
      });
    } catch (err) {
      setResetFeedback({
        type: 'error',
        text: err.message || 'Erreur lors de la demande.'
      });
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="bg-white rounded-3xl p-8 border border-slate-200/90 shadow-xl space-y-6">

        {/* Header */}
        <div className="text-center space-y-2">
          <DeltaLogoMark className="w-14 h-14 mx-auto" />
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Connexion</h1>
          <p className="text-xs text-slate-500">Accédez à votre espace Client ou Organisateur</p>
        </div>

        {verifySuccessMsg && (
          <div className="p-3 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{verifySuccessMsg}</span>
          </div>
        )}

        {/* Alerte Email non confirmé */}
        {unverifiedEmail ? (
          <div className="p-4 bg-amber-50 border border-amber-300 rounded-2xl text-xs space-y-3">
            <div className="flex items-start gap-2 text-amber-900 font-semibold">
              <MailWarning className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>

            {/* Saisie du code à 6 chiffres */}
            <div className="flex gap-2">
              <div className="relative flex-1">
                <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={8}
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleVerifyCode();
                    }
                  }}
                  placeholder="Code à 6 chiffres"
                  className="w-full pl-8 pr-2 py-2 text-xs font-mono font-bold tracking-widest rounded-xl border border-amber-300 bg-white focus:ring-2 focus:ring-brand-500"
                />
              </div>
              <button
                type="button"
                onClick={handleVerifyCode}
                disabled={verifyCodeLoading || !verifyCode.trim()}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3.5 py-2 rounded-xl transition disabled:opacity-50"
              >
                {verifyCodeLoading ? '...' : 'Valider'}
              </button>
            </div>

            <button
              type="button"
              onClick={handleResendVerification}
              disabled={resendLoading}
              className="w-full inline-flex items-center justify-center gap-2 bg-amber-600 hover:bg-amber-700 text-white font-bold py-2 px-3 rounded-xl transition disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${resendLoading ? 'animate-spin' : ''}`} />
              {resendLoading ? 'Envoi en cours...' : 'Renvoyer un nouveau code / email'}
            </button>

            {resendFeedback && (
              <div
                className={`p-2.5 rounded-xl space-y-1.5 ${
                  resendFeedback.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-red-50 text-red-700 border border-red-200'
                }`}
              >
                <p className="font-semibold">{resendFeedback.text}</p>
                {resendFeedback.previewUrl && (
                  <a
                    href={resendFeedback.previewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 underline font-bold text-emerald-700"
                  >
                    Ouvrir l’aperçu de l’email <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {resendFeedback.fallbackCode && (
                  <p className="text-xs text-emerald-900">
                    Code : <strong className="font-mono tracking-widest">{resendFeedback.fallbackCode}</strong>
                  </p>
                )}
                {!resendFeedback.previewUrl && resendFeedback.verificationUrl && (
                  <a
                    href={resendFeedback.verificationUrl}
                    className="inline-flex items-center gap-1 underline font-bold text-emerald-700"
                  >
                    Confirmer mon compte maintenant <ArrowRight className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}
          </div>
        ) : error ? (
          <div className="p-3 bg-red-50 text-red-700 rounded-xl text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Adresse Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nom@exemple.com"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="font-bold text-slate-700 uppercase tracking-wider">
                Mot de passe
              </label>
              <button
                type="button"
                onClick={() => setResetOpen(!resetOpen)}
                className="text-[11px] text-brand-600 hover:underline font-semibold"
              >
                Mot de passe oublié ?
              </button>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 transition"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-brand-600 hover:bg-brand-500 text-white font-bold py-3 rounded-xl shadow-md transition text-xs sm:text-sm flex items-center justify-center gap-2"
          >
            <span>{loading ? 'Connexion en cours...' : 'Se connecter'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* SF-04 Modal / Drawer */}
        {resetOpen && (
          <form onSubmit={handleResetSubmit} className="pt-4 border-t border-slate-100 space-y-3 bg-slate-50 p-4 rounded-2xl">
            <span className="text-xs font-bold text-slate-800 block">Réinitialisation du mot de passe</span>
            <input
              type="email"
              required
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              placeholder="Votre email"
              className="w-full p-2 text-xs rounded-lg border border-slate-200 bg-white"
            />
            {resetFeedback && (
              <div
                className={`p-2.5 rounded-xl text-[11px] space-y-1.5 ${
                  resetFeedback.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-red-50 text-red-700 border border-red-200'
                }`}
              >
                <p className="font-semibold">{resetFeedback.text}</p>
                {resetFeedback.previewUrl && (
                  <a
                    href={resetFeedback.previewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 underline font-bold text-emerald-700 mr-3"
                  >
                    Voir l’email (Ethereal) <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {resetFeedback.resetUrl && (
                  <a
                    href={resetFeedback.resetUrl}
                    className="inline-flex items-center gap-1 underline font-bold text-slate-900"
                  >
                    Réinitialiser maintenant <ArrowRight className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}
            <button
              type="submit"
              disabled={resetLoading}
              className="w-full bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold py-2 rounded-lg"
            >
              {resetLoading ? 'Envoi...' : 'Envoyer le lien de reset'}
            </button>
          </form>
        )}

        <div className="pt-4 border-t border-slate-100 text-center text-xs text-slate-500">
          Pas encore de compte ?{' '}
          <Link to="/inscription" className="font-bold text-brand-600 hover:underline">
            Créer un compte
          </Link>
        </div>

      </div>
    </div>
  );
}
