export const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const API_BASE = `${API_ORIGIN}/api`;

export const resolveAssetUrl = (src) => {
  if (!src) return '';
  if (src.startsWith('http') || src.startsWith('blob:') || src.startsWith('data:')) return src;
  return `${API_ORIGIN}${src}`;
};

export const getExcursionFallbackPhoto = (type) => {
  switch (type) {
    case 'picnic':
      return '/banner-pointe-hd.jpg';
    case 'visite':
      return '/banner.jpg';
    case 'randonnee':
    default:
      return '/hero-banner.jpg';
  }
};

export const getAuthToken = () => {
  return localStorage.getItem('token') || '';
};

export const apiFetch = async (endpoint, options = {}) => {
  const token = getAuthToken();
  const headers = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers
  };

  // If body is FormData, don't set Content-Type header (browser sets boundary)
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.erreur || data.message || `Erreur ${response.status}`);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
};

// Excursion APIs
export const fetchExcursions = (filters = {}) => {
  const query = new URLSearchParams();
  if (filters.type && filters.type !== 'tous') query.append('type', filters.type);
  if (filters.lieu) query.append('lieu', filters.lieu);
  if (filters.difficulte && filters.difficulte !== 'tous') query.append('difficulte', filters.difficulte);
  if (filters.date) query.append('date', filters.date);

  return apiFetch(`/excursions/recherche?${query.toString()}`);
};

export const fetchExcursionById = (slug) => apiFetch(`/excursions/${encodeURIComponent(slug)}`);

