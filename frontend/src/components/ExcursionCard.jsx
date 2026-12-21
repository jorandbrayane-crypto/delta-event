import React from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin, Calendar, Clock, Star, Users, ArrowRight,
  Bus, Utensils, Backpack, Navigation, ShieldCheck, CheckCircle2,
  Mountain, Landmark, Trees
} from 'lucide-react';
import { resolveAssetUrl, getExcursionFallbackPhoto } from '../services/api';

export default function ExcursionCard({ excursion }) {
  const getTypeBadge = (type) => {
    switch (type) {
      case 'randonnee':
        return (
          <span className="inline-flex items-center gap-1.5 bg-emerald-600 text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
            <Mountain className="w-3.5 h-3.5 shrink-0" />
            Randonnée
          </span>
        );
      case 'visite':
        return (
          <span className="inline-flex items-center gap-1.5 bg-indigo-600 text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
            <Landmark className="w-3.5 h-3.5 shrink-0" />
            Visite
          </span>
        );
      case 'picnic':
        return (
          <span className="inline-flex items-center gap-1.5 bg-amber-600 text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
            <Trees className="w-3.5 h-3.5 shrink-0" />
            Pique-nique
          </span>
        );
      default:
        return <span className="bg-slate-600 text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">{type}</span>;
    }
  };

  const getDifficultyBadge = (difficulte) => {
    switch (difficulte) {
      case 'facile':
        return <span className="bg-emerald-100 text-emerald-800 text-xs px-2 py-0.5 rounded-md font-semibold">Facile</span>;
      case 'moyen':
        return <span className="bg-amber-100 text-amber-800 text-xs px-2 py-0.5 rounded-md font-semibold">Moyen</span>;
      case 'difficile':
        return <span className="bg-rose-100 text-rose-800 text-xs px-2 py-0.5 rounded-md font-semibold">Difficile</span>;
      default:
        return null;
    }
  };

  const formatDuration = (mins) => {
    if (!mins) return '';
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `${h}h${m}` : `${h}h`;
  };

  const formattedDate = excursion.date_excursion
    ? new Date(excursion.date_excursion).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      })
    : '';

  const formattedDeadline = excursion.date_limite_annulation
    ? new Date(excursion.date_limite_annulation).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'short'
      })
    : '';

  const placesRestantes = excursion.places_restantes ?? excursion.nb_places_restantes ?? 0;
  const isComplet = placesRestantes <= 0;

  const extraIncludes = (excursion.autres_inclus || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  const hasAnyIncluded =
    Boolean(excursion.inclus_transport) ||
    Boolean(excursion.inclus_repas) ||
    Boolean(excursion.inclus_equipement) ||
    extraIncludes.length > 0;

  const cancellationText =
    excursion.conditions_annulation?.trim() ||
    (formattedDeadline
      ? `Annulation gratuite jusqu'au ${formattedDeadline}`
      : 'Annulation gratuite jusqu’à 24h avant le départ');

  const fallbackPhoto = getExcursionFallbackPhoto(excursion.type);
  const photoSrc = resolveAssetUrl(excursion.photo) || fallbackPhoto;

  const excursionHref = `/excursions/${encodeURIComponent(excursion.slug || excursion.id || excursion.excursion_id)}`;

  return (
    <Link
      to={excursionHref}
      className="bg-white rounded-2xl overflow-hidden border border-slate-200/80 shadow-xs hover:shadow-xl hover:-translate-y-1 hover:border-brand-300/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 transition-all duration-300 flex flex-col group cursor-pointer"
    >
      {/* Image container */}
      <div className="relative h-48 sm:h-52 overflow-hidden bg-slate-100">
        <img
          src={photoSrc}
          alt={excursion.titre}
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = fallbackPhoto;
          }}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 via-transparent to-black/20" />

        {/* Top Badges */}
        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          {getTypeBadge(excursion.type)}
        </div>

        <div className="absolute top-3 right-3">
          {getDifficultyBadge(excursion.difficulte)}
        </div>

        {/* Bottom Image Info: Location & Places */}
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white text-xs">
          <div className="flex items-center gap-1 font-medium bg-black/40 backdrop-blur-xs px-2 py-1 rounded-lg">
            <MapPin className="w-3.5 h-3.5 text-brand-300 shrink-0" />
            <span className="truncate max-w-[140px]">{excursion.lieu}</span>
          </div>

          <div className={`px-2 py-1 rounded-lg font-bold backdrop-blur-xs flex items-center gap-1 ${
            isComplet ? 'bg-red-500/90 text-white' : placesRestantes <= 5 ? 'bg-amber-500/90 text-white' : 'bg-black/40 text-brand-200'
          }`}>
            <Users className="w-3.5 h-3.5" />
            <span>{isComplet ? 'Complet' : `${placesRestantes} places`}</span>
          </div>
        </div>
      </div>

      {/* Content body */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
        <div>
          {/* Date & Duration */}
          <div className="flex items-center gap-3 text-xs text-slate-500 mb-2">
            <span className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              {formattedDate}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              {excursion.heure_debut || '08:00'} ({formatDuration(excursion.duree_minutes)})
            </span>
          </div>

          {/* Title */}
          <h3 className="font-bold text-slate-900 text-base leading-snug group-hover:text-brand-600 transition-colors line-clamp-2 mb-2">
            {excursion.titre}
          </h3>

          {/* Organizer name and rating */}
          <div className="flex items-center justify-between text-xs text-slate-500 mb-3">
            <span className="truncate max-w-[180px] font-medium text-slate-600">
              Par {excursion.organisateur || 'Guide certifié'}
            </span>
            <div className="flex items-center gap-1 text-amber-500 font-bold shrink-0">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span>{excursion.note_moyenne ? Number(excursion.note_moyenne).toFixed(1) : '5.0'}</span>
            </div>
          </div>

          {/* Détails pratiques avant réservation (Inclus + Point de RDV + Conditions d'annulation) */}
          <div className="bg-slate-50/90 border border-slate-100 rounded-xl p-2.5 space-y-2 mb-3">
            {/* Ce qui est inclus */}
            {hasAnyIncluded && (
              <div className="flex flex-wrap items-center gap-1.5">
                {excursion.inclus_transport && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/70 px-2 py-0.5 rounded-md">
                    <Bus className="w-3 h-3 shrink-0" /> Transport
                  </span>
                )}
                {excursion.inclus_repas && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200/70 px-2 py-0.5 rounded-md">
                    <Utensils className="w-3 h-3 shrink-0" /> Repas
                  </span>
                )}
                {excursion.inclus_equipement && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200/70 px-2 py-0.5 rounded-md">
                    <Backpack className="w-3 h-3 shrink-0" /> Équipement
                  </span>
                )}
                {extraIncludes.slice(0, 2).map((item, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold bg-white text-slate-700 border border-slate-200 px-2 py-0.5 rounded-md max-w-[140px] truncate"
                    title={item}
                  >
                    <CheckCircle2 className="w-2.5 h-2.5 text-brand-600 shrink-0" />
                    <span className="truncate">{item}</span>
                  </span>
                ))}
                {extraIncludes.length > 2 && (
                  <span
                    className="text-[10px] font-bold text-slate-500 px-1"
                    title={extraIncludes.slice(2).join(', ')}
                  >
                    +{extraIncludes.length - 2}
                  </span>
                )}
              </div>
            )}

            {/* Point de rendez-vous exact */}
            {excursion.point_rendez_vous && (
              <div
                className="flex items-start gap-1.5 text-[11px] text-slate-700 leading-snug"
                title={excursion.point_rendez_vous}
              >
                <Navigation className="w-3.5 h-3.5 text-brand-600 shrink-0 mt-0.5" />
                <span className="line-clamp-1">
                  <strong className="text-slate-800">RDV :</strong> {excursion.point_rendez_vous}
                </span>
              </div>
            )}

            {/* Conditions d'annulation */}
            <div
              className="flex items-start gap-1.5 text-[11px] text-emerald-800 leading-snug"
              title={cancellationText}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
              <span className="line-clamp-2">{cancellationText}</span>
            </div>
          </div>
        </div>

        {/* Footer price */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between mt-1">
          <div>
            <span className="text-[10px] text-slate-400 uppercase font-semibold block">Prix / pers.</span>
            <span className="text-lg font-black text-slate-900">
              {Number(excursion.prix).toLocaleString('fr-FR')} <span className="text-xs font-semibold text-brand-700">FCFA</span>
            </span>
          </div>

          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-brand-600 group-hover:translate-x-1 transition-all duration-200 shrink-0" />
        </div>
      </div>
    </Link>
  );
}
