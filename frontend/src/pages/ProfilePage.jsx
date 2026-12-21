import React, { useState, useEffect, useRef } from 'react';
import {
  User, Phone, Lock, Building, CheckCircle2, AlertCircle,
  Camera, Trash2, Upload, Eye, EyeOff, Save, RefreshCw, FileImage
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getProfileApi, updateProfileApi, resolveAssetUrl } from '../services/api';

export default function ProfilePage() {
  const { user, updateUser, isOrganizer } = useAuth();

  // --- États du formulaire ---
  const [formData, setFormData] = useState({
    nom: '',
    prenom: '',
    telephone: '',
    mot_de_passe: '',
    nom_structure: '',
    description: ''
  });

  // --- Photo ---
  const [photoFile, setPhotoFile] = useState(null);       // Fichier brut sélectionné
  const [photoPreview, setPhotoPreview] = useState('');   // URL de prévisualisation locale (blob)
  const [currentPhoto, setCurrentPhoto] = useState('');   // URL/chemin enregistré côté serveur
  const [avatarError, setAvatarError] = useState(false);

  // --- UI states ---
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fetchLoading, setFetchLoading] = useState(true);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const fileInputRef = useRef(null);

  // --- Chargement du profil depuis l'API ---
  useEffect(() => {
    const loadProfile = async () => {
      try {
        setFetchLoading(true);
        const data = await getProfileApi();
        setFormData({
          nom: data.nom || '',
          prenom: data.prenom || '',
          telephone: data.telephone || '',
          mot_de_passe: '',
          nom_structure: data.organisateur?.nom_structure || '',
          description: data.organisateur?.description || ''
        });
        setCurrentPhoto(data.photo || '');
        setAvatarError(false);
        if (data && data.id) {
          updateUser(data);
        }
      } catch (err) {
        // Si erreur, utilise les données du contexte local
        if (user) {
          setFormData({
            nom: user.nom || '',
            prenom: user.prenom || '',
            telephone: user.telephone || '',
            mot_de_passe: '',
            nom_structure: user.organisateur?.nom_structure || '',
            description: user.organisateur?.description || ''
          });
          setCurrentPhoto(user.photo || '');
        }
      } finally {
        setFetchLoading(false);
      }
    };
    loadProfile();
  }, []);

  // --- Sélection d'un fichier image depuis la galerie ---
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Vérification du type
    if (!file.type.startsWith('image/')) {
      setError('Seules les images sont acceptées (jpg, png, webp...).');
      return;
    }

    // Vérification de la taille (5 Mo max)
    if (file.size > 5 * 1024 * 1024) {
      setError('La photo ne doit pas dépasser 5 Mo.');
      return;
    }

    setError('');
    setAvatarError(false);
    setPhotoFile(file);

    // Créer une URL de prévisualisation locale
    const objectUrl = URL.createObjectURL(file);
    setPhotoPreview(objectUrl);
  };

  // --- Supprimer la photo choisie (retour à la photo actuelle ou vide) ---
  const handleRemoveSelectedPhoto = () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(null);
    setPhotoPreview('');
    // Vider le champ file pour permettre de re-sélectionner le même fichier
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // --- Source de l'avatar à afficher (priorité : preview > photo serveur > initiale) ---
  const avatarSrc = photoPreview || currentPhoto || '';
  const avatarInitiale = formData.prenom?.[0]?.toUpperCase() || user?.prenom?.[0]?.toUpperCase() || 'U';

  // Résoudre l'URL complète si c'est un chemin relatif (/uploads/...)
  const getPhotoUrl = (src) => resolveAssetUrl(src);

  // --- Soumission du formulaire ---
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      let res;

      if (photoFile) {
        // === Envoi avec photo (FormData multipart) ===
        const fd = new FormData();
        fd.append('nom', formData.nom);
        fd.append('prenom', formData.prenom);
        fd.append('telephone', formData.telephone);
        if (formData.mot_de_passe) fd.append('mot_de_passe', formData.mot_de_passe);
        if (isOrganizer) {
          fd.append('nom_structure', formData.nom_structure);
          fd.append('description', formData.description);
        }
        fd.append('photo', photoFile);  // Le fichier lui-même
        res = await updateProfileApi(fd);
      } else {
        // === Envoi sans photo (JSON) ===
        const payload = {
          nom: formData.nom,
          prenom: formData.prenom,
          telephone: formData.telephone,
        };
        if (formData.mot_de_passe) payload.mot_de_passe = formData.mot_de_passe;
        if (isOrganizer) {
          payload.nom_structure = formData.nom_structure;
          payload.description = formData.description;
        }
        res = await updateProfileApi(payload);
      }

      // Mettre à jour le contexte utilisateur
      updateUser(res.user);
      setCurrentPhoto(res.user.photo || '');
      setAvatarError(false);

      // Nettoyage de la preview blob
      if (photoPreview) URL.revokeObjectURL(photoPreview);
      setPhotoFile(null);
      setPhotoPreview('');
      if (fileInputRef.current) fileInputRef.current.value = '';

      setFormData(prev => ({ ...prev, mot_de_passe: '' }));
      setSuccess('Profil mis à jour avec succès !');

    } catch (err) {
      setError(err.message || 'Erreur lors de la mise à jour du profil.');
    } finally {
      setLoading(false);
    }
  };

  if (fetchLoading) {
    return (
      <div className="py-24 text-center">
        <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-xs text-slate-500">Chargement de votre profil...</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-10 pb-20">
      <form onSubmit={handleSubmit}>
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xl overflow-hidden">

          {/* ===== SECTION PHOTO ===== */}
          <div className="relative bg-gradient-to-r from-brand-700 to-brand-500 px-8 pt-10 pb-20">
            <h1 className="text-xl font-extrabold text-white tracking-tight">Mon Profil</h1>
            <p className="text-xs text-brand-200 mt-0.5">
              {isOrganizer ? 'Compte Organisateur' : 'Compte Client'} · {user?.email}
            </p>
          </div>

          {/* Avatar centré qui chevauche le bandeau */}
          <div className="relative px-8 pb-6">
            <div className="flex flex-col sm:flex-row items-center sm:items-end gap-5 -mt-14">

              {/* Avatar + bouton caméra */}
              <div className="relative shrink-0 group">
                <div className="w-28 h-28 rounded-2xl bg-brand-100 ring-4 ring-white shadow-xl overflow-hidden flex items-center justify-center">
                  {avatarSrc && !avatarError ? (
                    <img
                      src={getPhotoUrl(avatarSrc)}
                      alt="Photo de profil"
                      onError={() => setAvatarError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-5xl font-black text-brand-600 select-none">
                      {avatarInitiale}
                    </span>
                  )}
                </div>

                {/* Bouton overlay "choisir" */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute inset-0 rounded-2xl bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1 cursor-pointer"
                  title="Choisir une photo depuis votre galerie"
                >
                  <Camera className="w-6 h-6 text-white" />
                  <span className="text-white text-[10px] font-bold">Modifier</span>
                </button>

                {/* Badge "nouveau" si fichier sélectionné */}
                {photoFile && (
                  <div className="absolute -top-2 -right-2 bg-brand-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full shadow ring-2 ring-white">
                    Nouveau
                  </div>
                )}
              </div>

              {/* Infos rapides + actions photo */}
              <div className="flex-1 text-center sm:text-left space-y-1 sm:pb-2">
                <p className="font-extrabold text-lg text-slate-900">
                  {formData.prenom || user?.prenom} {formData.nom || user?.nom}
                </p>
                {isOrganizer && formData.nom_structure && (
                  <p className="text-xs text-brand-700 font-semibold">{formData.nom_structure}</p>
                )}

                <div className="flex flex-wrap justify-center sm:justify-start gap-2 pt-1">
                  {/* Bouton principal : sélectionner depuis la galerie */}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 text-xs bg-brand-50 hover:bg-brand-100 text-brand-700 font-bold px-3 py-1.5 rounded-xl transition border border-brand-200"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Choisir une photo
                  </button>

                  {/* Bouton supprimer la sélection */}
                  {photoFile && (
                    <button
                      type="button"
                      onClick={handleRemoveSelectedPhoto}
                      className="inline-flex items-center gap-1 text-xs text-red-600 hover:text-red-700 font-semibold px-2.5 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 transition border border-red-200"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Annuler
                    </button>
                  )}
                </div>

                {/* Nom du fichier choisi */}
                {photoFile && (
                  <p className="text-[11px] text-slate-500 flex items-center gap-1.5 max-w-xs">
                    <FileImage className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                    <span className="truncate">{photoFile.name} ({(photoFile.size / 1024).toFixed(0)} Ko)</span>
                  </p>
                )}
              </div>
            </div>

            {/* Input file caché — accepte uniquement les images */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>

          {/* ===== SECTION FORMULAIRE ===== */}
          <div className="px-8 pb-8 space-y-5 border-t border-slate-100">

            {/* Messages globaux */}
            {error && (
              <div className="p-3 bg-red-50 text-red-700 rounded-xl text-xs font-semibold flex items-center gap-2 mt-5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {success && (
              <div className="p-3 bg-emerald-50 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-2 mt-5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{success}</span>
              </div>
            )}

            <div className="pt-5 space-y-5 text-xs">

              {/* Nom / Prénom */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1.5">Nom *</label>
                  <input
                    type="text"
                    required
                    value={formData.nom}
                    onChange={(e) => setFormData({ ...formData, nom: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500 focus:border-transparent text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1.5">Prénom *</label>
                  <input
                    type="text"
                    required
                    value={formData.prenom}
                    onChange={(e) => setFormData({ ...formData, prenom: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500 focus:border-transparent text-sm"
                  />
                </div>
              </div>

              {/* Téléphone */}
              <div>
                <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1.5">Téléphone</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                  <input
                    type="tel"
                    value={formData.telephone}
                    onChange={(e) => setFormData({ ...formData, telephone: e.target.value })}
                    placeholder="+241 077 12 34 56"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500 focus:border-transparent text-sm"
                  />
                </div>
              </div>

              {/* Nouveau mot de passe (optionnel) */}
              <div>
                <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                  Nouveau mot de passe <span className="text-slate-400 font-normal normal-case">(laisser vide si inchangé)</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={formData.mot_de_passe}
                    onChange={(e) => setFormData({ ...formData, mot_de_passe: e.target.value })}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500 focus:border-transparent text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Champs supplémentaires pour l'organisateur */}
              {isOrganizer && (
                <div className="pt-4 border-t border-slate-100 space-y-4">
                  <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                    <Building className="w-4 h-4 text-brand-600" />
                    Informations de votre structure
                  </h3>

                  <div>
                    <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                      Nom de la structure / Agence *
                    </label>
                    <input
                      type="text"
                      value={formData.nom_structure}
                      onChange={(e) => setFormData({ ...formData, nom_structure: e.target.value })}
                      className="w-full p-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500 focus:border-transparent text-sm"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                      Description & spécialités
                    </label>
                    <textarea
                      rows={3}
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Présentez vos activités, certifications, zones géographiques couverte..."
                      className="w-full p-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500 focus:border-transparent text-sm resize-none"
                    />
                  </div>
                </div>
              )}

              {/* Bouton Enregistrer */}
              <div className="pt-4 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    handleRemoveSelectedPhoto();
                    setSuccess('');
                    setError('');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Réinitialiser
                </button>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-2 bg-brand-600 hover:bg-brand-500 text-white font-bold py-2.5 px-6 rounded-xl shadow-md shadow-brand-600/20 transition disabled:opacity-60 text-xs sm:text-sm"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Enregistrement...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      Enregistrer les modifications
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
