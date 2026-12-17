import React, { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Shield, Users, Compass, Calendar, DollarSign, Star, MessageSquare,
  RefreshCw, Search, Plus, Edit, Trash2, CheckCircle, XCircle,
  Ban, CheckCheck, Megaphone, X, Upload, Camera, Image, AlertTriangle, MailCheck, Eye, EyeOff,
  FileDown, Radio, QrCode, Bus, Utensils, Backpack
} from 'lucide-react';
import TicketScannerModal from '../components/TicketScannerModal';
import {
  fetchAdminDashboardApi,
  adminCreateUserApi,
  adminToggleUserStatusApi,
  adminUpdateUserRoleApi,
  adminVerifyUserEmailApi,
  adminDeleteUserApi,
  adminCreateExcursionApi,
  adminUpdateExcursionApi,
  adminCancelExcursionApi,
  adminCompleteExcursionApi,
  adminDeleteExcursionApi,
  adminUpdateReservationStatusApi,
  adminDeleteReservationApi,
  adminDeleteAvisApi,
  adminBroadcastNotificationApi,
  downloadReservationInvoicePdf,
  scanTicketApi,
  resolveAssetUrl,
  getExcursionFallbackPhoto
} from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function AdminDashboardPage() {
  const { user: currentUser, lastDashboardEvent, socketConnected } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [liveUpdateBanner, setLiveUpdateBanner] = useState(null);
  const [pdfLoadingId, setPdfLoadingId] = useState(null);
  const liveTimerRef = useRef(null);

  // Onglet actif
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'users' | 'excursions' | 'reservations' | 'avis'

  // Filtres
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('tous');
  const [excStatusFilter, setExcStatusFilter] = useState('tous');
  const [resStatusFilter, setResStatusFilter] = useState('tous');

  // Annonce globale
  const [broadcastTarget, setBroadcastTarget] = useState('tous');
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [broadcastLoading, setBroadcastLoading] = useState(false);

  // Modale création compte
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [userForm, setUserForm] = useState({
    nom: '',
    prenom: '',
    email: '',
    mot_de_passe: '',
    telephone: '',
    role: 'utilisateur',
    nom_structure: '',
    description: ''
  });
  const [userFormLoading, setUserFormLoading] = useState(false);
  const [showUserPassword, setShowUserPassword] = useState(false);

  // Modale création / édition excursion
  const [excModalOpen, setExcModalOpen] = useState(false);
  const [editingExc, setEditingExc] = useState(null);
  const [excForm, setExcForm] = useState({
    organisateur_id: '',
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
    prix: 10000
  });
  const [excPhotoFile, setExcPhotoFile] = useState(null);
  const [excPhotoPreview, setExcPhotoPreview] = useState('');
  const [excFormLoading, setExcFormLoading] = useState(false);
  const fileInputRef = useRef(null);

  // Modale participants & scanner QR
  const [searchParams, setSearchParams] = useSearchParams();
  const [participantsExc, setParticipantsExc] = useState(null);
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
      showNotice('success', res.message || 'Embarquement validé !');
      const fresh = await fetchAdminDashboardApi();
      setData(fresh);
      if (participantsExc) {
        const updatedExc = fresh.excursions?.find((e) => e.id === participantsExc.id);
        if (updatedExc) setParticipantsExc(updatedExc);
      }
    } catch (err) {
      showNotice('error', err.message || 'Impossible de valider ce billet.');
    } finally {
      setQuickScanLoading('');
    }
  };

  const showNotice = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback((prev) => (prev.text === text ? { type: '', text: '' } : prev));
    }, 6000);
  };

  const loadDashboard = async (silent = false) => {
    const isSilent = silent === true;
    try {
      if (!isSilent) setLoading(true);
      setError('');
      const res = await fetchAdminDashboardApi();
      setData(res);
    } catch (err) {
      if (!isSilent) {
        setError(err.message || 'Impossible de charger les données administrateur.');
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

  // Synchronisation automatique en temps réel du tableau de bord via Socket.io
  useEffect(() => {
    if (!lastDashboardEvent) return;
    loadDashboard(true);
    if (lastDashboardEvent.message) {
      setLiveUpdateBanner(lastDashboardEvent);
      if (liveTimerRef.current) clearTimeout(liveTimerRef.current);
      liveTimerRef.current = setTimeout(() => setLiveUpdateBanner(null), 8000);
    }
  }, [lastDashboardEvent]);

  const handleDownloadInvoice = async (reservationId) => {
    try {
      setPdfLoadingId(reservationId);
      await downloadReservationInvoicePdf(reservationId);
    } catch (err) {
      showNotice('error', err.message || 'Impossible de télécharger la facture PDF.');
    } finally {
      setPdfLoadingId(null);
    }
  };

  // ── Actions Utilisateurs ──────────────────────────────────────────────────
  const handleCreateUser = async (e) => {
    e.preventDefault();
    try {
      setUserFormLoading(true);
      const res = await adminCreateUserApi(userForm);
      setUserModalOpen(false);
      setUserForm({
        nom: '', prenom: '', email: '', mot_de_passe: '',
        telephone: '', role: 'utilisateur', nom_structure: '', description: ''
      });
      showNotice('success', res.message);
      await loadDashboard();
    } catch (err) {
      showNotice('error', err.message);
    } finally {
      setUserFormLoading(false);
    }
  };

  const handleToggleUserStatus = async (u) => {
    const targetStatus = u.statut === 'actif' ? 'suspendu' : 'actif';
    const verb = targetStatus === 'suspendu' ? 'suspendre' : 'réactiver';
    if (!window.confirm(`Voulez-vous vraiment ${verb} le compte de ${u.prenom} ${u.nom} ?`)) return;
    try {
      const res = await adminToggleUserStatusApi(u.id, targetStatus);
      showNotice('success', res.message);
      await loadDashboard();
    } catch (err) {
      showNotice('error', err.message);
    }
  };

  const handleRoleChange = async (u, newRole) => {
    if (u.role === newRole) return;
    let nomStructure = undefined;
    if (newRole === 'organisateur' && !u.organisateur) {
      nomStructure = window.prompt('Nom de la structure organisatrice :', `${u.prenom} ${u.nom} Events`) || `${u.prenom} ${u.nom} Events`;
    }
    try {
      const res = await adminUpdateUserRoleApi(u.id, newRole, nomStructure);
      showNotice('success', res.message);
      await loadDashboard();
    } catch (err) {
      showNotice('error', err.message);
    }
  };

  const handleVerifyEmail = async (u) => {
    try {
      const res = await adminVerifyUserEmailApi(u.id);
      showNotice('success', `${res.message} (${u.email})`);
      await loadDashboard();
    } catch (err) {
      showNotice('error', err.message);
    }
  };

  const handleDeleteUser = async (u) => {
    if (!window.confirm(`Supprimer définitivement ${u.prenom} ${u.nom} (${u.email}) et toutes ses données associées ?`)) return;
    try {
      const res = await adminDeleteUserApi(u.id);
      showNotice('success', res.message);
      await loadDashboard();
    } catch (err) {
      showNotice('error', err.message);
    }
  };

  // ── Actions Excursions ────────────────────────────────────────────────────
  const openCreateExcModal = () => {
    const defaultDate = new Date(Date.now() + 7 * 86400000);
    const defaultDeadline = new Date(defaultDate.getTime() - 86400000);
    setEditingExc(null);
    setExcForm({
      organisateur_id: data?.organisateurs?.[0]?.id ? String(data.organisateurs[0].id) : '',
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
      prix: 10000
    });
    setExcPhotoFile(null);
    setExcPhotoPreview('');
    setExcModalOpen(true);
  };

  const openEditExcModal = (exc) => {
    setEditingExc(exc);
    setExcForm({
      organisateur_id: String(exc.organisateur_id),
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
      prix: exc.prix
    });
    setExcPhotoFile(null);
    setExcPhotoPreview(resolveAssetUrl(exc.photo) || '');
    setExcModalOpen(true);
  };

  const handleExcPhotoSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return alert('Seules les images sont acceptées.');
    if (excPhotoPreview && excPhotoPreview.startsWith('blob:')) URL.revokeObjectURL(excPhotoPreview);
    setExcPhotoFile(file);
    setExcPhotoPreview(URL.createObjectURL(file));
  };

  const handleExcSubmit = async (e) => {
    e.preventDefault();
    try {
      setExcFormLoading(true);
      const fd = new FormData();
      const alwaysSendKeys = new Set([
        'point_rendez_vous',
        'autres_inclus',
        'conditions_annulation',
        'inclus_transport',
        'inclus_repas',
        'inclus_equipement'
      ]);
      Object.entries(excForm).forEach(([k, v]) => {
        if (typeof v === 'boolean') {
          fd.append(k, String(v));
        } else if (alwaysSendKeys.has(k)) {
          fd.append(k, v || '');
        } else if (v !== '' && v !== null && v !== undefined) {
          fd.append(k, v);
        }
      });
      if (excPhotoFile) fd.append('photo', excPhotoFile);

      if (editingExc) {
        const res = await adminUpdateExcursionApi(editingExc.id, fd);
        showNotice('success', res.message);
      } else {
        const res = await adminCreateExcursionApi(fd);
        showNotice('success', res.message);
      }
      setExcModalOpen(false);
      await loadDashboard();
    } catch (err) {
      showNotice('error', err.message);
    } finally {
      setExcFormLoading(false);
    }
  };

  const handleCancelExc = async (exc) => {
    if (!window.confirm(`Annuler l'excursion "${exc.titre}" et notifier tous les participants ?`)) return;
    try {
      const res = await adminCancelExcursionApi(exc.id);
      showNotice('success', res.message);
      await loadDashboard();
    } catch (err) {
      showNotice('error', err.message);
    }
  };

  const handleCompleteExc = async (exc) => {
    if (!window.confirm(`Marquer "${exc.titre}" comme terminée ?`)) return;
    try {
      const res = await adminCompleteExcursionApi(exc.id);
      showNotice('success', res.message);
      await loadDashboard();
    } catch (err) {
      showNotice('error', err.message);
    }
  };

  const handleDeleteExc = async (exc) => {
    if (!window.confirm(`Supprimer définitivement l'excursion "${exc.titre}" ?`)) return;
    try {
      const res = await adminDeleteExcursionApi(exc.id);
      showNotice('success', res.message);
      await loadDashboard();
    } catch (err) {
      showNotice('error', err.message);
    }
  };

  // ── Actions Réservations ──────────────────────────────────────────────────
  const handleReservationStatus = async (resv, statut) => {
    if (resv.statut === statut) return;
    try {
      const res = await adminUpdateReservationStatusApi(resv.id, statut);
      showNotice('success', res.message);
      await loadDashboard();
    } catch (err) {
      showNotice('error', err.message);
    }
  };

  const handleDeleteReservation = async (resv) => {
    if (!window.confirm(`Supprimer définitivement la réservation #${resv.id} ?`)) return;
    try {
      const res = await adminDeleteReservationApi(resv.id);
      showNotice('success', res.message);
      await loadDashboard();
    } catch (err) {
      showNotice('error', err.message);
    }
  };

  // ── Modération Avis ───────────────────────────────────────────────────────
  const handleDeleteAvis = async (a) => {
    if (!window.confirm('Supprimer cet avis définitivement ? La note moyenne sera recalculée.')) return;
    try {
      const res = await adminDeleteAvisApi(a.id);
      showNotice('success', res.message);
      await loadDashboard();
    } catch (err) {
      showNotice('error', err.message);
    }
  };

  // ── Annonce Globale ───────────────────────────────────────────────────────
  const handleBroadcast = async (e) => {
    e.preventDefault();
    if (!broadcastMessage.trim()) return;
    try {
      setBroadcastLoading(true);
      const res = await adminBroadcastNotificationApi({
        cible: broadcastTarget,
        message: broadcastMessage.trim(),
        type: 'info'
      });
      setBroadcastMessage('');
      showNotice('success', res.message);
    } catch (err) {
      showNotice('error', err.message);
    } finally {
      setBroadcastLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="py-32 text-center">
        <div className="w-12 h-12 border-4 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-sm text-slate-500">Chargement du panneau d'administration...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <div className="bg-red-50 border border-red-200 rounded-2xl p-8 space-y-3">
          <AlertTriangle className="w-12 h-12 text-red-500 mx-auto" />
          <h2 className="text-lg font-bold text-red-800">Erreur de chargement</h2>
          <p className="text-xs text-red-600">{error}</p>
          <button onClick={loadDashboard} className="text-xs font-bold bg-slate-900 text-white px-4 py-2.5 rounded-xl">
            Réessayer
          </button>
        </div>
      </div>
    );
  }

  const { stats, utilisateurs, organisateurs, excursions, reservations, avis } = data;

  // Listes filtrées
  const filteredUsers = utilisateurs.filter((u) => {
    const matchRole = userRoleFilter === 'tous' || u.role === userRoleFilter;
    const q = userSearch.trim().toLowerCase();
    const matchQuery =
      !q ||
      u.nom.toLowerCase().includes(q) ||
      u.prenom.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.organisateur?.nom_structure || '').toLowerCase().includes(q);
    return matchRole && matchQuery;
  });

  const filteredExcursions = excStatusFilter === 'tous'
    ? excursions
    : excursions.filter((e) => e.statut === excStatusFilter);

  const filteredReservations = resStatusFilter === 'tous'
    ? reservations
    : reservations.filter((r) => r.statut === resStatusFilter);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-white bg-slate-900 px-3 py-1 rounded-full">
              <Shield className="w-3.5 h-3.5 text-brand-400" />
              Administration Globale
            </span>
            <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full border ${
              socketConnected
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-slate-100 text-slate-500 border-slate-200'
            }`}>
              <span className={`w-2 h-2 rounded-full ${socketConnected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
              {socketConnected ? 'Synchronisation temps réel active' : 'Connexion temps réel...'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-2">
            Tableau de bord Administrateur
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Contrôle complet des comptes clients, organisateurs, excursions, réservations et avis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={loadDashboard}
            className="p-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition shadow-xs"
            title="Actualiser"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => setScannerOpen(true)}
            className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs px-4 py-2.5 rounded-xl shadow-md ring-2 ring-emerald-200 transition"
          >
            <QrCode className="w-4 h-4" /> Scanner un billet QR
          </button>
          <button
            onClick={() => setUserModalOpen(true)}
            className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-xs transition"
          >
            <Plus className="w-4 h-4" /> Nouveau compte
          </button>
          <button
            onClick={openCreateExcModal}
            className="inline-flex items-center gap-1.5 bg-brand-600 hover:bg-brand-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-md transition"
          >
            <Plus className="w-4 h-4" /> Nouvelle excursion
          </button>
        </div>
      </div>

      {/* Bannière d'activité en direct (Socket.io) */}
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
          <button
            onClick={() => setLiveUpdateBanner(null)}
            className="text-emerald-700 hover:text-emerald-900 p-1"
            title="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Feedback global */}
      {feedback.text && (
        <div className={`p-4 rounded-2xl text-xs font-semibold flex items-center gap-2 ${
          feedback.type === 'success'
            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
            : 'bg-red-50 text-red-800 border border-red-200'
        }`}>
          {feedback.type === 'success' ? <CheckCircle className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Onglets principaux */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: 'overview', label: "Vue d'ensemble", icon: Shield },
          { key: 'users', label: `Clients & Organisateurs (${stats.totalUsers})`, icon: Users },
          { key: 'excursions', label: `Excursions (${stats.totalExcursions})`, icon: Compass },
          { key: 'reservations', label: `Réservations (${stats.totalReservations})`, icon: Calendar },
          { key: 'avis', label: `Avis (${stats.totalAvis})`, icon: MessageSquare }
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold transition ${
                activeTab === tab.key
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          ONGLET 1 : VUE D'ENSEMBLE
         ═══════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          {/* 6 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs font-bold uppercase">Utilisateurs</span>
                <Users className="w-4 h-4 text-brand-500" />
              </div>
              <div className="text-3xl font-black text-slate-900 mt-2">{stats.totalUsers}</div>
              <span className="text-[11px] text-slate-500">
                {stats.clientsCount} client(s) · {stats.organizersCount} organisateur(s) · {stats.adminsCount} admin(s)
              </span>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs font-bold uppercase">Excursions</span>
                <Compass className="w-4 h-4 text-indigo-500" />
              </div>
              <div className="text-3xl font-black text-indigo-600 mt-2">{stats.totalExcursions}</div>
              <span className="text-[11px] text-slate-500">
                {stats.activeExcursionsCount} active(s) · {stats.completedExcursionsCount} terminée(s) · {stats.cancelledExcursionsCount} annulée(s)
              </span>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs font-bold uppercase">Chiffre d'affaires global</span>
                <DollarSign className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-2xl font-black text-emerald-600 mt-2">
                {stats.totalRevenue.toLocaleString('fr-FR')} <span className="text-xs text-slate-500 font-bold">FCFA</span>
              </div>
              <span className="text-[11px] text-slate-500">
                {stats.confirmedReservationsCount} confirmée(s) · {stats.completedReservationsCount} terminée(s)
              </span>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs font-bold uppercase">Réservations</span>
                <Calendar className="w-4 h-4 text-sky-500" />
              </div>
              <div className="text-3xl font-black text-slate-900 mt-2">{stats.totalReservations}</div>
              <span className="text-[11px] text-slate-500">
                {stats.cancelledReservationsCount} annulée(s)
              </span>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs font-bold uppercase">Satisfaction</span>
                <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
              </div>
              <div className="text-3xl font-black text-amber-500 mt-2">
                {stats.averageRating} <span className="text-xs text-slate-400">/ 5</span>
              </div>
              <span className="text-[11px] text-slate-500">Sur {stats.totalAvis} avis publiés</span>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs font-bold uppercase">Modération comptes</span>
                <AlertTriangle className="w-4 h-4 text-rose-500" />
              </div>
              <div className="text-3xl font-black text-slate-900 mt-2">
                {stats.suspendedUsersCount + stats.unverifiedUsersCount}
              </div>
              <span className="text-[11px] text-slate-500">
                {stats.unverifiedUsersCount} email non confirmé · {stats.suspendedUsersCount} suspendu(s)
              </span>
            </div>
          </div>

          {/* Annonce Globale en temps réel */}
          <form onSubmit={handleBroadcast} className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-brand-100 text-brand-700 flex items-center justify-center">
                <Megaphone className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">Envoyer une annonce temps réel</h2>
                <p className="text-xs text-slate-500">Diffusez une notification instantanée dans l'application aux utilisateurs ciblés.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              <select
                value={broadcastTarget}
                onChange={(e) => setBroadcastTarget(e.target.value)}
                className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 font-semibold"
              >
                <option value="tous">Tous les utilisateurs</option>
                <option value="utilisateur">Uniquement les Clients</option>
                <option value="organisateur">Uniquement les Organisateurs</option>
              </select>

              <input
                type="text"
                required
                value={broadcastMessage}
                onChange={(e) => setBroadcastMessage(e.target.value)}
                placeholder="Ex : Nouvelles randonnées disponibles pour ce week-end !"
                className="md:col-span-2 p-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500"
              />

              <button
                type="submit"
                disabled={broadcastLoading}
                className="bg-brand-600 hover:bg-brand-500 text-white font-bold py-2.5 px-4 rounded-xl shadow-xs transition disabled:opacity-60"
              >
                {broadcastLoading ? 'Envoi...' : 'Diffuser l’annonce'}
              </button>
            </div>
          </form>

          {/* Dernières réservations & derniers comptes */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-900 text-sm">Derniers inscrits</h3>
                <button onClick={() => setActiveTab('users')} className="text-xs text-brand-600 font-bold hover:underline">
                  Tout voir →
                </button>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                {utilisateurs.slice(0, 5).map((u) => (
                  <div key={u.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-slate-900 block">{u.prenom} {u.nom}</span>
                      <span className="text-[11px] text-slate-400">{u.email}</span>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      u.role === 'admin' ? 'bg-slate-900 text-white' :
                      u.role === 'organisateur' ? 'bg-indigo-100 text-indigo-800' : 'bg-emerald-100 text-emerald-800'
                    }`}>
                      {u.role === 'utilisateur' ? 'Client' : u.role}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-900 text-sm">Dernières réservations</h3>
                <button onClick={() => setActiveTab('reservations')} className="text-xs text-brand-600 font-bold hover:underline">
                  Tout voir →
                </button>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                {reservations.slice(0, 5).map((r) => (
                  <div key={r.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-bold text-slate-900 block truncate">{r.excursion?.titre}</span>
                      <span className="text-[11px] text-slate-400">
                        {r.utilisateur?.prenom} {r.utilisateur?.nom} · {r.nb_places} place(s)
                      </span>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-bold text-emerald-700 block">{r.montant_total.toLocaleString('fr-FR')} FCFA</span>
                      <span className="text-[10px] text-slate-500">{r.statut}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          ONGLET 2 : CLIENTS & ORGANISATEURS
         ═══════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'users' && (
        <section className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {[
                { key: 'tous', label: `Tous (${stats.totalUsers})` },
                { key: 'utilisateur', label: `Clients (${stats.clientsCount})` },
                { key: 'organisateur', label: `Organisateurs (${stats.organizersCount})` },
                { key: 'admin', label: `Admins (${stats.adminsCount})` }
              ].map((f) => (
                <button
                  key={f.key}
                  onClick={() => setUserRoleFilter(f.key)}
                  className={`px-3 py-1.5 rounded-lg font-bold transition ${
                    userRoleFilter === f.key ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Rechercher nom, email, agence..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-100">
                <tr>
                  <th className="py-3 px-4">Utilisateur</th>
                  <th className="py-3 px-4">Rôle</th>
                  <th className="py-3 px-4">Email &amp; Statut</th>
                  <th className="py-3 px-4">Activité</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-bold overflow-hidden shrink-0">
                            {u.photo ? (
                              <img src={resolveAssetUrl(u.photo)} alt="" className="w-full h-full object-cover" />
                            ) : (
                              u.prenom?.[0] || 'U'
                            )}
                          </div>
                          <div>
                            <span className="font-bold text-slate-900 block">
                              {u.prenom} {u.nom} {isSelf && <span className="text-[10px] text-brand-600">(Vous)</span>}
                            </span>
                            <span className="text-[11px] text-slate-500 block">{u.email}</span>
                            {u.organisateur?.nom_structure && (
                              <span className="text-[10px] font-semibold text-indigo-700">
                                Agence : {u.organisateur.nom_structure}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <select
                          disabled={isSelf}
                          value={u.role}
                          onChange={(e) => handleRoleChange(u, e.target.value)}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-xs disabled:bg-slate-100 disabled:text-slate-400"
                        >
                          <option value="utilisateur">Client</option>
                          <option value="organisateur">Organisateur</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>

                      <td className="py-3.5 px-4 space-y-1">
                        <div className="flex flex-wrap gap-1">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            u.statut === 'actif' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                          }`}>
                            {u.statut === 'actif' ? 'Actif' : 'Suspendu'}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            u.email_verified ? 'bg-sky-100 text-sky-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {u.email_verified ? 'Email vérifié' : 'Non vérifié'}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-slate-500">
                        <div>{u._count?.reservations || 0} réservation(s)</div>
                        <div>{u._count?.avis || 0} avis</div>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {!u.email_verified && (
                            <button
                              onClick={() => handleVerifyEmail(u)}
                              title="Valider l'email manuellement"
                              className="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 transition"
                            >
                              <MailCheck className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {!isSelf && (
                            <>
                              <button
                                onClick={() => handleToggleUserStatus(u)}
                                title={u.statut === 'actif' ? 'Suspendre le compte' : 'Réactiver le compte'}
                                className={`p-2 rounded-xl transition ${
                                  u.statut === 'actif'
                                    ? 'bg-amber-50 hover:bg-amber-100 text-amber-700'
                                    : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                                }`}
                              >
                                {u.statut === 'actif' ? <Ban className="w-3.5 h-3.5" /> : <CheckCircle className="w-3.5 h-3.5" />}
                              </button>

                              <button
                                onClick={() => handleDeleteUser(u)}
                                title="Supprimer définitivement"
                                className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 transition"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          ONGLET 3 : EXCURSIONS (TOUS ORGANISATEURS)
         ═══════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'excursions' && (
        <section className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2 text-xs">
              {[
                { key: 'tous', label: `Toutes (${stats.totalExcursions})` },
                { key: 'actif', label: `Actives (${stats.activeExcursionsCount})` },
                { key: 'termine', label: `Terminées (${stats.completedExcursionsCount})` },
                { key: 'annule', label: `Annulées (${stats.cancelledExcursionsCount})` }
              ].map((f) => (
                <button
                  key={f.key}
                  onClick={() => setExcStatusFilter(f.key)}
                  className={`px-3 py-1.5 rounded-lg font-bold transition ${
                    excStatusFilter === f.key ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <button
              onClick={openCreateExcModal}
              className="inline-flex items-center gap-1.5 bg-brand-600 hover:bg-brand-500 text-white font-bold text-xs px-4 py-2 rounded-xl transition"
            >
              <Plus className="w-3.5 h-3.5" /> Créer une excursion
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-100">
                <tr>
                  <th className="py-3 px-4">Excursion</th>
                  <th className="py-3 px-4">Organisateur</th>
                  <th className="py-3 px-4">Date &amp; Inscrits</th>
                  <th className="py-3 px-4">Tarif &amp; Statut</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredExcursions.map((exc) => {
                  const inscrits = exc.reservations
                    ?.filter((r) => r.statut === 'confirmée' || r.statut === 'terminée')
                    .reduce((sum, r) => sum + r.nb_places, 0) || 0;

                  return (
                    <tr key={exc.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl overflow-hidden bg-slate-100 shrink-0">
                            <img
                              src={resolveAssetUrl(exc.photo) || getExcursionFallbackPhoto(exc.type)}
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
                            <span className="text-[11px] text-slate-400">{exc.lieu} · {exc.type}</span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-slate-700 font-medium">
                        {exc.organisateur?.nom_structure || '—'}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-800">
                          {new Date(exc.date_excursion).toLocaleDateString('fr-FR')} à {exc.heure_debut}
                        </div>
                        <button
                          onClick={() => setParticipantsExc(exc)}
                          className="text-[11px] text-indigo-700 font-bold hover:underline"
                        >
                          {inscrits} / {exc.nb_places_total} inscrit(s)
                        </button>
                      </td>

                      <td className="py-3.5 px-4 space-y-1">
                        <div className="font-bold text-slate-900">{exc.prix.toLocaleString('fr-FR')} FCFA</div>
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          exc.statut === 'actif' ? 'bg-emerald-100 text-emerald-800' :
                          exc.statut === 'termine' ? 'bg-indigo-100 text-indigo-800' : 'bg-red-100 text-red-800'
                        }`}>
                          {exc.statut === 'actif' ? 'Active' : exc.statut === 'termine' ? 'Terminée' : 'Annulée'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => openEditExcModal(exc)}
                            title="Modifier l'excursion"
                            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>

                          {exc.statut === 'actif' && (
                            <>
                              <button
                                onClick={() => handleCompleteExc(exc)}
                                title="Marquer comme terminée"
                                className="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 transition"
                              >
                                <CheckCheck className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleCancelExc(exc)}
                                title="Annuler et notifier les participants"
                                className="p-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 transition"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}

                          <button
                            onClick={() => handleDeleteExc(exc)}
                            title="Supprimer définitivement"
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
        </section>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          ONGLET 4 : RÉSERVATIONS (TOUS CLIENTS)
         ═══════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'reservations' && (
        <section className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap gap-2">
              {[
                { key: 'tous', label: `Toutes (${stats.totalReservations})` },
                { key: 'confirmée', label: `Confirmées (${stats.confirmedReservationsCount})` },
                { key: 'terminée', label: `Terminées (${stats.completedReservationsCount})` },
                { key: 'annulée', label: `Annulées (${stats.cancelledReservationsCount})` }
              ].map((f) => (
                <button
                  key={f.key}
                  onClick={() => setResStatusFilter(f.key)}
                  className={`px-3 py-1.5 rounded-lg font-bold transition ${
                    resStatusFilter === f.key ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold px-3.5 py-2 rounded-xl shadow-xs transition"
            >
              <QrCode className="w-4 h-4" /> Scanner un billet (QR)
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-100">
                <tr>
                  <th className="py-3 px-4">Réf &amp; Client</th>
                  <th className="py-3 px-4">Excursion</th>
                  <th className="py-3 px-4">Places &amp; Montant</th>
                  <th className="py-3 px-4">Statut</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredReservations.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3.5 px-4">
                      <span className="font-bold text-slate-900 block">
                        #{r.id} · {r.utilisateur?.prenom} {r.utilisateur?.nom}
                      </span>
                      <span className="text-[11px] text-slate-400">{r.utilisateur?.email}</span>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="font-bold text-slate-800 block">{r.excursion?.titre}</span>
                      <span className="text-[11px] text-slate-400">
                        {r.excursion?.organisateur?.nom_structure} · {new Date(r.created_at).toLocaleDateString('fr-FR')}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 space-y-1">
                      <span className="font-bold text-slate-900 block">{r.nb_places} place(s)</span>
                      <span className="text-[11px] font-bold text-emerald-700 block">
                        {r.montant_total.toLocaleString('fr-FR')} FCFA
                      </span>
                      <span className={`inline-block text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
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
                      {r.reference_transaction && (
                        <span className="block text-[10px] font-mono text-slate-400">{r.reference_transaction}</span>
                      )}
                      {Array.isArray(r.billets) && r.billets.length > 0 && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                          <QrCode className="w-3 h-3 text-brand-600" />
                          {r.billets.filter((b) => b.statut === 'utilisé').length}/{r.billets.length} scanné(s)
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <select
                        value={r.statut}
                        onChange={(e) => handleReservationStatus(r, e.target.value)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-xs"
                      >
                        <option value="confirmée">Confirmée</option>
                        <option value="terminée">Terminée</option>
                        <option value="annulée">Annulée</option>
                      </select>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          to={`/confirmation-paiement/${r.id}`}
                          title="Voir le reçu et les billets QR"
                          className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                        </Link>
                        <button
                          onClick={() => handleDownloadInvoice(r.id)}
                          disabled={pdfLoadingId === r.id}
                          title="Télécharger la facture & billets PDF"
                          className="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 transition disabled:opacity-50"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteReservation(r)}
                          title="Supprimer cette réservation"
                          className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          ONGLET 5 : MODÉRATION DES AVIS
         ═══════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'avis' && (
        <section className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="p-6 border-b border-slate-100">
            <h2 className="text-lg font-bold text-slate-900">Avis publiés ({avis.length})</h2>
            <p className="text-xs text-slate-500">Modérez les commentaires ; toute suppression recalcule automatiquement la note moyenne de l’organisateur.</p>
          </div>

          {avis.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-400">Aucun avis publié pour le moment.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {avis.map((a) => (
                <div key={a.id} className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-slate-50/70">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-slate-900">
                        {a.utilisateur?.prenom} {a.utilisateur?.nom}
                      </span>
                      <span className="text-slate-400">•</span>
                      <span className="text-brand-700 font-semibold">{a.excursion?.titre}</span>
                      <span className="text-slate-400">({a.organisateur?.nom_structure})</span>
                    </div>

                    <div className="flex items-center gap-0.5 text-amber-400">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} className={`w-3.5 h-3.5 ${i < a.note ? 'fill-amber-400 text-amber-400' : 'text-slate-200'}`} />
                      ))}
                      <span className="text-[11px] text-slate-400 ml-2">
                        {new Date(a.created_at).toLocaleDateString('fr-FR')}
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-600">{a.commentaire}</p>
                  </div>

                  <button
                    onClick={() => handleDeleteAvis(a)}
                    className="shrink-0 inline-flex items-center gap-1 text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 px-3 py-2 rounded-xl transition self-start"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Supprimer
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          MODALE CRÉATION DE COMPTE
         ═══════════════════════════════════════════════════════════════════════ */}
      {userModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900">Créer un compte</h3>
              <button onClick={() => setUserModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Type de compte *</label>
                <select
                  value={userForm.role}
                  onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-200"
                >
                  <option value="utilisateur">Client</option>
                  <option value="organisateur">Organisateur</option>
                  <option value="admin">Administrateur</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nom *</label>
                  <input required value={userForm.nom} onChange={(e) => setUserForm({ ...userForm, nom: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Prénom *</label>
                  <input required value={userForm.prenom} onChange={(e) => setUserForm({ ...userForm, prenom: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200" />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Email *</label>
                <input type="email" required value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-200" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Mot de passe *</label>
                  <div className="relative">
                    <input
                      type={showUserPassword ? 'text' : 'password'}
                      required
                      value={userForm.mot_de_passe}
                      onChange={(e) => setUserForm({ ...userForm, mot_de_passe: e.target.value })}
                      className="w-full p-2.5 pr-10 rounded-xl border border-slate-200"
                    />
                    <button
                      type="button"
                      onClick={() => setShowUserPassword((prev) => !prev)}
                      aria-label={showUserPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 transition"
                    >
                      {showUserPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Téléphone</label>
                  <input value={userForm.telephone} onChange={(e) => setUserForm({ ...userForm, telephone: e.target.value })}
                    placeholder="+241 077 12 34 56"
                    className="w-full p-2.5 rounded-xl border border-slate-200" />
                </div>
              </div>

              {userForm.role === 'organisateur' && (
                <>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Nom de la structure *</label>
                    <input required value={userForm.nom_structure} onChange={(e) => setUserForm({ ...userForm, nom_structure: e.target.value })}
                      className="w-full p-2.5 rounded-xl border border-slate-200" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Description</label>
                    <textarea rows={2} value={userForm.description} onChange={(e) => setUserForm({ ...userForm, description: e.target.value })}
                      className="w-full p-2.5 rounded-xl border border-slate-200" />
                  </div>
                </>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setUserModalOpen(false)} className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold">
                  Annuler
                </button>
                <button type="submit" disabled={userFormLoading} className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold">
                  {userFormLoading ? 'Création...' : 'Créer le compte'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          MODALE CRÉATION / ÉDITION EXCURSION
         ═══════════════════════════════════════════════════════════════════════ */}
      {excModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-2xl space-y-4 my-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900">
                {editingExc ? "Modifier l'excursion" : 'Créer une excursion'}
              </h3>
              <button onClick={() => setExcModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleExcSubmit} className="space-y-3 text-xs">
              {!editingExc && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Organisateur *</label>
                  <select
                    required
                    value={excForm.organisateur_id}
                    onChange={(e) => setExcForm({ ...excForm, organisateur_id: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200"
                  >
                    <option value="">-- Choisir un organisateur --</option>
                    {organisateurs.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.nom_structure} ({o.utilisateur?.prenom} {o.utilisateur?.nom})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">Titre *</label>
                <input required value={excForm.titre} onChange={(e) => setExcForm({ ...excForm, titre: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-200" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Type *</label>
                  <select value={excForm.type} onChange={(e) => setExcForm({ ...excForm, type: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200">
                    <option value="randonnee">Randonnée</option>
                    <option value="visite">Visite touristique</option>
                    <option value="picnic">Pique-nique</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Difficulté *</label>
                  <select value={excForm.difficulte} onChange={(e) => setExcForm({ ...excForm, difficulte: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200">
                    <option value="facile">Facile</option>
                    <option value="moyen">Moyen</option>
                    <option value="difficile">Difficile</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Lieu *</label>
                  <input required value={excForm.lieu} onChange={(e) => setExcForm({ ...excForm, lieu: e.target.value })}
                    placeholder="Ex : Libreville, Akanda, Pointe-Denis"
                    className="w-full p-2.5 rounded-xl border border-slate-200" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Date *</label>
                  <input type="date" required value={excForm.date} onChange={(e) => setExcForm({ ...excForm, date: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Limite annulation</label>
                  <input type="date" value={excForm.date_limite_annulation} onChange={(e) => setExcForm({ ...excForm, date_limite_annulation: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Heure</label>
                  <input type="time" value={excForm.heure} onChange={(e) => setExcForm({ ...excForm, heure: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Places *</label>
                  <input type="number" min="1" required value={excForm.nb_places} onChange={(e) => setExcForm({ ...excForm, nb_places: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Prix (FCFA) *</label>
                  <input type="number" min="0" required value={excForm.prix} onChange={(e) => setExcForm({ ...excForm, prix: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200" />
                </div>
              </div>

              {/* Détails pratiques avant réservation */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5">
                <span className="block text-[11px] font-extrabold uppercase tracking-wider text-brand-700">
                  Détails pratiques (visibles avant réservation)
                </span>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Point de rendez-vous exact</label>
                  <input
                    value={excForm.point_rendez_vous}
                    onChange={(e) => setExcForm({ ...excForm, point_rendez_vous: e.target.value })}
                    placeholder="Ex : Port-Môle, Bord de Mer de Libreville (15 min avant)"
                    className="w-full p-2.5 rounded-xl border border-slate-200 bg-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Inclus dans le tarif</label>
                  <div className="grid grid-cols-3 gap-2">
                    <label className={`flex items-center justify-center gap-1.5 p-2 rounded-xl border cursor-pointer font-bold ${
                      excForm.inclus_transport ? 'bg-emerald-50 border-emerald-400 text-emerald-800' : 'bg-white border-slate-200 text-slate-600'
                    }`}>
                      <input type="checkbox" checked={excForm.inclus_transport} onChange={(e) => setExcForm({ ...excForm, inclus_transport: e.target.checked })} className="accent-emerald-600" />
                      <span className="inline-flex items-center gap-1">
                        <Bus className="w-3.5 h-3.5 shrink-0" />
                        Transport
                      </span>
                    </label>
                    <label className={`flex items-center justify-center gap-1.5 p-2 rounded-xl border cursor-pointer font-bold ${
                      excForm.inclus_repas ? 'bg-amber-50 border-amber-400 text-amber-900' : 'bg-white border-slate-200 text-slate-600'
                    }`}>
                      <input type="checkbox" checked={excForm.inclus_repas} onChange={(e) => setExcForm({ ...excForm, inclus_repas: e.target.checked })} className="accent-amber-600" />
                      <span className="inline-flex items-center gap-1">
                        <Utensils className="w-3.5 h-3.5 shrink-0" />
                        Repas
                      </span>
                    </label>
                    <label className={`flex items-center justify-center gap-1.5 p-2 rounded-xl border cursor-pointer font-bold ${
                      excForm.inclus_equipement ? 'bg-sky-50 border-sky-400 text-sky-900' : 'bg-white border-slate-200 text-slate-600'
                    }`}>
                      <input type="checkbox" checked={excForm.inclus_equipement} onChange={(e) => setExcForm({ ...excForm, inclus_equipement: e.target.checked })} className="accent-sky-600" />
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
                    value={excForm.autres_inclus}
                    onChange={(e) => setExcForm({ ...excForm, autres_inclus: e.target.value })}
                    placeholder="Ex : Guide certifié, Eau minérale, Photos souvenirs"
                    className="w-full p-2.5 rounded-xl border border-slate-200 bg-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Conditions d&apos;annulation détaillées</label>
                  <textarea
                    rows={2}
                    value={excForm.conditions_annulation}
                    onChange={(e) => setExcForm({ ...excForm, conditions_annulation: e.target.value })}
                    placeholder="Ex : Annulation gratuite jusqu’à 48h avant le départ."
                    className="w-full p-2.5 rounded-xl border border-slate-200 bg-white resize-none"
                  />
                </div>
              </div>

              {/* Photo depuis galerie */}
              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700">Photo (depuis la galerie)</label>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="h-28 rounded-xl border-2 border-dashed border-slate-200 hover:border-brand-400 bg-slate-50 cursor-pointer overflow-hidden flex items-center justify-center relative group"
                >
                  {excPhotoPreview ? (
                    <>
                      <img src={excPhotoPreview} alt="" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-1 text-white font-bold">
                        <Camera className="w-4 h-4" /> Changer
                      </div>
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-slate-400 font-semibold">
                      <Upload className="w-4 h-4" /> Choisir une photo
                    </span>
                  )}
                </div>
                <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleExcPhotoSelect} />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Description *</label>
                <textarea rows={3} required value={excForm.description} onChange={(e) => setExcForm({ ...excForm, description: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-200" />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setExcModalOpen(false)} className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold">
                  Annuler
                </button>
                <button type="submit" disabled={excFormLoading} className="px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold">
                  {excFormLoading ? 'Enregistrement...' : editingExc ? 'Enregistrer' : 'Publier'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          MODALE PARTICIPANTS D'UNE EXCURSION
         ═══════════════════════════════════════════════════════════════════════ */}
      {participantsExc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Participants inscrits</h3>
                <p className="text-xs text-slate-500">{participantsExc.titre}</p>
              </div>
              <button onClick={() => setParticipantsExc(null)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 text-xs">
              {participantsExc.reservations?.length === 0 ? (
                <div className="py-8 text-center text-slate-400">Aucun participant pour le moment.</div>
              ) : (
                participantsExc.reservations?.map((r) => (
                  <div key={r.id} className="py-3 space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <span className="font-bold text-slate-800 block">{r.utilisateur?.prenom} {r.utilisateur?.nom}</span>
                        <span className="text-[11px] text-slate-400">{r.utilisateur?.email}</span>
                      </div>
                      <div className="text-right">
                        <span className="font-bold text-slate-900 block">{r.nb_places} place(s)</span>
                        <span className="text-[10px] text-emerald-600 font-semibold">
                          {r.montant_total.toLocaleString('fr-FR')} FCFA · {r.statut}
                        </span>
                      </div>
                    </div>

                    {Array.isArray(r.billets) && r.billets.length > 0 && (
                      <div className="space-y-1.5 pl-2">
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

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setParticipantsExc(null);
                  setScannerOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl"
              >
                <QrCode className="w-3.5 h-3.5" />
                Ouvrir le scanner caméra
              </button>
              <button onClick={() => setParticipantsExc(null)} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl">
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODALE SCANNER QR CODE ADMINISTRATEUR (SF-31) */}
      <TicketScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onTicketScanned={() => loadDashboard(true)}
      />
    </div>
  );
}
