import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search, MapPin, Calendar, Compass, ShieldCheck, RefreshCw, Star, CheckCircle2,
  Mountain, Landmark, Trees, ChevronDown, Check, ArrowRight, Smartphone, QrCode
} from 'lucide-react';

const ACTIVITY_TYPES = [
  { value: 'tous', label: 'Tous les types', icon: Compass },
  { value: 'randonnee', label: 'Randonnée', icon: Mountain },
  { value: 'visite', label: 'Visite touristique', icon: Landmark },
  { value: 'picnic', label: 'Pique-nique', icon: Trees }
];

const ACTIVITY_UNIVERSES = [
  {
    type: 'randonnee',
    title: 'Randonnées & Treks',
    subtitle: 'Monts de Cristal, Arboretum Raponda Walker',
    description:
      'Parcourez la forêt équatoriale, les cascades de Tchimbélé et les sentiers côtiers encadrés par des guides certifiés.',
    icon: Mountain,
    badgeBg: 'bg-emerald-100 text-emerald-700',
    accentHover: 'hover:border-emerald-300',
    ctaColor: 'text-emerald-700'
  },
  {
    type: 'visite',
    title: 'Visites Culturelles',
    subtitle: 'Libreville Historique, Musée National, Bord de Mer',
    description:
      'Découvrez le patrimoine gabonais, l’architecture emblématique de Libreville et les récits vivants de nos guides locaux.',
    icon: Landmark,
    badgeBg: 'bg-indigo-100 text-indigo-700',
    accentHover: 'hover:border-indigo-300',
    ctaColor: 'text-indigo-700'
  },
  {
    type: 'picnic',
    title: 'Pique-niques & Plages',
    subtitle: 'Pointe-Denis, Parc National d’Akanda',
    description:
      'Évadez-vous face à l’océan, profitez du coucher de soleil depuis Port-Môle et partagez des moments conviviaux en plein air.',
    icon: Trees,
    badgeBg: 'bg-amber-100 text-amber-700',
    accentHover: 'hover:border-amber-300',
    ctaColor: 'text-amber-700'
  }
];