export const createExcursion = (data) => {
  if (data instanceof FormData) {
    return apiFetch('/organisateur/excursions', { method: 'POST', body: data });
  }
  return apiFetch('/organisateur/excursions', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const updateExcursion = (id, data) => {
  if (data instanceof FormData) {
    return apiFetch(`/organisateur/excursions/${id}`, { method: 'PUT', body: data });
  }
  return apiFetch(`/organisateur/excursions/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  });
};

export const cancelExcursion = (id) => {
  return apiFetch(`/organisateur/excursions/${id}/annuler`, {
    method: 'PATCH'
  });
};

export const completeExcursionApi = (id) => {
  return apiFetch(`/organisateur/excursions/${id}/terminer`, {
    method: 'PATCH'
  });
};

export const sendExcursionReminderApi = (id) => {
  return apiFetch(`/organisateur/excursions/${id}/rappel`, {
    method: 'POST'
  });
};

export const fetchOrganizerDashboard = () => apiFetch('/organisateur/dashboard');
export const fetchOrganizerProfile = (slug) => apiFetch(`/organisateurs/${encodeURIComponent(slug)}`);

// Reservation APIs
export const createReservation = (data) => {
  return apiFetch('/reservations', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const payReservationApi = (id, data) => {
  return apiFetch(`/reservations/${id}/payer`, {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const fetchReservationById = (id) => apiFetch(`/reservations/${id}`);
export const fetchMyReservations = () => apiFetch('/reservations/mes-reservations');

export const resendReservationEmailApi = (id) =>
  apiFetch(`/reservations/${id}/renvoyer-email`, { method: 'POST' });

// SF-31: Vérification et scan QR des billets individuels
export const verifyTicketApi = (code) =>
  apiFetch(`/reservations/billets/${encodeURIComponent(code)}/verifier`);

export const scanTicketApi = (code) =>
  apiFetch('/reservations/billets/scanner', {
    method: 'POST',
    body: JSON.stringify({ code })
  });

export const downloadReservationInvoicePdf = async (id) => {
  const token = getAuthToken();
  const response = await fetch(`${API_BASE}/reservations/${id}/facture-pdf`, {
    method: 'GET',
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.erreur || `Impossible de télécharger la facture (${response.status})`);
  }

  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Facture_Delta-Events_${id}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => window.URL.revokeObjectURL(url), 1000);
};

export const cancelReservation = (id) => {
  return apiFetch(`/reservations/${id}/annuler`, {
    method: 'PATCH'
  });
};

// Review APIs
export const submitReview = (data) => {
  return apiFetch('/avis', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const fetchReviewsByExcursion = (slug) => apiFetch(`/avis/excursion/${encodeURIComponent(slug)}`);

// Notification APIs
export const fetchNotifications = () => apiFetch('/notifications');
export const markNotificationRead = (id) => apiFetch(`/notifications/${id}/lu`, { method: 'PATCH' });
export const markAllNotificationsRead = () => apiFetch('/notifications/toutes/lu', { method: 'PATCH' });

// Auth APIs
export const loginApi = (credentials) => {
  return apiFetch('/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials)
  });
};

export const registerUserApi = (data) => {
  return apiFetch('/auth/register/utilisateur', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const registerOrganizerApi = (data) => {
  return apiFetch('/auth/register/organisateur', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const verifyEmailApi = (token) => {
  return apiFetch(`/auth/verify-email/${encodeURIComponent(token)}`);
};

export const verifyEmailCodeApi = ({ email, code }) => {
  return apiFetch('/auth/verify-email-code', {
    method: 'POST',
    body: JSON.stringify({ email, code })
  });
};

export const resendVerificationApi = (email) => {
  return apiFetch('/auth/resend-verification', {
    method: 'POST',
    body: JSON.stringify({ email })
  });
};

export const resetPasswordApi = (email) => {
  return apiFetch('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ email })
  });
};

export const confirmResetPasswordApi = (data) => {
  return apiFetch('/auth/reset-password/confirm', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const getProfileApi = () => apiFetch('/auth/profile');

/**
 * Met à jour le profil utilisateur.
 * Si `data` est un FormData (upload de photo), on l'envoie tel quel.
 * Sinon on envoie en JSON.
 */
export const updateProfileApi = (data) => {
  if (data instanceof FormData) {
    return apiFetch('/auth/profile', {
      method: 'PUT',
      body: data
      // Ne pas mettre Content-Type : le navigateur le définit avec le boundary
    });
  }
  return apiFetch('/auth/profile', {
    method: 'PUT',
    body: JSON.stringify(data)
  });
};

// Admin APIs (gestion complète clients + organisateurs)
export const fetchAdminDashboardApi = () => apiFetch('/admin/dashboard');

export const adminCreateUserApi = (data) =>
  apiFetch('/admin/utilisateurs', { method: 'POST', body: JSON.stringify(data) });

export const adminToggleUserStatusApi = (id, statut) =>
  apiFetch(`/admin/utilisateurs/${id}/statut`, { method: 'PATCH', body: JSON.stringify({ statut }) });

export const adminUpdateUserRoleApi = (id, role, nom_structure) =>
  apiFetch(`/admin/utilisateurs/${id}/role`, { method: 'PATCH', body: JSON.stringify({ role, nom_structure }) });

export const adminVerifyUserEmailApi = (id) =>
  apiFetch(`/admin/utilisateurs/${id}/verifier`, { method: 'PATCH' });

export const adminDeleteUserApi = (id) =>
  apiFetch(`/admin/utilisateurs/${id}`, { method: 'DELETE' });

export const adminCreateExcursionApi = (data) =>
  apiFetch('/admin/excursions', {
    method: 'POST',
    body: data instanceof FormData ? data : JSON.stringify(data)
  });

export const adminUpdateExcursionApi = (id, data) =>
  apiFetch(`/admin/excursions/${id}`, {
    method: 'PUT',
    body: data instanceof FormData ? data : JSON.stringify(data)
  });

export const adminCancelExcursionApi = (id) =>
  apiFetch(`/admin/excursions/${id}/annuler`, { method: 'PATCH' });

export const adminCompleteExcursionApi = (id) =>
  apiFetch(`/admin/excursions/${id}/terminer`, { method: 'PATCH' });

export const adminDeleteExcursionApi = (id) =>
  apiFetch(`/admin/excursions/${id}`, { method: 'DELETE' });

export const adminUpdateReservationStatusApi = (id, statut) =>
  apiFetch(`/admin/reservations/${id}/statut`, { method: 'PATCH', body: JSON.stringify({ statut }) });

export const adminDeleteReservationApi = (id) =>
  apiFetch(`/admin/reservations/${id}`, { method: 'DELETE' });

export const adminDeleteAvisApi = (id) =>
  apiFetch(`/admin/avis/${id}`, { method: 'DELETE' });

export const adminBroadcastNotificationApi = (data) =>
  apiFetch('/admin/notifications/broadcast', { method: 'POST', body: JSON.stringify(data) });

// Contact public
export const sendContactMessageApi = (data) =>
  apiFetch('/contact', { method: 'POST', body: JSON.stringify(data) });
