import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Star, MapPin, Calendar, Compass, ShieldCheck, Mail, Phone, ArrowLeft, MessageSquare } from 'lucide-react';
import { fetchOrganizerProfile, resolveAssetUrl } from '../services/api';
import ExcursionCard from '../components/ExcursionCard';

export default function OrganizerProfilePage() {
  const { slug } = useParams();
  const [organizer, setOrganizer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadProfile = async () => {
      try {
        setLoading(true);
        setError('');
        const data = await fetchOrganizerProfile(slug);
        setOrganizer(data);
      } catch (err) {
        console.error(err);
        setError(err.message || 'Impossible de charger le profil de cet organisateur.');
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, [slug]);

  if (loading) {
    return (
      <div className="py-32 text-center">
        <div className="w-12 h-12 border-4 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-sm text-slate-500">Chargement du profil organisateur...</p>
      </div>
    );
  }

  if (error || !organizer) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <div className="bg-red-50 border border-red-200 rounded-2xl p-8">
          <h2 className="text-lg font-bold text-red-800 mb-2">Organisateur introuvable</h2>
          <p className="text-xs text-red-600 mb-6">{error}</p>
          <Link to="/" className="text-xs font-bold bg-slate-900 text-white px-4 py-2.5 rounded-xl">
            Retour à l'accueil
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      
      <div>
        <Link to="/excursions" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 transition">
          <ArrowLeft className="w-4 h-4" /> Retour aux excursions
        </Link>
      </div>

      {/* Organizer Header Banner (SF-12) */}
      <div className="bg-white rounded-3xl p-6 sm:p-10 border border-slate-200/80 shadow-md">
        <div className="flex flex-col md:flex-row items-center md:items-start gap-8 text-center md:text-left">
          
          {/* Avatar */}
          <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-3xl bg-brand-100 text-brand-800 flex items-center justify-center font-black text-4xl overflow-hidden shrink-0 shadow-lg ring-4 ring-brand-50">
            {organizer.utilisateur?.photo ? (
              <img src={resolveAssetUrl(organizer.utilisateur.photo)} alt={organizer.nom_structure} className="w-full h-full object-cover" />
            ) : (
              organizer.nom_structure?.[0] || 'O'
            )}
          </div>

          {/* Details */}
          <div className="space-y-3 flex-1">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
              <span className="bg-brand-100 text-brand-800 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-brand-600" />
                Organisateur Partenaire Certifié
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900">
              {organizer.nom_structure}
            </h1>

            <p className="text-xs sm:text-sm text-slate-500 font-medium">
              Géré par <strong className="text-slate-700">{organizer.utilisateur?.prenom} {organizer.utilisateur?.nom}</strong>
            </p>

            <p className="text-xs sm:text-sm text-slate-600 max-w-3xl leading-relaxed">
              {organizer.description || "Aucune description détaillée n'a été rédigée pour cet organisateur."}
            </p>

            {/* Badges / Rating */}
            <div className="pt-2 flex flex-wrap items-center justify-center md:justify-start gap-6 text-xs text-slate-600 border-t border-slate-100">
              <div className="flex items-center gap-1.5 font-bold text-amber-500 text-sm">
                <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                <span>{organizer.note_moyenne ? Number(organizer.note_moyenne).toFixed(1) : '5.0'} / 5</span>
                <span className="text-slate-400 font-normal text-xs">({organizer.total_avis} avis)</span>
              </div>

              <div className="flex items-center gap-1 text-slate-500">
                <Compass className="w-4 h-4 text-brand-600" />
                <span>{organizer.excursions?.length || 0} sortie(s) active(s)</span>
              </div>

              {organizer.utilisateur?.telephone && (
                <div className="flex items-center gap-1 text-slate-500">
                  <Phone className="w-4 h-4 text-slate-400" />
                  <span>{organizer.utilisateur.telephone}</span>
                </div>
              )}
            </div>

          </div>

        </div>
      </div>

      {/* EXCURSIONS PROPOSED BY THIS ORGANIZER */}
      <section className="space-y-6">
        <div className="border-b border-slate-200 pb-4">
          <h2 className="text-xl font-bold text-slate-900">
            Excursions proposées par cet organisateur ({organizer.excursions?.length || 0})
          </h2>
          <p className="text-xs text-slate-500">Découvrez l'ensemble des activités programmées et réservez votre aventure.</p>
        </div>

        {organizer.excursions?.length === 0 ? (
          <div className="py-12 text-center bg-white rounded-2xl border border-slate-200 p-8">
            <p className="text-xs text-slate-500">Cet organisateur n'a aucune excursion planifiée actuellement.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {organizer.excursions?.map((exc) => (
              <ExcursionCard
                key={exc.id}
                excursion={{
                  ...exc,
                  organisateur: organizer.nom_structure,
                  organisateur_id: organizer.id,
                  note_moyenne: organizer.note_moyenne
                }}
              />
            ))}
          </div>
        )}
      </section>

      {/* REVIEWS SECTION */}
      <section className="space-y-6 bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs">
        <div className="border-b border-slate-100 pb-4">
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-brand-600" />
            Tous les avis reçus ({organizer.avis?.length || 0})
          </h2>
          <p className="text-xs text-slate-500">Évaluations et retours déposés par les participants aux sorties.</p>
        </div>

        <div className="divide-y divide-slate-100">
          {organizer.avis?.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Aucun avis déposé pour le moment.
            </div>
          ) : (
            organizer.avis?.map((avis) => (
              <div key={avis.id} className="py-4 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-xs overflow-hidden">
                      {avis.utilisateur?.photo ? (
                        <img src={resolveAssetUrl(avis.utilisateur.photo)} alt={avis.utilisateur.prenom} className="w-full h-full object-cover" />
                      ) : (
                        avis.utilisateur?.prenom?.[0] || 'U'
                      )}
                    </div>
                    <div>
                      <span className="font-bold text-xs text-slate-800">
                        {avis.utilisateur?.prenom} {avis.utilisateur?.nom}
                      </span>
                      {avis.excursion?.titre && (
                        <span className="text-[10px] text-brand-700 block font-medium">
                          Sur : "{avis.excursion.titre}"
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 text-amber-400">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        className={`w-3.5 h-3.5 ${i < avis.note ? 'fill-amber-400 text-amber-400' : 'text-slate-200'}`}
                      />
                    ))}
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-slate-600 pl-10 leading-relaxed">
                  {avis.commentaire}
                </p>
              </div>
            ))
          )}
        </div>
      </section>

    </div>
  );
}
