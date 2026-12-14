import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, XCircle, Mail, RefreshCw, ArrowRight, ExternalLink } from 'lucide-react';
import { verifyEmailApi, resendVerificationApi } from '../services/api';
import { DeltaLogoMark } from '../components/DeltaLogo';

// Partage la même requête entre les doubles montages de React StrictMode
const verificationPromises = new Map();

export default function VerifyEmailPage() {
  const { token: paramToken } = useParams();
  const [searchParams] = useSearchParams();
  const token = paramToken || searchParams.get('token');

  const [status, setStatus] = useState('loading'); // 'loading' | 'success' | 'error'
  const [message, setMessage] = useState('');
  const [expiredEmail, setExpiredEmail] = useState('');

  // Formulaire de renvoi si lien invalide/expiré
  const [resendEmail, setResendEmail] = useState('');
  const [resendLoading, setResendLoading] = useState(false);
  const [resendFeedback, setResendFeedback] = useState(null);

  useEffect(() => {
    let active = true;

    if (!token) {
      setStatus('error');
      setMessage('Lien de confirmation incomplet ou manquant.');
      return;
    }

    if (!verificationPromises.has(token)) {
      verificationPromises.set(token, verifyEmailApi(token));
    }

    verificationPromises
      .get(token)
      .then((res) => {
        if (!active) return;
        setStatus('success');
        setMessage(res.message || 'Votre adresse email a été confirmée avec succès !');
      })
      .catch((err) => {
        if (!active) return;
        setStatus('error');
        setMessage(err.message || 'Lien de confirmation invalide ou expiré.');
        if (err.data?.email) {
          setExpiredEmail(err.data.email);
          setResendEmail(err.data.email);
        }
      });

    return () => {
      active = false;
    };
  }, [token]);

  const handleResend = async (e) => {
    e.preventDefault();
    if (!resendEmail) return;

    try {
      setResendLoading(true);
      setResendFeedback(null);
      const res = await resendVerificationApi(resendEmail);
      setResendFeedback({
        type: 'success',
        text: res.message,
        previewUrl: res.previewUrl,
        verificationUrl: res.verificationUrl,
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

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="bg-white rounded-3xl p-8 border border-slate-200/90 shadow-xl text-center space-y-6">
        <DeltaLogoMark className="w-14 h-14 mx-auto" />

        {status === 'loading' && (
          <div className="py-6 space-y-4">
            <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto" />
            <h1 className="text-lg font-extrabold text-slate-900">Vérification en cours...</h1>
            <p className="text-xs text-slate-500">
              Nous validons votre lien de confirmation, un instant s’il vous plaît.
            </p>
          </div>
        )}

        {status === 'success' && (
          <div className="space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <h1 className="text-2xl font-black text-slate-900">Email confirmé !</h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{message}</p>

            <div className="pt-2">
              <Link
                to="/connexion"
                className="w-full inline-flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-500 text-white font-bold py-3 px-6 rounded-xl shadow-md transition text-sm"
              >
                <span>Se connecter maintenant</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        )}

        {status === 'error' && (
          <div className="space-y-5">
            <div className="w-16 h-16 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
              <XCircle className="w-9 h-9" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-xl font-black text-slate-900">Confirmation impossible</h1>
              <p className="text-xs sm:text-sm text-red-600 font-medium">{message}</p>
            </div>

            {/* Formulaire pour renvoyer un nouveau lien */}
            <form
              onSubmit={handleResend}
              className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3 text-left"
            >
              <p className="text-xs font-bold text-slate-700">Recevoir un nouveau lien de confirmation :</p>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="email"
                  required
                  value={resendEmail}
                  onChange={(e) => setResendEmail(e.target.value)}
                  placeholder={expiredEmail || 'votre.email@exemple.com'}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <button
                type="submit"
                disabled={resendLoading}
                className="w-full inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold py-2.5 rounded-xl transition disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${resendLoading ? 'animate-spin' : ''}`} />
                {resendLoading ? 'Envoi en cours...' : 'Renvoyer l’email de confirmation'}
              </button>

              {resendFeedback && (
                <div
                  className={`p-3 rounded-xl text-xs font-medium space-y-2 ${
                    resendFeedback.type === 'success'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-red-50 text-red-700 border border-red-200'
                  }`}
                >
                  <p>{resendFeedback.text}</p>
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
            </form>

            <div className="pt-2">
              <Link to="/connexion" className="text-xs font-bold text-brand-600 hover:underline">
                ← Retour à la connexion
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
