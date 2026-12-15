import React from 'react';
import { Link } from 'react-router-dom';
import {
  Compass, ShieldCheck, Smartphone, QrCode, Leaf, Users,
  MapPin, ArrowRight, HeartHandshake, Sparkles, CheckCircle2, Clock
} from 'lucide-react';
import { DeltaLogoMark } from '../components/DeltaLogo';

export default function AboutPage() {
  const highlights = [
    {
      icon: MapPin,
      title: '100 % Ancré au Gabon',
      desc: 'Basée à Libreville, notre plateforme met en lumière les merveilles naturelles et culturelles de l’Estuaire et du Gabon.'
    },
    {
      icon: ShieldCheck,
      title: 'Organisateurs vérifiés',
      desc: 'Chaque agence et guide partenaire est contrôlé, noté par de vrais participants et engagé pour votre sécurité.'
    },
    {
      icon: Smartphone,
      title: 'Mobile Money intégré',
      desc: 'Règlement rapide et sécurisé par Airtel Money et Moov Money avec reçu électronique et facture PDF instantanée.'
    },
    {
      icon: QrCode,
      title: 'Billets QR individuels',
      desc: 'Chaque participant reçoit son billet unique avec QR code vérifiable au point de rendez-vous (Port-Môle, Akanda, Nzeng-Ayong...).'
    }
  ];

  const pillars = [
    {
      icon: Leaf,
      color: 'bg-emerald-100 text-emerald-700',
      title: 'Écotourisme responsable',
      text: 'Nous encourageons les sorties en petits groupes respectueuses de la biodiversité gabonaise : forêts des Monts de Cristal, mangroves d’Akanda, Arboretum Raponda Walker et plages de Pointe-Denis.'
    },
    {
      icon: HeartHandshake,
      color: 'bg-amber-100 text-amber-700',
      title: 'Transparence avant réservation',
      text: 'Dès la vue d’ensemble, vous savez exactement ce qui est inclus dans le tarif (transport, repas, équipement), le point de rendez-vous précis et les conditions d’annulation.'
    },
    {
      icon: Users,
      color: 'bg-sky-100 text-sky-700',
      title: 'Communauté & Guides locaux',
      text: 'Delta-Events offre aux organisateurs locaux un espace professionnel complet pour gérer leurs sorties, suivre leurs inscrits en temps réel et contrôler les embarquements par scan QR.'
    }
  ];

  const steps = [
    {
      num: '01',
      title: 'Choisissez votre escapade',
      desc: 'Filtrez par type d’activité (randonnée, visite culturelle, pique-nique), lieu, date ou difficulté.'
    },
    {
      num: '02',
      title: 'Réservez & payez en un clic',
      desc: 'Sélectionnez le nombre de places et réglez simplement par Airtel Money ou Moov Money.'
    },
    {
      num: '03',
      title: 'Recevez facture & QR codes',
      desc: 'Téléchargez votre facture PDF et recevez par e-mail un QR code unique pour chaque participant.'
    },
    {
      num: '04',
      title: 'Embarquez sereinement',
      desc: 'Présentez votre QR code à l’organisateur au point de rendez-vous et profitez pleinement de l’aventure !'
    }
  ];

  return (
    <div className="pb-16 space-y-16">
      {/* HERO À PROPOS */}
      <section className="relative overflow-hidden bg-slate-950 text-white">
        <img
          src="/banner-pointe-hd.jpg"
          alt="Plage de Pointe-Denis face à Libreville au Gabon"
          className="absolute inset-0 w-full h-full object-cover object-[center_50%] opacity-35"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(135deg, rgba(6,78,59,0.92) 0%, rgba(15,23,42,0.88) 55%, rgba(2,6,23,0.92) 100%)'
          }}
        />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 text-center space-y-6">
          <div className="flex justify-center">
            <DeltaLogoMark className="w-16 h-16" />
          </div>
          <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-md border border-white/20 px-4 py-1.5 rounded-full text-xs font-bold text-emerald-200">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>À propos de Delta-Events • Libreville, GABON</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight max-w-3xl mx-auto leading-tight">
            Connecter les passionnés de plein air aux{' '}
            <span className="bg-gradient-to-r from-emerald-300 via-teal-200 to-amber-300 bg-clip-text text-transparent">
              trésors du Gabon
            </span>
          </h1>
          <p className="text-sm sm:text-base text-slate-200 max-w-2xl mx-auto leading-relaxed">
            <strong>Delta-Events</strong> est la plateforme digitale de réservation d’excursions, de randonnées guidées et de visites culturelles conçue à <strong>Libreville</strong> pour simplifier chaque étape de vos sorties nature — de la découverte jusqu’à l’embarquement.
          </p>
        </div>
      </section>

      {/* CHIFFRES & GARANTIES */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8 relative z-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {highlights.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-md space-y-2.5"
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="text-sm font-extrabold text-slate-900">{item.title}</h2>
                <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* NOTRE HISTOIRE & NOTRE MISSION */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center">
          <div className="relative rounded-3xl overflow-hidden shadow-xl border border-slate-200 aspect-[16/10]">
            <img
              src="/banner-pointe-hd.jpg"
              alt="Pointe-Denis et horizon de Libreville"
              className="w-full h-full object-cover"
            />
            <div className="absolute bottom-4 left-4 right-4 bg-slate-950/75 backdrop-blur-md text-white rounded-2xl p-4 border border-white/15 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold text-emerald-300">Libreville • Estuaire • Gabon</p>
                <p className="text-[11px] text-slate-200">
                  Monts de Cristal · Pointe-Denis · Akanda · Raponda Walker
                </p>
              </div>
              <Compass className="w-6 h-6 text-amber-300 shrink-0" />
            </div>
          </div>

          <div className="space-y-5">
            <span className="inline-block text-xs font-extrabold uppercase tracking-wider text-brand-700 bg-brand-50 px-3 py-1 rounded-full">
              Notre mission
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 leading-tight">
              Rendre l’aventure locale accessible, fiable et 100 % digitale
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Le Gabon regorge de sites exceptionnels à quelques kilomètres de Libreville : cascades tropicales des Monts de Cristal, sentiers forestiers de l’Arboretum Raponda Walker, mangroves préservées du Parc National d’Akanda ou traversée en bateau vers Pointe-Denis depuis Port-Môle.
            </p>
            <p className="text-sm text-slate-600 leading-relaxed">
              Pourtant, réserver une sortie de groupe impliquait souvent des échanges dispersés, peu de visibilité sur les places restantes et aucune preuve d’embarquement claire. <strong>Delta-Events</strong> réunit en un seul endroit les meilleurs organisateurs locaux, la disponibilité en temps réel, le paiement Mobile Money et des billets QR vérifiables instantanément sur le terrain.
            </p>
            <ul className="space-y-2 text-xs sm:text-sm font-semibold text-slate-700 pt-1">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                Places actualisées en direct sans risque de surréservation
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                Rappels automatiques J-1 et notifications temps réel
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                Avis authentiques publiés uniquement après participation
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* NOS 3 PILIERS */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900">Nos valeurs & engagements</h2>
          <p className="text-xs sm:text-sm text-slate-500">
            Ce qui guide chaque excursion publiée sur Delta-Events.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {pillars.map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.title}
                className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs space-y-3"
              >
                <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${p.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-extrabold text-slate-900">{p.title}</h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{p.text}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* COMMENT ÇA MARCHE */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-slate-900 text-white rounded-3xl p-7 sm:p-10 space-y-8 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
                Simple & rapide
              </span>
              <h2 className="text-2xl sm:text-3xl font-black">Comment fonctionne Delta-Events ?</h2>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs text-slate-300">
              <Clock className="w-4 h-4 text-amber-400" />
              <span>Réservation confirmée en moins d’1 minute</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {steps.map((s) => (
              <div
                key={s.num}
                className="bg-white/5 border border-white/10 rounded-2xl p-5 space-y-2.5"
              >
                <span className="inline-block font-mono text-xs font-black text-emerald-300 bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-1 rounded-lg">
                  Étape {s.num}
                </span>
                <h3 className="text-sm font-extrabold text-white">{s.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA FINAL */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-gradient-to-br from-emerald-600 to-brand-700 text-white rounded-3xl p-8 sm:p-10 text-center space-y-5 shadow-xl">
          <h2 className="text-2xl sm:text-3xl font-black">Prêt pour votre prochaine aventure au Gabon ?</h2>
          <p className="text-xs sm:text-sm text-emerald-50 max-w-xl mx-auto">
            Parcourez nos prochaines sorties autour de Libreville ou contactez notre équipe pour devenir organisateur partenaire.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
            <Link
              to="/excursions"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-white text-emerald-800 hover:bg-emerald-50 font-extrabold text-xs sm:text-sm px-6 py-3 rounded-xl shadow-md transition"
            >
              <span>Explorer les excursions</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/contact"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-slate-950/30 hover:bg-slate-950/45 border border-white/30 text-white font-bold text-xs sm:text-sm px-6 py-3 rounded-xl transition"
            >
              <span>Contactez-nous</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
