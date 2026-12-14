import React, { useState, useEffect } from 'react';
import {
  Mail, MapPin, Phone, Clock, Send, CheckCircle2, AlertCircle,
  Copy, Check, MessageSquare, HelpCircle, Navigation, ShieldCheck
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { sendContactMessageApi } from '../services/api';
import { DeltaLogoMark } from '../components/DeltaLogo';

const SUBJECT_OPTIONS = [
  'Question sur une excursion ou une réservation',
  'Devenir Organisateur Partenaire',
  'Paiement Mobile Money / Billet QR',
  'Sortie privée / Partenariat entreprise',
  'Assistance technique / Autre demande'
];

export default function ContactPage() {
  const { user } = useAuth();
  const [form, setForm] = useState({
    nom: '',
    email: '',
    telephone: '',
    sujet: SUBJECT_OPTIONS[0],
    message: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sentInfo, setSentInfo] = useState(null);
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        nom: prev.nom || `${user.prenom || ''} ${user.nom || ''}`.trim(),
        email: prev.email || user.email || '',
        telephone: prev.telephone || user.telephone || ''
      }));
    }
  }, [user]);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText('delta0events@gmail.com');
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError('');
      const res = await sendContactMessageApi(form);
      setSentInfo({
        message: res.message || 'Votre message a bien été transmis à notre équipe !',
        emailSent: res.emailSent
      });
      setForm((prev) => ({ ...prev, message: '' }));
    } catch (err) {
      setError(err.message || 'Impossible d’envoyer votre message pour le moment.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pb-16 space-y-12">
      {/* EN-TÊTE CONTACT */}
      <section className="bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-900 text-white py-14 sm:py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-4">
          <div className="flex justify-center">
            <DeltaLogoMark className="w-14 h-14" />
          </div>
          <span className="inline-flex items-center gap-1.5 bg-white/10 border border-white/15 px-3.5 py-1 rounded-full text-xs font-bold text-emerald-200">
            <MessageSquare className="w-3.5 h-3.5" />
            Support Client & Partenariats • Libreville, GABON
          </span>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight">Contactez-nous</h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-xl mx-auto leading-relaxed">
            Une question sur une sortie, un paiement Mobile Money, un billet QR ou un partenariat organisateur au Gabon ? Notre équipe basée à Libreville vous répond rapidement.
          </p>
        </div>
      </section>

      {/* CONTENU PRINCIPAL 2 COLONNES */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Colonne gauche : Coordonnées & Infos */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-md space-y-5">
              <h2 className="text-base font-extrabold text-slate-900">Nos coordonnées officielles</h2>

              <div className="space-y-4 text-xs">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="font-bold text-slate-400 uppercase tracking-wider text-[10px] block">
                      E-mail officiel
                    </span>
                    <div className="flex flex-wrap items-center gap-2 mt-0.5">
                      <a
                        href="mailto:delta0events@gmail.com"
                        className="text-sm font-extrabold text-slate-900 hover:text-brand-600 transition break-all"
                      >
                        delta0events@gmail.com
                      </a>
                      <button
                        type="button"
                        onClick={handleCopyEmail}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-brand-700 bg-slate-100 hover:bg-brand-50 px-2 py-1 rounded-lg transition"
                      >
                        {copiedEmail ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" /> Copié
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" /> Copier
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                    <Phone className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-slate-400 uppercase tracking-wider text-[10px] block">
                      Téléphone / Support Gabon
                    </span>
                    <p className="text-sm font-extrabold text-slate-900 mt-0.5">+241 077 00 00 00</p>
                    <p className="text-[11px] text-slate-500">Assistance réservations & urgences terrain</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-slate-400 uppercase tracking-wider text-[10px] block">
                      Localisation
                    </span>
                    <p className="text-sm font-extrabold text-slate-900 mt-0.5">Libreville, Estuaire — GABON</p>
                    <p className="text-[11px] text-slate-500">Bord de Mer · Centre-ville de Libreville</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-slate-400 uppercase tracking-wider text-[10px] block">
                      Horaires d’assistance
                    </span>
                    <p className="text-sm font-bold text-slate-900 mt-0.5">Lundi – Samedi · 08h00 – 19h00</p>
                    <p className="text-[11px] text-slate-500">Heure locale de Libreville (WAT / UTC+1)</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Points de rendez-vous habituels */}
            <div className="bg-emerald-50/80 border border-emerald-200/80 rounded-3xl p-5 space-y-3 text-xs">
              <div className="flex items-center gap-2 font-extrabold text-emerald-900">
                <Navigation className="w-4 h-4 text-emerald-600" />
                <span>Points d’embarquement principaux à Libreville</span>
              </div>
              <ul className="space-y-1.5 text-emerald-900/90">
                <li>• <strong>Embarcadère de Port-Môle</strong> — Départs Pointe-Denis</li>
                <li>• <strong>Entrée Arboretum Raponda Walker</strong> — Cap Estérias</li>
                <li>• <strong>Carrefour de la Sablière</strong> — Parc National d’Akanda</li>
                <li>• <strong>Rond-Point de Nzeng-Ayong</strong> — Monts de Cristal</li>
              </ul>
            </div>

            {/* Mini FAQ */}
            <div className="bg-white rounded-3xl border border-slate-200/90 p-5 shadow-xs space-y-3 text-xs">
              <div className="flex items-center gap-2 font-extrabold text-slate-900">
                <HelpCircle className="w-4 h-4 text-brand-600" />
                <span>Questions fréquentes</span>
              </div>
              <div className="space-y-2.5 text-slate-600">
                <div>
                  <p className="font-bold text-slate-800">Comment recevoir mes billets QR ?</p>
                  <p className="text-[11px]">Ils s’affichent immédiatement après le paiement, sont téléchargeables en PDF et envoyés automatiquement par e-mail (avec bouton « Renvoyer »).</p>
                </div>
                <div>
                  <p className="font-bold text-slate-800">Comment devenir organisateur partenaire ?</p>
                  <p className="text-[11px]">Créez un compte <em>Organisateur Pro</em> depuis l’inscription ou écrivez-nous via ce formulaire.</p>
                </div>
              </div>
            </div>
          </div>

          {/* Colonne droite : Formulaire de contact */}
          <div className="lg:col-span-7">
            <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-xl">
              {sentInfo ? (
                <div className="py-10 text-center space-y-5">
                  <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-9 h-9" />
                  </div>
                  <div className="space-y-2">
                    <h2 className="text-2xl font-black text-slate-900">Message envoyé !</h2>
                    <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                      {sentInfo.message}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSentInfo(null)}
                    className="inline-flex items-center gap-2 bg-brand-600 hover:bg-brand-500 text-white font-bold text-xs sm:text-sm px-6 py-3 rounded-xl shadow-md transition"
                  >
                    <Send className="w-4 h-4" />
                    Envoyer un autre message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="space-y-1">
                    <h2 className="text-xl font-black text-slate-900">Envoyez-nous un message</h2>
                    <p className="text-xs text-slate-500">
                      Remplissez le formulaire ci-dessous, votre demande est transmise directement à notre équipe.
                    </p>
                  </div>

                  {error && (
                    <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-semibold flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div>
                      <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                        Nom complet *
                      </label>
                      <input
                        type="text"
                        required
                        value={form.nom}
                        onChange={(e) => setForm({ ...form, nom: e.target.value })}
                        placeholder="Ex : Marc Ondo"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                        Adresse e-mail *
                      </label>
                      <input
                        type="email"
                        required
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        placeholder="nom@exemple.com"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div>
                      <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                        Téléphone (optionnel)
                      </label>
                      <input
                        type="tel"
                        value={form.telephone}
                        onChange={(e) => setForm({ ...form, telephone: e.target.value })}
                        placeholder="+241 077 12 34 56"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                        Sujet *
                      </label>
                      <select
                        required
                        value={form.sujet}
                        onChange={(e) => setForm({ ...form, sujet: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                      >
                        {SUBJECT_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="text-xs">
                    <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Votre message *
                    </label>
                    <textarea
                      required
                      minLength={10}
                      rows={5}
                      value={form.message}
                      onChange={(e) => setForm({ ...form, message: e.target.value })}
                      placeholder="Décrivez votre besoin (nom de l’excursion, numéro de réservation, nombre de participants, date souhaitée...)"
                      className="w-full px-3.5 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500 focus:border-brand-500 resize-y"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      Vos données restent strictement confidentielles.
                    </span>
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-500 text-white font-extrabold text-xs sm:text-sm px-6 py-3 rounded-xl shadow-md transition disabled:opacity-60"
                    >
                      {loading ? (
                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                      <span>{loading ? 'Envoi en cours...' : 'Envoyer le message'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
