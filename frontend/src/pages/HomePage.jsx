import React, { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import {
  Search, MapPin, Calendar, Compass, ShieldCheck, RefreshCw, Star, CheckCircle2,
  Mountain, Landmark, Trees, ChevronDown, Check
} from 'lucide-react';
import { API_ORIGIN, fetchExcursions } from '../services/api';
import ExcursionCard from '../components/ExcursionCard';
import { Link, useSearchParams } from 'react-router-dom';

const ACTIVITY_TYPES = [
  { value: 'tous', label: 'Tous les types', icon: Compass },
  { value: 'randonnee', label: 'Randonnée', icon: Mountain },
  { value: 'visite', label: 'Visite touristique', icon: Landmark },
  { value: 'picnic', label: 'Pique-nique', icon: Trees }
];

export default function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [excursions, setExcursions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Search & filter states
  const [lieu, setLieu] = useState('');
  const [type, setType] = useState(searchParams.get('type') || 'tous');
  const [typeMenuOpen, setTypeMenuOpen] = useState(false);
  const typeMenuRef = useRef(null);
  const [difficulte, setDifficulte] = useState('tous');
  const [date, setDate] = useState('');

  const selectedActivity = ACTIVITY_TYPES.find((item) => item.value === type) || ACTIVITY_TYPES[0];
  const SelectedActivityIcon = selectedActivity.icon;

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

  useEffect(() => {
    const urlType = searchParams.get('type');
    if (urlType && ['randonnee', 'visite', 'picnic'].includes(urlType)) {
      setType(urlType);
    }
  }, [searchParams]);

  const loadExcursions = async (overrideFilters = null) => {
    try {
      setLoading(true);
      setError('');
      const filters = overrideFilters || { lieu, type, difficulte, date };
      const data = await fetchExcursions(filters);
      setExcursions(data.resultats || []);
    } catch (err) {
      console.error(err);
      setError('Impossible de charger les excursions pour le moment.');
    } finally {
      setLoading(false);
    }
  };

  const filtersRef = useRef({ lieu, type, difficulte, date });
  useEffect(() => {
    filtersRef.current = { lieu, type, difficulte, date };
  }, [lieu, type, difficulte, date]);

  useEffect(() => {
    loadExcursions();
  }, [type, difficulte]);

  // Synchronisation temps réel du stock (places restantes) via Socket.io
  useEffect(() => {
    const socket = io(API_ORIGIN || undefined, {
      transports: ['websocket', 'polling']
    });

    socket.on('stock_updated', (payload) => {
      if (!payload?.excursionId) return;
      if (payload.reason === 'excursion_created') {
        fetchExcursions(filtersRef.current)
          .then((data) => setExcursions(data.resultats || []))
          .catch(() => {});
        return;
      }

      setExcursions((prev) => {
        if (payload.statut && payload.statut !== 'actif') {
          return prev.filter((exc) => Number(exc.id || exc.excursion_id) !== Number(payload.excursionId));
        }
        return prev.map((exc) => {
          if (Number(exc.id || exc.excursion_id) !== Number(payload.excursionId)) return exc;
          return {
            ...exc,
            places_restantes: payload.nb_places_restantes,
            nb_places_restantes: payload.nb_places_restantes,
            ...(payload.nb_places_total !== undefined ? { nb_places_total: payload.nb_places_total } : {})
          };
        });
      });
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadExcursions({ lieu, type, difficulte, date });
  };

  const resetFilters = () => {
    setLieu('');
    setType('tous');
    setDifficulte('tous');
    setDate('');
    loadExcursions({ lieu: '', type: 'tous', difficulte: 'tous', date: '' });
  };

  return (
    <div className="space-y-12 pb-16">
      
      {/* HERO SECTION — BANIÈRE CINÉMATIQUE DELTA-EVENTS */}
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
          </div>

          {/* Barre de recherche flottante effet verre givré */}
          <div className="max-w-5xl pt-2">
            <form
              onSubmit={handleSearchSubmit}
              className="bg-white/95 backdrop-blur-xl p-3.5 sm:p-4 rounded-3xl shadow-2xl ring-1 ring-white/40 text-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-left"
            >
              {/* Lieu / Destination */}
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Destination / Lieu
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-emerald-600 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={lieu}
                    onChange={(e) => setLieu(e.target.value)}
                    placeholder="Libreville, Pointe-Denis, Akanda..."
                    className="w-full pl-9 pr-3 py-2.5 text-xs sm:text-sm bg-slate-50 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:bg-white transition"
                  />
                </div>
              </div>

              {/* Type d'activité */}
              <div className="relative" ref={typeMenuRef}>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Type d'activité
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
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Date souhaitée
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-emerald-600 absolute left-3 top-3 pointer-events-none" />
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 text-xs sm:text-sm bg-slate-50 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:bg-white transition"
                  />
                </div>
              </div>

              {/* Bouton Rechercher */}
              <div className="flex items-end gap-2">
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

      {/* MAIN CATALOG SECTION (SF-10) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Filter bar info */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-200 gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              Excursions disponibles ({excursions.length})
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Réservez votre place en temps réel auprès d'organisateurs passionnés.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-slate-500">Difficulté :</span>
            <select
              value={difficulte}
              onChange={(e) => setDifficulte(e.target.value)}
              className="text-xs bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-brand-500"
            >
              <option value="tous">Toutes difficultés</option>
              <option value="facile">Facile</option>
              <option value="moyen">Moyen</option>
              <option value="difficile">Difficile</option>
            </select>
          </div>
        </div>

        {/* Results */}
        {loading ? (
          <div className="py-24 text-center">
            <div className="w-12 h-12 border-4 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-sm text-slate-500">Recherche des meilleures excursions...</p>
          </div>
        ) : error ? (
          <div className="py-16 text-center bg-red-50 rounded-2xl border border-red-200 p-6 my-6">
            <p className="text-sm text-red-600 font-semibold">{error}</p>
            <button
              onClick={() => loadExcursions()}
              className="mt-3 text-xs bg-red-600 text-white font-bold px-4 py-2 rounded-lg hover:bg-red-700 transition"
            >
              Réessayer
            </button>
          </div>
        ) : excursions.length === 0 ? (
          <div className="py-20 text-center bg-white rounded-3xl border border-slate-200 p-8 my-6">
            <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-400">
              <Compass className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-slate-800 mb-1">Aucune excursion trouvée</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto mb-5">
              Aucune activité ne correspond à vos critères de recherche. Essayez d'ajuster le lieu ou la difficulté.
            </p>
            <button
              onClick={resetFilters}
              className="text-xs font-semibold bg-brand-600 text-white px-4 py-2 rounded-xl hover:bg-brand-700 transition"
            >
              Effacer les filtres
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 pt-6">
            {excursions.map((excursion) => (
              <ExcursionCard key={excursion.id || excursion.excursion_id} excursion={excursion} />
            ))}
          </div>
        )}
      </section>

      {/* WHY CHOOSE US / STATS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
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
                Recherchez par type d'activité (randonnée, visite historique, pique-nique), date, lieu géographique et niveau de difficulté.
              </p>
            </div>

            <div className="bg-white p-6 rounded-2xl shadow-xs border border-slate-200/60">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-base mb-4">
                2
              </div>
              <h4 className="font-bold text-slate-900 text-sm mb-1.5">Réservez en Temps Réel</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Le système vérifie la disponibilité des places de manière atomique avant de confirmer la réservation et envoie les notifications.
              </p>
            </div>

            <div className="bg-white p-6 rounded-2xl shadow-xs border border-slate-200/60">
              <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-base mb-4">
                3
              </div>
              <h4 className="font-bold text-slate-900 text-sm mb-1.5">Notez l'Expérience</h4>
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
            <h3 className="text-2xl font-black">Vous êtes guide ou organisateur d'excursions ?</h3>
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
