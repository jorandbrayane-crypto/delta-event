import React from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck, Database, Bell, Lock, Users, UserCheck,
  FileText, Mail, ArrowRight
} from 'lucide-react';
import { DeltaLogoMark } from '../components/DeltaLogo';

export default function PrivacyPage() {
  const sections = [
    {
      icon: ShieldCheck,
      title: '1. Responsable du traitement',
      paragraphs: [
        'Les données personnelles collectées sur la plateforme Delta-Events sont traitées par l’équipe Delta-Events, basée à Libreville (GABON) et joignable à l’adresse delta0events@gmail.com.',
        'Nous nous engageons à traiter vos informations personnelles de manière transparente, loyale et strictement limitée aux besoins de fonctionnement du service.'
      ]
    },
    {
      icon: Database,
      title: '2. Données personnelles collectées',
      paragraphs: [
        'Lors de la création et de l’utilisation de votre compte, nous collectons uniquement les informations nécessaires : nom, prénom, adresse courriel, numéro de téléphone (+241), rôle (Client ou Organisateur), photo de profil facultative ainsi que, pour les organisateurs, le nom et la présentation de leur structure.',
        'Dans le cadre de vos réservations, nous conservons l’historique de vos sorties, le nombre de places réservées, les références de transaction Mobile Money, vos billets QR individuels et vos avis publiés.'
      ]
    },
    {
      icon: Bell,
      title: '3. Finalités du traitement, courriels et rappels automatiques avant départ',
      paragraphs: [
        'Vos données sont utilisées exclusivement pour gérer votre compte, confirmer vos réservations, éditer vos factures PDF et billets QR individuels, et assurer le support utilisateur.',
        'Afin de faciliter l’organisation de vos sorties, Delta-Events vous envoie des notifications en temps réel dans l’application ainsi que des courriels transactionnels essentiels : confirmation d’inscription, réception des billets QR, alertes en cas d’annulation d’une sortie et rappels automatiques avant départ (J-1).'
      ]
    },
    {
      icon: Lock,
      title: '4. Sécurité des données et confidentialité des paiements',
      paragraphs: [
        'Les mots de passe sont systématiquement hachés (bcryptjs) avant stockage, les sessions sont protégées par jetons signés (JWT) et les échanges transitent via des connexions chiffrées HTTPS/TLS.',
        'Les photos de profil et d’excursions téléversées sont stockées de manière sécurisée dans notre base de données. Delta-Events ne collecte ni ne stocke jamais votre code PIN Airtel Money ou Moov Money.'
      ]
    },
    {
      icon: Users,
      title: '5. Partage strictement limité des informations',
      paragraphs: [
        'Delta-Events ne vend, ne loue et ne cède jamais vos données personnelles à des tiers à des fins commerciales.',
        'Seules les informations indispensables à votre accueil et au contrôle d’embarquement par QR code (nom, prénom, nombre de places, statut de paiement et téléphone de contact) sont accessibles à l’organisateur de l’excursion que vous avez réservée.'
      ]
    },
    {
      icon: UserCheck,
      title: '6. Conservation et droits des utilisateurs',
      paragraphs: [
        'Vos données sont conservées pendant toute la durée d’activité de votre compte et le temps nécessaire au suivi des réservations et justificatifs de paiement.',
        'Vous pouvez à tout moment consulter et modifier vos informations personnelles ou votre photo de profil depuis la page « Mon Profil », ou demander l’accès, la rectification ou la suppression définitive de votre compte en écrivant à delta0events@gmail.com.'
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
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
            Protection des données • Delta-Events
          </span>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
            Politique de confidentialité
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Comment Delta-Events collecte, protège et utilise vos données personnelles, vos courriels de confirmation et vos rappels automatiques avant départ.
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
            <h3 className="text-base font-extrabold">Exercer vos droits ou poser une question</h3>
            <p className="text-xs text-slate-300">
              Notre équipe répond à toute demande liée à la confidentialité via delta0events@gmail.com.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 shrink-0">
            <Link
              to="/conditions-utilisation"
              className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Conditions d&apos;utilisation</span>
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
