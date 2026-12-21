import React from 'react';
import { Link } from 'react-router-dom';
import {
  FileText, CheckCircle2, ShieldCheck, Smartphone, CalendarClock,
  Star, ArrowRight, Lock, Mail
} from 'lucide-react';
import { DeltaLogoMark } from '../components/DeltaLogo';

export default function TermsPage() {
  const sections = [
    {
      icon: FileText,
      title: '1. Objet et accès à la plateforme',
      paragraphs: [
        'Delta-Events est une plateforme de mise en relation entre des participants (Clients) et des organisateurs ou guides d’excursions de plein air au Gabon (randonnées, visites culturelles et pique-niques autour de Libreville, Pointe-Denis, Akanda et des Monts de Cristal).',
        'La création d’un compte implique la fourniture d’informations exactes et la confirmation de l’adresse courriel. Chaque utilisateur est responsable de la confidentialité de ses identifiants de connexion.'
      ]
    },
    {
      icon: CheckCircle2,
      title: '2. Disponibilité vérifiée en temps réel et réservation',
      paragraphs: [
        'Le nombre de places restantes affiché sur chaque excursion est vérifié de manière atomique et synchronisé en temps réel lors de chaque réservation afin d’éviter toute surréservation.',
        'Afin de garantir un suivi fiable des participants, un même compte utilisateur ne peut détenir qu’une seule réservation active par excursion. Une nouvelle réservation reste possible uniquement si la précédente a été annulée.'
      ]
    },
    {
      icon: ShieldCheck,
      title: '3. Organisateurs et guides certifiés',
      paragraphs: [
        'Les organisateurs partenaires s’engagent à fournir des informations exactes et transparentes avant toute réservation : prestations incluses dans le tarif (transport, repas, équipement ou autres options), niveau de difficulté, durée et point de rendez-vous exact.',
        'En cas de modification majeure ou de force majeure rendant une sortie impossible, l’organisateur peut annuler l’excursion ; toutes les réservations liées sont alors automatiquement annulées et chaque participant est prévenu sans délai.'
      ]
    },
    {
      icon: Smartphone,
      title: '4. Paiement Mobile Money, facture PDF et billets QR',
      paragraphs: [
        'Le règlement des réservations s’effectue par Mobile Money (Airtel Money ou Moov Money). Dès validation du paiement, une facture officielle PDF est générée et chaque participant reçoit un billet individuel doté d’un code unique et d’un QR code vérifiable.',
        'Chaque billet QR est strictement personnel et à usage unique : il est contrôlé par l’organisateur au point de rendez-vous lors de l’embarquement. Toute tentative de réutilisation d’un billet déjà scanné est automatiquement rejetée.'
      ]
    },
    {
      icon: CalendarClock,
      title: '5. Annulation flexible avant la date limite',
      paragraphs: [
        'Chaque fiche d’excursion précise les conditions et la date limite d’annulation (par défaut 24 heures avant le départ). Avant cette échéance, le client peut annuler sa réservation depuis son espace « Mes réservations ».',
        'L’annulation avant la date limite libère immédiatement les places dans le catalogue et bascule le statut financier de la réservation en « remboursé ». Passé ce délai, l’annulation en ligne n’est plus autorisée.'
      ]
    },
    {
      icon: Star,
      title: '6. Avis authentiques après participation et modération',
      paragraphs: [
        'Seuls les clients disposant d’une participation effective à une excursion peuvent publier une note de 1 à 5 étoiles et un commentaire sur l’organisateur, à raison d’un seul avis par sortie.',
        'Delta-Events se réserve le droit de modérer ou de supprimer tout commentaire injurieux, diffamatoire ou contraire aux présentes conditions, ainsi que de suspendre tout compte en cas d’abus manifeste.'
      ]
    }
  ];

  return (
    <div className="pb-16 space-y-10">
      {/* EN-TÊTE */}
      <section className="relative overflow-hidden bg-slate-950 text-white">
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(135deg, rgba(6,78,59,0.94) 0%, rgba(15,23,42,0.92) 60%, rgba(2,6,23,0.96) 100%)'
          }}
        />
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 text-center space-y-4">
          <div className="flex justify-center">
            <DeltaLogoMark className="w-12 h-12" />
          </div>
          <span className="inline-flex items-center gap-2 bg-white/10 border border-white/15 px-3.5 py-1 rounded-full text-xs font-bold text-emerald-200">
            <FileText className="w-3.5 h-3.5 text-emerald-300" />
            Informations légales • Delta-Events
          </span>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
            Conditions d&apos;utilisation
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Règles d&apos;utilisation de la plateforme Delta-Events, engagements de service pour les réservations, paiements Mobile Money, billets QR, annulations et avis clients.
          </p>
          <p className="text-[11px] text-slate-400">
            Dernière mise à jour : décembre 2026 — Libreville, GABON
          </p>
        </div>
      </section>

      {/* CONTENU */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
        {sections.map((section) => {
          const Icon = section.icon;
          return (
            <article
              key={section.title}
              className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/90 shadow-xs space-y-3"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                  {section.title}
                </h2>
              </div>
              <div className="space-y-2.5 text-xs sm:text-sm text-slate-600 leading-relaxed pl-0 sm:pl-14">
                {section.paragraphs.map((text, idx) => (
                  <p key={idx}>{text}</p>
                ))}
              </div>
            </article>
          );
        })}

        {/* LIENS COMPLEMENTAIRES */}
        <div className="bg-slate-900 text-white rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="space-y-1 text-center sm:text-left">
            <h3 className="text-base font-extrabold">Une question sur nos conditions ?</h3>
            <p className="text-xs text-slate-300">
              Consultez également notre politique de confidentialité ou contactez l&apos;équipe Delta-Events.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 shrink-0">
            <Link
              to="/politique-confidentialite"
              className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Politique de confidentialité</span>
            </Link>
            <Link
              to="/contact"
              className="inline-flex items-center gap-1.5 bg-brand-500 hover:bg-brand-400 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Contactez-nous</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