export default function HomePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // États du formulaire de recherche (redirige directement vers /excursions)
  const [lieu, setLieu] = useState('');
  const [type, setType] = useState('tous');
  const [date, setDate] = useState('');
  const [typeMenuOpen, setTypeMenuOpen] = useState(false);
  const typeMenuRef = useRef(null);

  const selectedActivity = ACTIVITY_TYPES.find((item) => item.value === type) || ACTIVITY_TYPES[0];
  const SelectedActivityIcon = selectedActivity.icon;

  // Compatibilité avec d'anciens liens /?type=... → redirige vers /excursions?type=...
  useEffect(() => {
    const legacyType = searchParams.get('type');
    if (legacyType && ['randonnee', 'visite', 'picnic'].includes(legacyType)) {
      navigate(`/excursions?type=${encodeURIComponent(legacyType)}`, { replace: true });
    }
  }, [searchParams, navigate]);

  useEffect(() => {
    if (!typeMenuOpen) return undefined;
    const handleClickOutside = (event) => {
      if (typeMenuRef.current && !typeMenuRef.current.contains(event.target)) {
        setTypeMenuOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setTypeMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [typeMenuOpen]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (lieu.trim()) params.set('lieu', lieu.trim());
    if (type && type !== 'tous') params.set('type', type);
    if (date) params.set('date', date);
    const query = params.toString();
    navigate(query ? `/excursions?${query}` : '/excursions');
  };

  const resetFilters = () => {
    setLieu('');
    setType('tous');
    setDate('');
  };

  return (
    <div className="space-y-14 pb-16">
      {/* HERO SECTION — BANNIÈRE CINÉMATIQUE DELTA-EVENTS */}
      <section className="relative bg-slate-950 text-white shadow-2xl">
        {/* Photographie plein cadre 2K haute résolution (Pointe-Denis face à Libreville) */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <img
            src="/banner-pointe-hd.jpg"
            alt="Plage de Pointe-Denis face à Libreville au Gabon — sable blanc, cœur emblématique, ponton et océan azur"
            className="absolute inset-0 w-full h-full object-cover object-[center_55%] scale-[1.01]"
          />

          {/* Voile directionnel doux : protège la lisibilité à gauche tout en laissant Pointe-Denis lumineux à droite */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(95deg, rgba(2,6,23,0.72) 0%, rgba(2,6,23,0.45) 45%, rgba(2,6,23,0.12) 78%, rgba(2,6,23,0.06) 100%)'
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(2,6,23,0.28) 0%, rgba(2,6,23,0.08) 45%, rgba(2,6,23,0.68) 100%)'
            }}
          />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 sm:pt-14 sm:pb-16 space-y-7">
          {/* Carte éditoriale verre fumé — contraste parfait sur le sable blanc tout en dégageant la plage et le ponton à droite */}
          <div className="max-w-2xl bg-slate-950/60 backdrop-blur-md border border-white/15 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5">
            <div className="inline-flex items-center gap-2 bg-slate-950/55 backdrop-blur-md px-3 sm:px-4 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold text-emerald-200 border border-emerald-300/30 shadow-md max-w-full">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
              <span className="truncate">Delta-Events • Libreville, GABON • Plein Air</span>
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-[3.4rem] font-black tracking-tight text-white leading-[1.08] drop-shadow-md">
              Explorez le Gabon d’exception,{' '}
              <span className="bg-gradient-to-r from-emerald-300 via-teal-200 to-amber-300 bg-clip-text text-transparent">
                vivez l’aventure
              </span>
              .
            </h1>

            <p className="text-sm sm:text-base text-slate-100 leading-relaxed max-w-xl font-medium">
              Découvrez et réservez en quelques secondes des randonnées aux Monts de Cristal, des visites culturelles à Libreville et des escapades à Pointe-Denis ou Akanda avec des guides certifiés.
            </p>

            {/* Points de confiance */}
            <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold text-white pt-1">
              <span className="inline-flex items-center gap-1.5 bg-white/10 border border-white/15 px-3 py-1.5 rounded-full">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                Organisateurs vérifiés
              </span>
              <span className="inline-flex items-center gap-1.5 bg-white/10 border border-white/15 px-3 py-1.5 rounded-full">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                Places en temps réel
              </span>
              <span className="inline-flex items-center gap-1.5 bg-white/10 border border-white/15 px-3 py-1.5 rounded-full">
                <Star className="w-4 h-4 text-amber-400 fill-amber-400 shrink-0" />
                Avis authentiques
              </span>
            </div>

            {/* Accès rapide vers la page dédiée des excursions */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/excursions"
                className="inline-flex items-center gap-2 bg-gradient-to-r from-brand-600 to-emerald-500 hover:from-brand-500 hover:to-emerald-400 text-white font-extrabold text-xs sm:text-sm px-5 py-3 rounded-2xl shadow-lg shadow-emerald-600/30 transition"
              >
                <Compass className="w-4 h-4 shrink-0" />
                <span>Voir toutes les excursions</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </Link>
              <Link
                to="/a-propos"
                className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs sm:text-sm px-5 py-3 rounded-2xl transition"
              >
                <span>Découvrir Delta-Events</span>
              </Link>
            </div>
          </div>

          {/* Barre de recherche flottante — redirige directement vers /excursions avec les filtres */}
          <div className="max-w-5xl pt-2">
            <form
              onSubmit={handleSearchSubmit}
              className="bg-white/95 backdrop-blur-xl p-3.5 sm:p-4 rounded-3xl shadow-2xl ring-1 ring-white/40 text-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-left"
            >
              {/* Lieu / Destination */}
              <div className="min-w-0">
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Destination / Lieu
                </label>
                <div className="relative min-w-0">
                  <MapPin className="w-4 h-4 text-emerald-600 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={lieu}
                    onChange={(e) => setLieu(e.target.value)}
                    placeholder="Libreville, Pointe-Denis, Akanda..."
                    className="w-full min-w-0 pl-9 pr-3 py-2.5 text-xs sm:text-sm bg-slate-50 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:bg-white transition"
                  />
                </div>
              </div>

              {/* Type d'activité */}
              <div className="relative min-w-0" ref={typeMenuRef}>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Type d&apos;activité
                </label>
                <button
                  type="button"
                  onClick={() => setTypeMenuOpen((prev) => !prev)}
                  aria-haspopup="listbox"
                  aria-expanded={typeMenuOpen}
                  className="w-full px-3 py-2.5 text-xs sm:text-sm bg-slate-50 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:bg-white transition flex items-center justify-between gap-2 text-left text-slate-800"
                >
                  <span className="inline-flex items-center gap-2 truncate">
                    <SelectedActivityIcon className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="truncate">{selectedActivity.label}</span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                      typeMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {typeMenuOpen && (
                  <div
                    role="listbox"
                    className="absolute left-0 right-0 mt-1.5 bg-white rounded-2xl shadow-xl border border-slate-200 py-1.5 z-30"
                  >
                    {ACTIVITY_TYPES.map((item) => {
                      const ItemIcon = item.icon;
                      const active = type === item.value;
                      return (
                        <button
                          key={item.value}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => {
                            setType(item.value);
                            setTypeMenuOpen(false);
                          }}
                          className={`w-full px-3 py-2 text-xs sm:text-sm flex items-center justify-between gap-2 text-left transition ${
                            active
                              ? 'bg-emerald-50 text-emerald-800 font-bold'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2.5">
                            <ItemIcon className={`w-4 h-4 shrink-0 ${active ? 'text-emerald-600' : 'text-slate-400'}`} />
                            <span>{item.label}</span>
                          </span>
                          {active && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Date */}
              <div className="min-w-0">
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Date souhaitée
                </label>
                <div className="flex items-center w-full min-w-0 max-w-full bg-slate-50 rounded-2xl border border-slate-200 focus-within:ring-2 focus-within:ring-brand-500 focus-within:bg-white transition overflow-hidden">
                  <Calendar className="w-4 h-4 text-emerald-600 ml-3 shrink-0 pointer-events-none" />
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="flex-1 w-full min-w-0 max-w-full bg-transparent px-2.5 py-2.5 text-xs sm:text-sm text-slate-800 outline-none appearance-none"
                  />
                </div>
              </div>

              {/* Bouton Rechercher */}
              <div className="flex items-end gap-2 min-w-0">
                <button
                  type="submit"
                  className="flex-1 bg-gradient-to-r from-brand-600 to-emerald-500 hover:from-brand-500 hover:to-emerald-400 text-white font-bold py-2.5 px-4 rounded-2xl shadow-lg shadow-emerald-600/25 transition flex items-center justify-center gap-2 text-xs sm:text-sm"
                >
                  <Search className="w-4 h-4" />
                  Explorer
                </button>
                <button
                  type="button"
                  onClick={resetFilters}
                  title="Réinitialiser les filtres"
                  className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-2xl transition"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* SECTION PORTAIL — ACCÈS AUX EXCURSIONS PAR UNIVERS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-xs font-extrabold uppercase tracking-wider text-brand-700">
              Nos univers d&apos;évasion
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Quelle aventure vous attend au Gabon ?
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 max-w-2xl">
              Choisissez un univers ou parcourez l&apos;ensemble de notre catalogue dédié pour consulter les dates, les prestations incluses et réserver votre place.
            </p>
          </div>

          <Link
            to="/excursions"
            className="shrink-0 inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm px-5 py-3 rounded-2xl shadow-md transition self-start sm:self-auto"
          >
            <Compass className="w-4 h-4 text-emerald-400" />
            <span>Tout le catalogue</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {ACTIVITY_UNIVERSES.map((universe) => {
            const Icon = universe.icon;
            return (
              <Link
                key={universe.type}
                to={`/excursions?type=${universe.type}`}
                className={`group bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/90 shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between gap-5 ${universe.accentHover}`}
              >
                <div className="space-y-4">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${universe.badgeBg}`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-lg font-extrabold text-slate-900 group-hover:text-brand-700 transition">
                      {universe.title}
                    </h3>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      {universe.subtitle}
                    </p>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {universe.description}
                  </p>
                </div>

                <div className={`inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold ${universe.ctaColor}`}>
                  <span>Explorer cette catégorie</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>
            );
          })}
        </div>

        {/* Bandeau d'accès direct au catalogue complet */}
        <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xs">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 text-center sm:text-left">
            <div className="flex items-center gap-2 shrink-0">
              <span className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <Smartphone className="w-5 h-5" />
              </span>
              <span className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
                <QrCode className="w-5 h-5" />
              </span>
            </div>
            <div className="space-y-1">
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                Paiement Airtel Money & Moov Money + Billets QR individuels
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 max-w-2xl">
                Chaque réservation génère instantanément votre facture PDF téléchargeable et un billet QR unique par participant vérifié au point de rendez-vous.
              </p>
            </div>
          </div>

          <Link
            to="/excursions"
            className="shrink-0 inline-flex items-center gap-2 bg-brand-600 hover:bg-brand-700 text-white font-extrabold text-xs sm:text-sm px-6 py-3.5 rounded-2xl shadow-md transition"
          >
            <span>Accéder aux excursions</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* COMMENT ÇA MARCHE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-brand-50 rounded-3xl p-8 sm:p-12 border border-emerald-100">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 mb-2">
              Comment fonctionne la plateforme ?
            </h3>
            <p className="text-xs sm:text-sm text-slate-600">
              Une plateforme simple et sécurisée pour réserver vos activités de plein air en toute sérénité.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-2xl shadow-xs border border-slate-200/60">
              <div className="w-10 h-10 rounded-xl bg-brand-100 text-brand-700 flex items-center justify-center font-bold text-base mb-4">
                1
              </div>
              <h4 className="font-bold text-slate-900 text-sm mb-1.5">Découvrez & Filtrez</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Recherchez par type d&apos;activité (randonnée, visite historique, pique-nique), date, lieu géographique et niveau de difficulté.
              </p>
            </div>

            <div className="bg-white p-6 rounded-2xl shadow-xs border border-slate-200/60">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-base mb-4">
                2
              </div>
              <h4 className="font-bold text-slate-900 text-sm mb-1.5">Réservez en Temps Réel</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Le système vérifie la disponibilité des places de manière atomique avant de confirmer la réservation et d&apos;émettre vos billets QR.
              </p>
            </div>

            <div className="bg-white p-6 rounded-2xl shadow-xs border border-slate-200/60">
              <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-base mb-4">
                3
              </div>
              <h4 className="font-bold text-slate-900 text-sm mb-1.5">Notez l&apos;Expérience</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Après la sortie, laissez une note de 1 à 5 étoiles et un avis certifié pour guider la communauté et valoriser les organisateurs.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ORGANIZER BANNER */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-slate-900 text-white rounded-3xl p-8 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl">
          <div className="space-y-2 max-w-xl text-center md:text-left">
            <span className="text-xs font-bold text-brand-400 uppercase tracking-wider">Espace Professionnels</span>
            <h3 className="text-2xl font-black">Vous êtes guide ou organisateur d&apos;excursions ?</h3>
            <p className="text-xs sm:text-sm text-slate-400">
              Créez votre compte organisateur, publiez vos sorties, suivez vos participants et gérez vos réservations en toute simplicité.
            </p>
          </div>
          <Link
            to="/inscription?role=organisateur"
            className="shrink-0 bg-brand-500 hover:bg-brand-400 text-white font-bold text-xs sm:text-sm px-6 py-3.5 rounded-xl shadow-lg transition"
          >
            Devenir Organisateur Partenaire
          </Link>
        </div>
      </section>
    </div>
  );
}
