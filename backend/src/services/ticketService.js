const crypto = require('crypto');
const QRCode = require('qrcode');
const prisma = require('../prisma');

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const randomSuffix = (length = 4) => {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
  }
  return out;
};

const normalizeBaseUrl = (raw) => {
  if (!raw || typeof raw !== 'string') return '';
  let cleaned = raw.trim().replace(/\/$/, '');
  cleaned = cleaned.replace(/^https?:\/\/delta-events\.netlify\.app$/i, 'https://delta-event.netlify.app');
  return cleaned;
};

const resolveFrontendBaseUrl = (originOverride = null) => {
  if (originOverride && /^https?:\/\/[^/\s]+$/i.test(originOverride.trim())) {
    return normalizeBaseUrl(originOverride);
  }
  const envUrl = normalizeBaseUrl(process.env.FRONTEND_URL);
  if (envUrl) return envUrl;
  return process.env.RENDER === 'true' ? 'https://delta-event.netlify.app' : 'http://localhost:3000';
};

/**
 * Génère un code de billet unique lisible pour un participant donné :
 * Exemple : DE-2026-0013-P1-A7F3
 */
const generateTicketCode = (reservationId, numeroPlace, date = new Date()) => {
  const year = new Date(date || Date.now()).getFullYear();
  const resPad = String(reservationId).padStart(4, '0');
  return `DE-${year}-${resPad}-P${numeroPlace}-${randomSuffix(4)}`;
};

/**
 * Extrait un code de billet normalisé à partir d'un texte brut ou d'une URL scannée
 * (ex: "https://delta-event.netlify.app/verifier-billet/DE-2026-0013-P1-A7F3" -> "DE-2026-0013-P1-A7F3")
 */
const extractTicketCode = (rawInput) => {
  const str = String(rawInput || '').trim();
  if (!str) return '';

  // Extraire le segment après /verifier-billet/ si c'est une URL
  const urlMatch = str.match(/\/verifier-billet\/([A-Za-z0-9_-]+)/i);
  if (urlMatch && urlMatch[1]) {
    return decodeURIComponent(urlMatch[1]).trim().toUpperCase();
  }

  // Extraire le motif DE-YYYY-XXXX-PN-XXXX s'il est entouré de texte
  const codeMatch = str.match(/(DE-\d{4}-\d+-P\d+-[A-Z0-9]+)/i);
  if (codeMatch && codeMatch[1]) {
    return codeMatch[1].trim().toUpperCase();
  }

  return str.toUpperCase();
};

/**
 * Construit l'URL vérifiable encodée dans le QR code d'un billet
 */
const buildTicketVerifyUrl = (codeUnique, frontendBaseUrl = null) => {
  const base = resolveFrontendBaseUrl(frontendBaseUrl);
  return `${base}/verifier-billet/${encodeURIComponent(codeUnique)}`;
};

/**
 * Génère un Buffer PNG haute netteté du QR code pour un billet
 */
const generateTicketQrPngBuffer = async (codeUnique, frontendBaseUrl = null) => {
  const payload = buildTicketVerifyUrl(codeUnique, frontendBaseUrl);
  return QRCode.toBuffer(payload, {
    type: 'png',
    width: 260,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0f172a',
      light: '#ffffff'
    }
  });
};

/**
 * Crée les N billets individuels (1 par participant) pour une réservation si absents.
 * Totalement idempotent (compatible transactions Prisma et backfill de réservations existantes).
 */
const ensureBilletsForReservation = async (reservation, db = prisma) => {
  if (!reservation || !reservation.id) return [];

  const existing = await db.billet.findMany({
    where: { reservation_id: reservation.id },
    orderBy: { numero_place: 'asc' }
  });

  const targetCount = Math.max(1, Number(reservation.nb_places || 1));
  if (existing.length >= targetCount) {
    return existing;
  }

  const existingPlaces = new Set(existing.map((b) => b.numero_place));
  const defaultStatus = reservation.statut === 'annulée' ? 'annulé' : 'valide';
  const created = [];

  for (let place = 1; place <= targetCount; place++) {
    if (existingPlaces.has(place)) continue;
    const codeUnique = generateTicketCode(reservation.id, place, reservation.date_paiement || reservation.created_at);
    const billet = await db.billet.create({
      data: {
        reservation_id: reservation.id,
        numero_place: place,
        code_unique: codeUnique,
        statut: defaultStatus
      }
    });
    created.push(billet);
  }

  return [...existing, ...created].sort((a, b) => a.numero_place - b.numero_place);
};

module.exports = {
  generateTicketCode,
  extractTicketCode,
  buildTicketVerifyUrl,
  generateTicketQrPngBuffer,
  ensureBilletsForReservation
};
