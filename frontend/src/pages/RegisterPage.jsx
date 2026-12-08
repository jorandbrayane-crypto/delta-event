import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  User, Building, Mail, Lock, Phone,
  CheckCircle2, AlertCircle, MailCheck, RefreshCw, ExternalLink, ArrowRight, KeyRound, Eye, EyeOff
} from 'lucide-react';
import { registerUserApi, registerOrganizerApi, resendVerificationApi, verifyEmailCodeApi } from '../services/api';
import { DeltaLogoMark } from '../components/DeltaLogo';

export default function RegisterPage() {
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'organisateur' ? 'organisateur' : 'utilisateur';

  const [role, setRole] = useState(initialRole);
  const [formData, setFormData] = useState({
    nom: '',
    prenom: '',
    email: '',
    mot_de_passe: '',
    telephone: '',
    nom_structure: '',
    description: ''
  });

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // État après inscription réussie : attente de confirmation par email
  const [registrationDone, setRegistrationDone] = useState(null);
  const [verificationCode, setVerificationCode] = useState('');
  const [codeLoading, setCodeLoading] = useState(false);
  const [codeError, setCodeError] = useState('');
  const [accountVerified, setAccountVerified] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendMessage, setResendMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError('');

      let res;
      if (role === 'utilisateur') {
        // SF-01
        res = await registerUserApi({
          nom: formData.nom,
          prenom: formData.prenom,
          email: formData.email,
          mot_de_passe: formData.mot_de_passe,
          telephone: formData.telephone
        });
      } else {
        // SF-02
        res = await registerOrganizerApi({
          nom: formData.nom,
          prenom: formData.prenom,
          email: formData.email,
          mot_de_passe: formData.mot_de_passe,
          telephone: formData.telephone,
          nom_structure: formData.nom_structure,
          description: formData.description
        });
      }

      setRegistrationDone({
        email: formData.email.trim().toLowerCase(),
        message: res.message || 'Compte créé avec succès. Vérifiez votre email.',
        emailMode: res.emailMode,
        previewUrl: res.previewUrl || null,
        verificationUrl: res.verificationUrl || null,
        fallbackCode: res.verificationCode || null
      });
    } catch (err) {
      setError(err.message || 'Erreur lors de l’inscription');
    } finally {
      setLoading(false);
    }
  };

  const handleResendEmail = async () => {
    if (!registrationDone?.email) return;
    try {
      setResendLoading(true);
      setResendMessage('');
      const res = await resendVerificationApi(registrationDone.email);
      setResendMessage(res.message || 'Email de confirmation renvoyé !');
      setRegistrationDone((prev) => ({
        ...prev,
        emailMode: res.emailMode || prev.emailMode,
        previewUrl: res.previewUrl || prev.previewUrl,
        verificationUrl: res.verificationUrl || prev.verificationUrl,
        fallbackCode: res.verificationCode || prev.fallbackCode
      }));
    } catch (err) {
      setResendMessage(err.message || 'Impossible de renvoyer l’email.');
    } finally {
      setResendLoading(false);
    }
  };

  const handleVerifyCode = async (e) => {
    e.preventDefault();
    if (!registrationDone?.email || !verificationCode.trim()) return;
    try {
      setCodeLoading(true);
      setCodeError('');
      await verifyEmailCodeApi({
        email: registrationDone.email,
        code: verificationCode.trim()
      });
      setAccountVerified(true);
    } catch (err) {
      setCodeError(err.message || 'Code de confirmation invalide.');
    } finally {
      setCodeLoading(false);
    }
  };

  // Écran de confirmation post-inscription
  if (registrationDone) {
    if (accountVerified) {
      return (
        <div className="max-w-lg mx-auto px-4 py-12">
          <div className="bg-white rounded-3xl p-8 sm:p-10 border border-slate-200/90 shadow-xl text-center space-y-6">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-black text-slate-900">Compte confirmé !</h1>
              <p className="text-xs sm:text-sm text-slate-600">
                Votre adresse <strong>{registrationDone.email}</strong> a bien été vérifiée. Vous pouvez maintenant vous connecter sur Delta-Events.
              </p>
            </div>
            <Link
              to="/connexion"
              className="w-full inline-flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-500 text-white font-bold py-3 px-6 rounded-xl shadow-md transition text-sm"
            >
              <span>Se connecter maintenant</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      );
    }

    return (
      <div className="max-w-lg mx-auto px-4 py-12">
        <div className="bg-white rounded-3xl p-8 sm:p-10 border border-slate-200/90 shadow-xl text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-xs">
            <MailCheck className="w-9 h-9" />
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Confirmez votre adresse email
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Un email contenant un <strong>code à 6 chiffres</strong> et un lien de validation vient d’être envoyé à :
            </p>
            <p className="text-xs font-bold text-brand-700 bg-brand-50 inline-block px-3 py-1 rounded-full">
              {registrationDone.email}
            </p>
          </div>

          {/* Saisie directe du code à 6 chiffres (fonctionne même si l'email est lu sur téléphone) */}
          <form onSubmit={handleVerifyCode} className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-3 text-left">
            <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider">
              Entrez le code à 6 chiffres reçu par mail
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
              <input
                type="text"
                inputMode="numeric"
                maxLength={8}
                required
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value)}
                placeholder="Ex : 482915"
                className="w-full pl-9 pr-3 py-2.5 text-center text-lg font-mono font-extrabold tracking-[0.35em] rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-brand-500"
              />
            </div>

            {codeError && (
              <p className="text-xs text-red-600 font-semibold flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{codeError}</span>
              </p>
            )}

            <button
              type="submit"
              disabled={codeLoading}
              className="w-full bg-brand-600 hover:bg-brand-500 text-white font-bold text-xs sm:text-sm py-3 rounded-xl shadow-md transition disabled:opacity-60"
            >
              {codeLoading ? 'Vérification...' : 'Confirmer mon compte'}
            </button>
          </form>

          {/* Validation directe si l'envoi SMTP est restreint par l'hébergeur */}
          {(registrationDone.previewUrl || registrationDone.verificationUrl || registrationDone.fallbackCode) && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-left space-y-2.5 text-xs">
              <p className="font-bold text-emerald-900">
                Validation directe disponible
              </p>
              <p className="text-emerald-800">
                {registrationDone.fallbackCode
                  ? <>Votre code de confirmation est <strong className="font-mono text-sm tracking-widest px-1.5 py-0.5 bg-white rounded border border-emerald-200">{registrationDone.fallbackCode}</strong>. Vous pouvez le saisir ci-dessus ou activer votre compte en un clic :</>
                  : 'Vous pouvez consulter l’email généré ou confirmer votre compte directement :'}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {registrationDone.previewUrl && (
                  <a
                    href={registrationDone.previewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold px-3 py-2 rounded-xl transition"
                  >
                    Voir l’email <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                {registrationDone.verificationUrl && (
                  <a
                    href={registrationDone.verificationUrl}
                    className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3.5 py-2 rounded-xl transition"
                  >
                    Confirmer mon compte <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          )}

          {resendMessage && (
            <div className="p-3 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-semibold flex items-center justify-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{resendMessage}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleResendEmail}
              disabled={resendLoading}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs px-4 py-2.5 rounded-xl transition disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${resendLoading ? 'animate-spin' : ''}`} />
              {resendLoading ? 'Renvoi...' : 'Renvoyer l’email'}
            </button>

            <Link
              to="/connexion"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-500 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-md transition"
            >
              Aller à la connexion <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-12">
      <div className="bg-white rounded-3xl p-8 sm:p-10 border border-slate-200/90 shadow-xl space-y-6">

        {/* Header */}
        <div className="text-center space-y-2">
          <DeltaLogoMark className="w-14 h-14 mx-auto" />
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Inscription Plateforme</h1>
          <p className="text-xs text-slate-500">Choisissez votre profil pour continuer — confirmation par email incluse</p>
        </div>

        {/* Role Switcher Pill */}
        <div className="grid grid-cols-2 p-1.5 bg-slate-100 rounded-2xl gap-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setRole('utilisateur')}
            className={`py-2.5 rounded-xl transition flex items-center justify-center gap-1.5 ${
              role === 'utilisateur' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <User className="w-4 h-4 text-brand-600" />
            Client
          </button>

          <button
            type="button"
            onClick={() => setRole('organisateur')}
            className={`py-2.5 rounded-xl transition flex items-center justify-center gap-1.5 ${
              role === 'organisateur' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Building className="w-4 h-4 text-brand-600" />
            Organisateur Pro
          </button>
        </div>

        {error && (
          <div className="p-3 bg-red-50 text-red-700 rounded-xl text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1.5">Nom *</label>
              <input
                type="text"
                required
                value={formData.nom}
                onChange={(e) => setFormData({ ...formData, nom: e.target.value })}
                placeholder="Ex: Ondo"
                className="w-full p-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1.5">Prénom *</label>
              <input
                type="text"
                required
                value={formData.prenom}
                onChange={(e) => setFormData({ ...formData, prenom: e.target.value })}
                placeholder="Ex: Marc"
                className="w-full p-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1.5">Email *</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="marc.ondo@exemple.ga"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1.5">Mot de passe *</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={formData.mot_de_passe}
                  onChange={(e) => setFormData({ ...formData, mot_de_passe: e.target.value })}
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

            <div>
              <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1.5">Téléphone</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="tel"
                  value={formData.telephone}
                  onChange={(e) => setFormData({ ...formData, telephone: e.target.value })}
                  placeholder="+241 077 12 34 56"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>
          </div>

          {/* Organisateur specific fields (SF-02) */}
          {role === 'organisateur' && (
            <div className="pt-3 border-t border-slate-100 space-y-4">
              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Nom de la structure / Agence *
                </label>
                <div className="relative">
                  <Building className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    value={formData.nom_structure}
                    onChange={(e) => setFormData({ ...formData, nom_structure: e.target.value })}
                    placeholder="Ex: Gabon Évasion & Treks"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Description / Présentation de vos activités
                </label>
                <textarea
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Présentez votre expérience, spécialités (randonnées, visites guidées), agréments..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-brand-600 hover:bg-brand-500 text-white font-bold py-3 rounded-xl shadow-md transition text-xs sm:text-sm mt-4 disabled:opacity-60"
          >
            {loading ? 'Création du compte et envoi de l’email...' : `Créer mon compte ${role === 'organisateur' ? 'Organisateur' : 'Client'}`}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-100 text-center text-xs text-slate-500">
          Vous avez déjà un compte ?{' '}
          <Link to="/connexion" className="font-bold text-brand-600 hover:underline">
            Se connecter
          </Link>
        </div>

      </div>
    </div>
  );
}
