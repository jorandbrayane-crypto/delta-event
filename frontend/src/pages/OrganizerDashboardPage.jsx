import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus, Edit, Trash2, Users, DollarSign, Calendar,
  AlertTriangle, CheckCircle, X, Sparkles, RefreshCw,
  Upload, Camera, Image, BellRing, CheckCheck, History, ExternalLink, Radio, QrCode,
  Mountain, Landmark, Trees, Bus, Utensils, Backpack
} from 'lucide-react';
import {
  fetchOrganizerDashboard,
  createExcursion,
  updateExcursion,
  cancelExcursion,
  completeExcursionApi,
  sendExcursionReminderApi,
  scanTicketApi,
  resolveAssetUrl,
  getExcursionFallbackPhoto
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import TicketScannerModal from '../components/TicketScannerModal';

// ─────────────────────────────────────────────────────────────────────────────
// Composant : Sélecteur de photo (upload depuis la galerie)
// ─────────────────────────────────────────────────────────────────────────────
function PhotoPicker({ preview, onFileChange, onClear, label = "Photo de l'excursion" }) {
  const fileRef = useRef(null);

  const handleChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { alert('Seules les images sont acceptées.'); return; }
    if (file.size > 5 * 1024 * 1024) { alert('La photo ne doit pas dépasser 5 Mo.'); return; }
    onFileChange(file);
  };

  return (
    <div className="space-y-2">
      <label className="block font-bold text-slate-700 uppercase tracking-wider text-xs">{label}</label>

      <div
        onClick={() => fileRef.current?.click()}
        className="relative w-full h-36 rounded-xl border-2 border-dashed border-slate-200 hover:border-brand-400 bg-slate-50 hover:bg-brand-50 cursor-pointer transition overflow-hidden group flex items-center justify-center"
      >
        {preview ? (
          <>
            <img src={preview} alt="Aperçu" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-2">
              <Camera className="w-5 h-5 text-white" />
              <span className="text-xs text-white font-bold">Changer</span>
            </div>
          </>
        ) : (
          <div className="text-center space-y-1 p-4">
            <Image className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-semibold text-slate-500">Cliquer pour choisir une photo</p>
            <p className="text-[11px] text-slate-400">JPG, PNG, WEBP · Max 5 Mo</p>
          </div>
        )}
      </div>

      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleChange} />

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="inline-flex items-center gap-1.5 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-lg transition"
        >
          <Upload className="w-3.5 h-3.5" /> Depuis la galerie
        </button>
        {preview && (
          <button
            type="button"
            onClick={onClear}
            className="text-xs text-red-600 hover:text-red-700 font-semibold px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 transition"
          >
            Supprimer
          </button>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Page principale du tableau de bord organisateur (SF-06, SF-07, SF-08, SF-09, SF-14, SF-18)
// ─────────────────────────────────────────────────────────────────────────────
export default function OrganizerDashboardPage() {
  const { user, lastDashboardEvent, socketConnected } = useAuth();
  const [data, setData] = useState(null);
  const [activeTab, setActiveTab] = useState('actives'); // 'actives' | 'historique'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState({ type: '', text: '', previewUrl: null });
  const [liveUpdateBanner, setLiveUpdateBanner] = useState(null);
  const liveTimerRef = useRef(null);

  // Modal states
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [participantsModalOpen, setParticipantsModalOpen] = useState(false);
  const [selectedExcursion, setSelectedExcursion] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const [scannerOpen, setScannerOpen] = useState(false);
  const [quickScanLoading, setQuickScanLoading] = useState('');

  useEffect(() => {
    if (searchParams.get('scan') === '1') {
      setScannerOpen(true);
      searchParams.delete('scan');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams]);

  const handleQuickCheckIn = async (codeUnique) => {
    try {
      setQuickScanLoading(codeUnique);
      const res = await scanTicketApi(codeUnique);
      setActionMessage({ type: 'success', text: res.message || 'Embarquement validé !', previewUrl: null });
      const fresh = await fetchOrganizerDashboard();
      setData(fresh);
      if (selectedExcursion) {
        const updatedExc = fresh.allExcursions?.find((e) => e.id === selectedExcursion.id);
        if (updatedExc) setSelectedExcursion(updatedExc);
      }
    } catch (err) {
      setActionMessage({ type: 'error', text: err.message || 'Erreur lors de la validation.', previewUrl: null });
    } finally {
      setQuickScanLoading('');
    }
  };

  // Form state
  const [formData, setFormData] = useState({
    titre: '',
    type: 'randonnee',
    description: '',
    lieu: '',
    point_rendez_vous: '',
    inclus_transport: false,
    inclus_repas: false,
    inclus_equipement: false,
    autres_inclus: '',
    conditions_annulation: '',
    date: '',
    date_limite_annulation: '',
    heure: '08:00',
    duree: 180,
    difficulte: 'facile',
    nb_places: 20,
    prix: 10000,
  });

  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');

  const handlePhotoChange = (file) => {
    if (photoPreview && photoPreview.startsWith('blob:')) URL.revokeObjectURL(photoPreview);
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const handlePhotoClear = () => {
    if (photoPreview && photoPreview.startsWith('blob:')) URL.revokeObjectURL(photoPreview);
    setPhotoFile(null);
    setPhotoPreview('');
  };

  const resolveUrl = (src) => resolveAssetUrl(src);

  const loadDashboard = async (silent = false) => {
    const isSilent = silent === true;
    try {
      if (!isSilent) setLoading(true);
      setError('');
      const res = await fetchOrganizerDashboard();
      setData(res);
    } catch (err) {
      console.error(err);
      if (!isSilent) {
        setError('Impossible de charger les données de votre tableau de bord.');
      }
    } finally {
      if (!isSilent) setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
    return () => {
      if (liveTimerRef.current) clearTimeout(liveTimerRef.current);
    };
  }, []);

  // Synchronisation en temps réel du tableau de bord Organisateur via Socket.io
  useEffect(() => {
    if (!lastDashboardEvent) return;
    loadDashboard(true);
    if (lastDashboardEvent.message) {
      setLiveUpdateBanner(lastDashboardEvent);
      if (liveTimerRef.current) clearTimeout(liveTimerRef.current);
      liveTimerRef.current = setTimeout(() => setLiveUpdateBanner(null), 8000);
    }
  }, [lastDashboardEvent]);

  const openCreateModal = () => {
    const defaultDate = new Date(Date.now() + 86400000 * 7);
    const defaultDeadline = new Date(defaultDate.getTime() - 86400000);
    setFormData({
      titre: '',
      type: 'randonnee',
      description: '',
      lieu: '',
      point_rendez_vous: '',
      inclus_transport: false,
      inclus_repas: false,
      inclus_equipement: false,
      autres_inclus: '',
      conditions_annulation: 'Annulation gratuite jusqu’à 24h avant le départ.',
      date: defaultDate.toISOString().split('T')[0],
      date_limite_annulation: defaultDeadline.toISOString().split('T')[0],
      heure: '08:00',
      duree: 180,
      difficulte: 'facile',
      nb_places: 20,
      prix: 10000,
    });
    handlePhotoClear();
    setFormError('');
    setCreateModalOpen(true);
  };

  const openEditModal = (exc) => {
    const confirmedReservations = exc.reservations?.filter(r => r.statut === 'confirmée') || [];
    if (confirmedReservations.length > 0) {
      alert(`Impossible de modifier cette excursion : ${confirmedReservations.length} réservation(s) existent déjà.`);
      return;
    }

    setSelectedExcursion(exc);
    setFormData({
      titre: exc.titre,
      type: exc.type,
      description: exc.description,
      lieu: exc.lieu,
      point_rendez_vous: exc.point_rendez_vous || '',
      inclus_transport: Boolean(exc.inclus_transport),
      inclus_repas: Boolean(exc.inclus_repas),
      inclus_equipement: Boolean(exc.inclus_equipement),
      autres_inclus: exc.autres_inclus || '',
      conditions_annulation: exc.conditions_annulation || '',
      date: new Date(exc.date_excursion).toISOString().split('T')[0],
      date_limite_annulation: exc.date_limite_annulation
        ? new Date(exc.date_limite_annulation).toISOString().split('T')[0]
        : '',
      heure: exc.heure_debut,
      duree: exc.duree_minutes,
      difficulte: exc.difficulte,
      nb_places: exc.nb_places_total,
      prix: exc.prix,
    });

    handlePhotoClear();
    if (exc.photo) setPhotoPreview(resolveUrl(exc.photo));

    setFormError('');
    setEditModalOpen(true);
  };

  const buildFormData = () => {
    const fd = new FormData();
    fd.append('titre', formData.titre);
    fd.append('type', formData.type);
    fd.append('description', formData.description);
    fd.append('lieu', formData.lieu);
    fd.append('date', formData.date);
    if (formData.date_limite_annulation) {
      fd.append('date_limite_annulation', formData.date_limite_annulation);
    }
    fd.append('heure', formData.heure);
    fd.append('duree', formData.duree);
    fd.append('difficulte', formData.difficulte);
    fd.append('nb_places', formData.nb_places);
    fd.append('prix', formData.prix);
    fd.append('point_rendez_vous', formData.point_rendez_vous || '');
    fd.append('inclus_transport', String(Boolean(formData.inclus_transport)));
    fd.append('inclus_repas', String(Boolean(formData.inclus_repas)));
    fd.append('inclus_equipement', String(Boolean(formData.inclus_equipement)));
    fd.append('autres_inclus', formData.autres_inclus || '');
    fd.append('conditions_annulation', formData.conditions_annulation || '');
    if (photoFile) fd.append('photo', photoFile);
    return fd;
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    try {
      setFormLoading(true);
      setFormError('');
      await createExcursion(buildFormData());
      setCreateModalOpen(false);
      handlePhotoClear();
      setActionMessage({ type: 'success', text: 'Excursion créée avec succès et mise en ligne !', previewUrl: null });
      await loadDashboard();
    } catch (err) {
      setFormError(err.message || "Erreur lors de la création de l'excursion.");
    } finally {
      setFormLoading(false);
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    try {
      setFormLoading(true);
      setFormError('');
      await updateExcursion(selectedExcursion.id, buildFormData());
      setEditModalOpen(false);
      handlePhotoClear();
      setActionMessage({ type: 'success', text: 'Excursion mise à jour avec succès.', previewUrl: null });
      await loadDashboard();
    } catch (err) {
      setFormError(err.message || 'Erreur lors de la modification.');
    } finally {
      setFormLoading(false);
    }
  };

  // SF-08: Annuler une excursion
  const handleCancelExcursion = async (id, titre) => {
    if (!window.confirm(`Confirmez-vous l'annulation de "${titre}" ? Les participants seront notifiés automatiquement (in-app + email).`)) return;
    try {
      setActionMessage({ type: '', text: '', previewUrl: null });
      await cancelExcursion(id);
      setActionMessage({ type: 'success', text: `"${titre}" annulée. Les participants ont été notifiés par notification et par email.`, previewUrl: null });
      await loadDashboard();
    } catch (err) {
      setActionMessage({ type: 'error', text: err.message || "Erreur lors de l'annulation.", previewUrl: null });
    }
  };

  // SF-09 / SF-16: Marquer une excursion comme terminée
  const handleCompleteExcursion = async (id, titre) => {
    if (!window.confirm(`Marquer "${titre}" comme terminée ? Les réservations passeront en "terminée" et les participants pourront laisser un avis.`)) return;
    try {
      setActionMessage({ type: '', text: '', previewUrl: null });
      const res = await completeExcursionApi(id);
      setActionMessage({ type: 'success', text: res.message, previewUrl: null });
      await loadDashboard();
    } catch (err) {
      setActionMessage({ type: 'error', text: err.message || 'Erreur lors de la clôture.', previewUrl: null });
    }
  };

  // SF-18: Envoyer un rappel J-1 manuel aux inscrits
  const handleSendReminder = async (id, titre) => {
    try {
      setActionMessage({ type: '', text: '', previewUrl: null });
      const res = await sendExcursionReminderApi(id);
      setActionMessage({
        type: 'success',
        text: `${res.message} ("${titre}")`,
        previewUrl: res.previewUrl || null
      });
      await loadDashboard();
    } catch (err) {
      setActionMessage({ type: 'error', text: err.message || "Erreur lors de l'envoi du rappel.", previewUrl: null });
    }
  };

  const openParticipantsModal = (exc) => {
    setSelectedExcursion(exc);
    setParticipantsModalOpen(true);
  };

  if (loading) {
    return (
      <div className="py-32 text-center">
        <div className="w-12 h-12 border-4 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-sm text-slate-500">Chargement de votre tableau de bord...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <div className="bg-red-50 border border-red-200 rounded-2xl p-8">
          <AlertTriangle className="w-12 h-12 text-red-500 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-red-800 mb-2">Erreur tableau de bord</h2>
          <p className="text-xs text-red-600 mb-6">{error}</p>
          <button onClick={loadDashboard} className="text-xs font-bold bg-slate-900 text-white px-4 py-2.5 rounded-xl">
            Réessayer
          </button>
        </div>
      </div>
    );
  }

  const { stats, activeExcursions, historique } = data;

  const ExcursionForm = ({ onSubmit, submitLabel }) => (
    <form onSubmit={onSubmit} className="space-y-4 text-xs">
      <div>
        <label className="block font-bold text-slate-700 mb-1">Titre de l'excursion *</label>
        <input
          type="text" required value={formData.titre}
          onChange={(e) => setFormData({ ...formData, titre: e.target.value })}
          placeholder="Ex: Randonnée aux Monts de Cristal"
          className="w-full p-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block font-bold text-slate-700 mb-1">Type *</label>
          <div className="relative">
            {formData.type === 'randonnee' ? (
              <Mountain className="w-4 h-4 text-brand-600 absolute left-3 top-3 pointer-events-none" />
            ) : formData.type === 'visite' ? (
              <Landmark className="w-4 h-4 text-brand-600 absolute left-3 top-3 pointer-events-none" />
            ) : (
              <Trees className="w-4 h-4 text-brand-600 absolute left-3 top-3 pointer-events-none" />
            )}
            <select value={formData.type} onChange={(e) => setFormData({ ...formData, type: e.target.value })}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500">
              <option value="randonnee">Randonnée</option>
              <option value="visite">Visite touristique</option>
              <option value="picnic">Pique-nique</option>
            </select>
          </div>
        </div>
        <div>
          <label className="block font-bold text-slate-700 mb-1">Difficulté *</label>
          <select value={formData.difficulte} onChange={(e) => setFormData({ ...formData, difficulte: e.target.value })}
            className="w-full p-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500">
            <option value="facile">Facile</option>
            <option value="moyen">Moyen</option>
            <option value="difficile">Difficile</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block font-bold text-slate-700 mb-1">Lieu / Ville *</label>
          <input type="text" required value={formData.lieu}
            onChange={(e) => setFormData({ ...formData, lieu: e.target.value })}
            placeholder="Ex: Libreville, Pointe-Denis, Akanda"
            className="w-full p-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500" />
        </div>
        <div>
          <label className="block font-bold text-slate-700 mb-1">Date sortie *</label>
          <input type="date" required value={formData.date}
            onChange={(e) => setFormData({ ...formData, date: e.target.value })}
            className="w-full p-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500" />
        </div>
        <div>
          <label className="block font-bold text-slate-700 mb-1">Limite d'annulation</label>
          <input type="date" value={formData.date_limite_annulation}
            onChange={(e) => setFormData({ ...formData, date_limite_annulation: e.target.value })}
            className="w-full p-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500" />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="block font-bold text-slate-700 mb-1">Heure début</label>
          <input type="time" value={formData.heure}
            onChange={(e) => setFormData({ ...formData, heure: e.target.value })}
            className="w-full p-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500" />
        </div>
        <div>
          <label className="block font-bold text-slate-700 mb-1">Durée (min)</label>
          <input type="number" min="30" step="30" value={formData.duree}
            onChange={(e) => setFormData({ ...formData, duree: e.target.value })}
            className="w-full p-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500" />
        </div>
        <div>
          <label className="block font-bold text-slate-700 mb-1">Nb. Places *</label>
          <input type="number" min="1" required value={formData.nb_places}
            onChange={(e) => setFormData({ ...formData, nb_places: e.target.value })}
            className="w-full p-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500" />
        </div>
      </div>

      <div>
        <label className="block font-bold text-slate-700 mb-1">Prix par personne (FCFA) *</label>
        <input type="number" min="0" required value={formData.prix}
          onChange={(e) => setFormData({ ...formData, prix: e.target.value })}
          className="w-full p-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500" />
      </div>

      {/* Détails pratiques affichés avant réservation */}
      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
        <span className="block text-[11px] font-extrabold uppercase tracking-wider text-brand-700">
          Détails pratiques (visibles avant réservation)
        </span>

        <div>
          <label className="block font-bold text-slate-700 mb-1">Point de rendez-vous exact</label>
          <input
            type="text"
            value={formData.point_rendez_vous}
            onChange={(e) => setFormData({ ...formData, point_rendez_vous: e.target.value })}
            placeholder="Ex : Port-Môle, Bord de Mer de Libreville (15 min avant)"
            className="w-full p-2.5 rounded-xl border border-slate-200 bg-white focus:ring-2 focus:ring-brand-500"
          />
        </div>

        <div>
          <label className="block font-bold text-slate-700 mb-1.5">Inclus dans le tarif</label>
          <div className="grid grid-cols-3 gap-2">
            <label className={`flex items-center justify-center gap-1.5 p-2 rounded-xl border cursor-pointer font-bold transition ${
              formData.inclus_transport
                ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
            }`}>
              <input
                type="checkbox"
                checked={formData.inclus_transport}
                onChange={(e) => setFormData({ ...formData, inclus_transport: e.target.checked })}
                className="accent-emerald-600"
              />
              <span className="inline-flex items-center gap-1">
                <Bus className="w-3.5 h-3.5 shrink-0" />
                Transport
              </span>
            </label>

            <label className={`flex items-center justify-center gap-1.5 p-2 rounded-xl border cursor-pointer font-bold transition ${
              formData.inclus_repas
                ? 'bg-amber-50 border-amber-400 text-amber-900'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
            }`}>
              <input
                type="checkbox"
                checked={formData.inclus_repas}
                onChange={(e) => setFormData({ ...formData, inclus_repas: e.target.checked })}
                className="accent-amber-600"
              />
              <span className="inline-flex items-center gap-1">
                <Utensils className="w-3.5 h-3.5 shrink-0" />
                Repas
              </span>
            </label>

            <label className={`flex items-center justify-center gap-1.5 p-2 rounded-xl border cursor-pointer font-bold transition ${
              formData.inclus_equipement
                ? 'bg-sky-50 border-sky-400 text-sky-900'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
            }`}>
              <input
                type="checkbox"
                checked={formData.inclus_equipement}
                onChange={(e) => setFormData({ ...formData, inclus_equipement: e.target.checked })}
                className="accent-sky-600"
              />
              <span className="inline-flex items-center gap-1">
                <Backpack className="w-3.5 h-3.5 shrink-0" />
                Équipement
              </span>
            </label>
          </div>
        </div>

        <div>
          <label className="block font-bold text-slate-700 mb-1">Autres éléments inclus (séparés par virgule)</label>
          <input
            type="text"
            value={formData.autres_inclus}
            onChange={(e) => setFormData({ ...formData, autres_inclus: e.target.value })}
            placeholder="Ex : Guide certifié, Eau minérale, Photos souvenirs, Assurance"
            className="w-full p-2.5 rounded-xl border border-slate-200 bg-white focus:ring-2 focus:ring-brand-500"
          />
        </div>

        <div>
          <label className="block font-bold text-slate-700 mb-1">Conditions d&apos;annulation détaillées</label>
          <textarea
            rows={2}
            value={formData.conditions_annulation}
            onChange={(e) => setFormData({ ...formData, conditions_annulation: e.target.value })}
            placeholder="Ex : Annulation gratuite jusqu’à 48h avant le départ. Report offert en cas de mauvaise météo."
            className="w-full p-2.5 rounded-xl border border-slate-200 bg-white focus:ring-2 focus:ring-brand-500 resize-none"
          />
        </div>
      </div>

      <PhotoPicker
        preview={photoPreview}
        onFileChange={handlePhotoChange}
        onClear={handlePhotoClear}
      />

      <div>
        <label className="block font-bold text-slate-700 mb-1">Description détaillée *</label>
        <textarea rows={3} required value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          placeholder="Itinéraire, matériel requis, collation, consignes de sécurité..."
          className="w-full p-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500 resize-none" />
      </div>

      {formError && (
        <div className="p-3 bg-red-50 text-red-600 rounded-xl font-semibold text-xs">{formError}</div>
      )}

      <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
        <button type="button"
          onClick={() => { setCreateModalOpen(false); setEditModalOpen(false); handlePhotoClear(); }}
          className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold text-xs">
          Annuler
        </button>
        <button type="submit" disabled={formLoading}
          className="px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs flex items-center gap-2 disabled:opacity-60">
          {formLoading && <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
          {formLoading ? 'Enregistrement...' : submitLabel}
        </button>
      </div>
    </form>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">

      {/* En-tête */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-brand-600 bg-brand-50 px-2.5 py-0.5 rounded-full">
              Espace Pro Organisateur
            </span>
            <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
              socketConnected
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-slate-100 text-slate-500 border-slate-200'
            }`}>
              <span className={`w-2 h-2 rounded-full ${socketConnected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
              {socketConnected ? 'Temps réel actif' : 'Connexion...'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
            Tableau de Bord & Gestion
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Structure : <strong className="text-slate-800">{user?.organisateur?.nom_structure || 'Mon Agence'}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button onClick={() => loadDashboard(false)}
            className="p-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition shadow-xs"
            title="Actualiser">
            <RefreshCw className="w-4 h-4" />
          </button>
          <button onClick={() => setScannerOpen(true)}
            className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm px-4 py-2.5 rounded-xl shadow-md transition">
            <QrCode className="w-4 h-4 text-emerald-400" />
            Scanner un billet (QR)
          </button>
          <button onClick={openCreateModal}
            className="inline-flex items-center gap-2 bg-brand-600 hover:bg-brand-500 text-white font-bold text-xs sm:text-sm px-4 py-2.5 rounded-xl shadow-md transition">
            <Plus className="w-4 h-4" />
            Créer une excursion
          </button>
        </div>
      </div>

      {liveUpdateBanner && (
        <div className="p-4 rounded-2xl text-xs font-semibold bg-emerald-50 text-emerald-900 border border-emerald-200 shadow-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Radio className="w-4 h-4 text-emerald-600 animate-pulse shrink-0" />
            <span>
              <strong className="uppercase text-[10px] tracking-wider bg-emerald-600 text-white px-2 py-0.5 rounded-full mr-2">
                En direct
              </strong>
              {liveUpdateBanner.message}
            </span>
          </div>
          <button onClick={() => setLiveUpdateBanner(null)} className="text-emerald-700 hover:text-emerald-900 p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Message d'action */}
      {actionMessage.text && (
        <div className={`p-4 rounded-2xl text-xs font-semibold flex flex-wrap items-center justify-between gap-2 ${
          actionMessage.type === 'success'
            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
            : 'bg-red-50 text-red-800 border border-red-200'
        }`}>
          <div className="flex items-center gap-2">
            {actionMessage.type === 'success'
              ? <CheckCircle className="w-4 h-4 shrink-0" />
              : <AlertTriangle className="w-4 h-4 shrink-0" />}
            <span>{actionMessage.text}</span>
          </div>
          {actionMessage.previewUrl && (
            <a
              href={actionMessage.previewUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 underline font-bold text-emerald-700"
            >
              Voir l’email de rappel <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      )}

      {/* Statistiques (SF-09) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold uppercase">Excursions Actives</span>
            <Calendar className="w-4 h-4 text-brand-500" />
          </div>
          <div className="text-3xl font-black text-slate-900 mt-2">{stats.activeExcursionsCount}</div>
          <span className="text-[11px] text-slate-500">Sur {stats.totalExcursions} publiées</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold uppercase">Participants</span>
            <Users className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="text-3xl font-black text-indigo-600 mt-2">{stats.totalParticipants}</div>
          <span className="text-[11px] text-slate-500">Places confirmées &amp; terminées</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold uppercase">Chiffre d'Affaires</span>
            <DollarSign className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-black text-emerald-600 mt-2">
            {stats.totalRevenu.toLocaleString('fr-FR')}{' '}
            <span className="text-xs text-slate-500 font-bold">FCFA</span>
          </div>
          <span className="text-[11px] text-slate-500">Revenus cumulés</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold uppercase">Note Moyenne</span>
            <Sparkles className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-3xl font-black text-amber-500 mt-2">
            {user?.organisateur?.note_moyenne
              ? Number(user.organisateur.note_moyenne).toFixed(1) : '5.0'}{' '}
            <span className="text-xs text-slate-400">/ 5</span>
          </div>
          <span className="text-[11px] text-slate-500">Avis clients certifiés</span>
        </div>
      </div>

      {/* Onglets Actives / Historique d'activités (SF-09) */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setActiveTab('actives')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
            activeTab === 'actives'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
          }`}
        >
          <Calendar className="w-3.5 h-3.5" />
          Excursions Actives ({activeExcursions.length})
        </button>

        <button
          onClick={() => setActiveTab('historique')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
            activeTab === 'historique'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          Historique d'activités ({historique.length})
        </button>
      </div>

      {/* TABLEAU EXCURSIONS ACTIVES */}
      {activeTab === 'actives' ? (
        <section className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Excursions Actives ({activeExcursions.length})</h2>
              <p className="text-xs text-slate-500">
                Gérez vos sorties, envoyez les rappels J-1, clôturez ou modifiez avant toute réservation.
              </p>
            </div>
          </div>

          {activeExcursions.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-400 p-6">
              Aucune excursion active. Cliquez sur "Créer une excursion" !
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-3 px-4">Excursion</th>
                    <th className="py-3 px-4">Date &amp; Limite annulation</th>
                    <th className="py-3 px-4">Inscrits</th>
                    <th className="py-3 px-4">Tarif</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeExcursions.map((exc) => {
                    const confirmedRes = exc.reservations?.filter(r => r.statut === 'confirmée') || [];
                    const inscritsCount = confirmedRes.reduce((sum, r) => sum + r.nb_places, 0);
                    const canEdit = confirmedRes.length === 0;

                    return (
                      <tr key={exc.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl overflow-hidden bg-slate-100 shrink-0">
                              <img
                                src={resolveUrl(exc.photo) || getExcursionFallbackPhoto(exc.type)}
                                alt={exc.titre}
                                onError={(e) => {
                                  e.currentTarget.onerror = null;
                                  e.currentTarget.src = getExcursionFallbackPhoto(exc.type);
                                }}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div>
                              <span className="font-bold text-slate-900 block">{exc.titre}</span>
                              <span className="text-[10px] text-brand-700 capitalize font-medium">
                                {exc.type} · {exc.difficulte} · {exc.lieu}
                              </span>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-slate-600">
                          <div className="font-medium text-slate-800">
                            {new Date(exc.date_excursion).toLocaleDateString('fr-FR', {
                              day: 'numeric', month: 'short', year: 'numeric'
                            })} à {exc.heure_debut}
                          </div>
                          {exc.date_limite_annulation && (
                            <div className="text-[11px] text-slate-400">
                              Annulable jusqu'au {new Date(exc.date_limite_annulation).toLocaleDateString('fr-FR')}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          <button
                            onClick={() => openParticipantsModal(exc)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold transition"
                          >
                            <Users className="w-3.5 h-3.5" />
                            {inscritsCount} / {exc.nb_places_total}
                          </button>
                        </td>

                        <td className="py-3.5 px-4 font-bold text-slate-900">
                          {exc.prix.toLocaleString('fr-FR')} FCFA
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Rappel J-1 (SF-18) */}
                            <button
                              onClick={() => handleSendReminder(exc.id, exc.titre)}
                              disabled={inscritsCount === 0}
                              title={inscritsCount > 0 ? 'Envoyer un rappel J-1 aux participants' : 'Aucun inscrit à notifier'}
                              className={`p-2 rounded-xl transition ${
                                inscritsCount > 0
                                  ? 'bg-amber-50 hover:bg-amber-100 text-amber-700'
                                  : 'bg-slate-100 text-slate-300 cursor-not-allowed'
                              }`}
                            >
                              <BellRing className="w-3.5 h-3.5" />
                            </button>

                            {/* Marquer comme terminée (SF-09 / SF-16) */}
                            <button
                              onClick={() => handleCompleteExcursion(exc.id, exc.titre)}
                              title="Marquer comme terminée (débloque la notation client)"
                              className="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 transition"
                            >
                              <CheckCheck className="w-3.5 h-3.5" />
                            </button>

                            {/* Modifier (SF-07) */}
                            <button
                              onClick={() => openEditModal(exc)}
                              disabled={!canEdit}
                              title={canEdit
                                ? "Modifier l'excursion"
                                : 'Verrouillé : réservations existantes'}
                              className={`p-2 rounded-xl transition ${
                                canEdit
                                  ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                                  : 'bg-slate-100 text-slate-300 cursor-not-allowed'
                              }`}
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>

                            {/* Annuler (SF-08) */}
                            <button
                              onClick={() => handleCancelExcursion(exc.id, exc.titre)}
                              title="Annuler l'excursion"
                              className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        /* HISTORIQUE DES ACTIVITÉS ORGANISATEUR (SF-09) */
        <section className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="p-6 border-b border-slate-100">
            <h2 className="text-lg font-bold text-slate-900">Historique d'activités ({historique.length})</h2>
            <p className="text-xs text-slate-500">Excursions terminées et excursions annulées.</p>
          </div>

          {historique.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-400 p-6">
              Votre historique est encore vide. Les sorties terminées ou annulées apparaîtront ici.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-3 px-4">Excursion</th>
                    <th className="py-3 px-4">Date &amp; Lieu</th>
                    <th className="py-3 px-4">Participants</th>
                    <th className="py-3 px-4">Statut</th>
                    <th className="py-3 px-4 text-right">Avis reçus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {historique.map((exc) => {
                    const participants = exc.reservations
                      ?.filter(r => r.statut === 'terminée' || r.statut === 'confirmée')
                      .reduce((sum, r) => sum + r.nb_places, 0) || 0;

                    return (
                      <tr key={exc.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3.5 px-4 font-bold text-slate-900">{exc.titre}</td>
                        <td className="py-3.5 px-4 text-slate-600">
                          {new Date(exc.date_excursion).toLocaleDateString('fr-FR')} · {exc.lieu}
                        </td>
                        <td className="py-3.5 px-4">
                          <button
                            onClick={() => openParticipantsModal(exc)}
                            className="inline-flex items-center gap-1 text-indigo-700 font-bold hover:underline"
                          >
                            <Users className="w-3.5 h-3.5" /> {participants} participant(s)
                          </button>
                        </td>
                        <td className="py-3.5 px-4">
                          {exc.statut === 'termine' ? (
                            <span className="bg-indigo-100 text-indigo-800 px-2.5 py-1 rounded-full font-bold">
                              Terminée
                            </span>
                          ) : (
                            <span className="bg-red-100 text-red-800 px-2.5 py-1 rounded-full font-bold">
                              Annulée
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-semibold text-slate-600">
                          {exc.avis?.length || 0} avis
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* MODAL CRÉER (SF-06) */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-2xl space-y-4 my-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">Créer une excursion</h3>
                <p className="text-xs text-slate-500">Renseignez toutes les informations.</p>
              </div>
              <button onClick={() => { setCreateModalOpen(false); handlePhotoClear(); }}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <ExcursionForm onSubmit={handleCreateSubmit} submitLabel="Publier l'excursion" />
          </div>
        </div>
      )}

      {/* MODAL MODIFIER (SF-07) */}
      {editModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-2xl space-y-4 my-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">Modifier l'excursion</h3>
                <p className="text-xs text-slate-500">Accessible uniquement sans réservation confirmée.</p>
              </div>
              <button onClick={() => { setEditModalOpen(false); handlePhotoClear(); }}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <ExcursionForm onSubmit={handleEditSubmit} submitLabel="Enregistrer les modifications" />
          </div>
        </div>
      )}

      {/* MODAL PARTICIPANTS */}
      {participantsModalOpen && selectedExcursion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Participants inscrits</h3>
                <p className="text-xs text-slate-500 truncate max-w-xs">{selectedExcursion.titre}</p>
              </div>
              <button onClick={() => setParticipantsModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 text-xs">
              {selectedExcursion.reservations?.length === 0 ? (
                <div className="py-8 text-center text-slate-400">Aucun participant pour le moment.</div>
              ) : (
                selectedExcursion.reservations?.map((r) => (
                  <div key={r.id} className="py-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-bold text-xs overflow-hidden shrink-0">
                          {r.utilisateur?.photo ? (
                            <img src={resolveUrl(r.utilisateur.photo)} alt="" className="w-full h-full object-cover" />
                          ) : (
                            r.utilisateur?.prenom?.[0] || 'U'
                          )}
                        </div>
                        <div>
                          <span className="font-bold text-slate-800 block">
                            {r.utilisateur?.prenom} {r.utilisateur?.nom}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {r.utilisateur?.email} · {r.utilisateur?.telephone || 'Pas de tél.'}
                          </span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-bold text-slate-900 block">{r.nb_places} place(s)</span>
                        <span className="text-[10px] text-emerald-600 font-semibold block">
                          {r.montant_total.toLocaleString('fr-FR')} FCFA · {r.statut}
                        </span>
                        <span className={`inline-block mt-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          r.statut_paiement === 'payé'
                            ? 'bg-emerald-100 text-emerald-800'
                            : r.statut_paiement === 'remboursé'
                              ? 'bg-sky-100 text-sky-800'
                              : 'bg-amber-100 text-amber-800'
                        }`}>
                          {r.statut_paiement === 'payé'
                            ? `Payé${r.mode_paiement ? ` · ${r.mode_paiement}` : ''}`
                            : r.statut_paiement === 'remboursé'
                              ? 'Remboursé'
                              : 'En attente'}
                        </span>
                      </div>
                    </div>

                    {/* Liste des billets individuels QR de cette réservation */}
                    {Array.isArray(r.billets) && r.billets.length > 0 && (
                      <div className="pl-10 space-y-1.5">
                        {r.billets.map((b) => (
                          <div
                            key={b.id}
                            className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200/80 rounded-xl px-2.5 py-1.5"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <QrCode className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                              <span className="text-[10px] font-extrabold text-slate-500">P{b.numero_place}</span>
                              <code className="font-mono text-[11px] font-bold text-slate-800 truncate">{b.code_unique}</code>
                            </div>
                            {b.statut === 'utilisé' ? (
                              <span className="text-[10px] font-extrabold text-sky-800 bg-sky-100 px-2 py-0.5 rounded-full">
                                Présent{b.date_scan ? ` · ${new Date(b.date_scan).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : ''}
                              </span>
                            ) : b.statut === 'annulé' || r.statut === 'annulée' ? (
                              <span className="text-[10px] font-bold text-red-700 bg-red-100 px-2 py-0.5 rounded-full">
                                Annulé
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleQuickCheckIn(b.code_unique)}
                                disabled={quickScanLoading === b.code_unique}
                                className="text-[10px] font-extrabold text-white bg-emerald-600 hover:bg-emerald-500 px-2.5 py-1 rounded-lg transition disabled:opacity-60"
                              >
                                {quickScanLoading === b.code_unique ? '...' : 'Valider présence'}
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setParticipantsModalOpen(false);
                  setScannerOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl"
              >
                <QrCode className="w-3.5 h-3.5 text-emerald-400" />
                Ouvrir le scanner caméra
              </button>
              <button onClick={() => setParticipantsModalOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl">
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODALE SCANNER QR CODE ORGANISATEUR (SF-31) */}
      <TicketScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onTicketScanned={() => loadDashboard(true)}
      />
    </div>
  );
}
