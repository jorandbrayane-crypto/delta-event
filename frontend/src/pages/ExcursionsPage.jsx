import React, { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import {
  Search, MapPin, Calendar, Compass, RefreshCw, ArrowLeft,
  Mountain, Landmark, Trees, ChevronDown, Check, SlidersHorizontal, Radio
} from 'lucide-react';
import { API_ORIGIN, fetchExcursions } from '../services/api';
import { useAuth } from '../context/AuthContext';
import ExcursionCard from '../components/ExcursionCard';

const ACTIVITY_TYPES = [
  { value: 'tous', label: 'Tous les types', icon: Compass },
  { value: 'randonnee', label: 'Randonnée', icon: Mountain },
  { value: 'visite', label: 'Visite touristique', icon: Landmark },
  { value: 'picnic', label: 'Pique-nique', icon: Trees }
];

export default function ExcursionsPage() {
  const { socket: authSocket } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [excursions, setExcursions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // États des filtres initialisés depuis les paramètres d'URL (?lieu=&type=&date=&difficulte=)
  const [lieu, setLieu] = useState(searchParams.get('lieu') || '');
  const [type, setType] = useState(() => {
    const param = searchParams.get('type');
    return param && ['randonnee', 'visite', 'picnic'].includes(param) ? param : 'tous';
  });
  const [difficulte, setDifficulte] = useState(() => {
    const param = searchParams.get('difficulte');
    return param && ['facile', 'moyen', 'difficile'].includes(param) ? param : 'tous';
  });
  const [date, setDate] = useState(searchParams.get('date') || '');

  const [typeMenuOpen, setTypeMenuOpen] = useState(false);
  const typeMenuRef = useRef(null);

  const selectedActivity = ACTIVITY_TYPES.find((item) => item.value === type) || ACTIVITY_TYPES[0];
  const SelectedActivityIcon = selectedActivity.icon;

  // Synchronise les filtres si l'utilisateur clique un lien footer/menu avec ?type=...
  useEffect(() => {
    const urlLieu = searchParams.get('lieu') || '';
    const urlTypeRaw = searchParams.get('type');
    const urlType = urlTypeRaw && ['randonnee', 'visite', 'picnic'].includes(urlTypeRaw) ? urlTypeRaw : 'tous';
    const urlDiffRaw = searchParams.get('difficulte');
    const urlDiff = urlDiffRaw && ['facile', 'moyen', 'difficile'].includes(urlDiffRaw) ? urlDiffRaw : 'tous';
    const urlDate = searchParams.get('date') || '';

    setLieu(urlLieu);
    setType(urlType);
    setDifficulte(urlDiff);
    setDate(urlDate);
  }, [searchParams]);

  // Ferme le menu déroulant de catégorie au clic extérieur ou Échap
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

  const syncUrlParams = (filters) => {
    const next = new URLSearchParams();
    if (filters.lieu?.trim()) next.set('lieu', filters.lieu.trim());
    if (filters.type && filters.type !== 'tous') next.set('type', filters.type);
    if (filters.difficulte && filters.difficulte !== 'tous') next.set('difficulte', filters.difficulte);
    if (filters.date) next.set('date', filters.date);
    setSearchParams(next, { replace: true });
  };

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

  // Recharge le catalogue à chaque changement des paramètres d'URL (ou au montage initial)
  useEffect(() => {
    const urlFilters = {
      lieu: searchParams.get('lieu') || '',
      type: ['randonnee', 'visite', 'picnic'].includes(searchParams.get('type'))
        ? searchParams.get('type')
        : 'tous',
      difficulte: ['facile', 'moyen', 'difficile'].includes(searchParams.get('difficulte'))
        ? searchParams.get('difficulte')
        : 'tous',
      date: searchParams.get('date') || ''
    };
    loadExcursions(urlFilters);
  }, [searchParams]);

  // Synchronisation temps réel du stock (places restantes) via Socket.io
  useEffect(() => {
    const ownSocket = authSocket
      ? null
      : io(API_ORIGIN || undefined, {
          transports: ['websocket', 'polling']
        });
    const activeSocket = authSocket || ownSocket;

    const handleStockUpdated = (payload) => {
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
    };

    activeSocket.on('stock_updated', handleStockUpdated);

    return () => {
      activeSocket.off('stock_updated', handleStockUpdated);
      if (ownSocket) ownSocket.disconnect();
    };
  }, [authSocket]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const nextFilters = { lieu, type, difficulte, date };
    syncUrlParams(nextFilters);
    loadExcursions(nextFilters);
  };

  const handleTypeSelect = (nextType) => {
    setType(nextType);
    setTypeMenuOpen(false);
    const nextFilters = { lieu, type: nextType, difficulte, date };
    syncUrlParams(nextFilters);
  };

  const handleDifficultyChange = (nextDiff) => {
    setDifficulte(nextDiff);
    const nextFilters = { lieu, type, difficulte: nextDiff, date };
    syncUrlParams(nextFilters);
  };

  const resetFilters = () => {
    setLieu('');
    setType('tous');
    setDifficulte('tous');
    setDate('');
    setSearchParams({}, { replace: true });
    loadExcursions({ lieu: '', type: 'tous', difficulte: 'tous', date: '' });
  };

  const hasActiveFilters = Boolean(lieu.trim() || type !== 'tous' || difficulte !== 'tous' || date);

  return (
    <div className="space-y-10 pb-16">
      {/* EN-TÊTE CATALOGUE EXCURSIONS */}
      <section className="relative bg-slate-950 text-white shadow-xl">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <img
            src="/banner-pointe-hd.jpg"
            alt="Paysages et excursions du Gabon"
            className="absolute inset-0 w-full h-full object-cover object-[center_55%] opacity-30"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(135deg, rgba(6,78,59,0.92) 0%, rgba(15,23,42,0.88) 55%, rgba(2,6,23,0.92) 100%)'
            }}
          />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-200 hover:text-white transition"
            >
              <ArrowLeft className="w-4 h-4" />
              Retour à l&apos;accueil
            </Link>

            <span className="inline-flex items-center gap-1.5 bg-white/10 backdrop-blur-md border border-white/15 px-3 py-1 rounded-full text-[11px] font-semibold text-emerald-200">
              <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
              Places synchronisées en temps réel
            </span>
          </div>

          <div className="space-y-2 max-w-3xl">
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white">
              Catalogue des{' '}
              <span className="bg-gradient-to-r from-emerald-300 via-teal-200 to-amber-300 bg-clip-text text-transparent">
                Excursions au Gabon
              </span>
            </h1>
            <p className="text-sm text-slate-200 leading-relaxed">
              Filtrez nos randonnées, visites culturelles et pique-niques autour de Libreville, Pointe-Denis, Akanda et des Monts de Cristal, puis réservez en ligne avec paiement Mobile Money et billets QR.
            </p>
          </div>

          {/* Barre de recherche multi-critères */}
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
                        onClick={() => handleTypeSelect(item.value)}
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
                Rechercher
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
      </section>

      {/* GRILLE DES EXCURSIONS (SF-10) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-200 gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              Excursions disponibles ({excursions.length})
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              {hasActiveFilters
                ? 'Résultats filtrés selon vos critères de recherche.'
                : 'Réservez votre place en temps réel auprès d’organisateurs passionnés.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-xs font-semibold text-slate-500">Difficulté :</span>
              <select
                value={difficulte}
                onChange={(e) => handleDifficultyChange(e.target.value)}
                className="text-xs bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-brand-500"
              >
                <option value="tous">Toutes difficultés</option>
                <option value="facile">Facile</option>
                <option value="moyen">Moyen</option>
                <option value="difficile">Difficile</option>
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 bg-brand-50 hover:bg-brand-100 px-3 py-1.5 rounded-lg transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Tout afficher
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="py-24 text-center">
            <div className="w-12 h-12 border-4 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-sm text-slate-500">Recherche des meilleures excursions...</p>
          </div>
        ) : error ? (
          <div className="py-16 text-center bg-red-50 rounded-2xl border border-red-200 p-6 my-6">
            <p className="text-sm text-red-600 font-semibold">{error}</p>
            <button
              type="button"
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
              Aucune activité ne correspond à vos critères de recherche. Essayez d&apos;ajuster le lieu, la date ou la difficulté.
            </p>
            <button
              type="button"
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
    </div>
  );
}
