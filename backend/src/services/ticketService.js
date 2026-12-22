const crypto = require('crypto');
const QRCode = require('qrcode');
const { PNG } = require('pngjs');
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

// ---------- Rendu vectoriel anti-aliasé du logo Delta-Events au centre des QR codes PNG ----------
const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);
const lerp = (a, b, t) => a + (b - a) * t;
const lerpColor = (c1, c2, t) => [
  lerp(c1[0], c2[0], t),
  lerp(c1[1], c2[1], t),
  lerp(c1[2], c2[2], t)
];
const blendOver = (dst, src, alpha) => {
  const a = clamp(alpha, 0, 1);
  return [
    dst[0] * (1 - a) + src[0] * a,
    dst[1] * (1 - a) + src[1] * a,
    dst[2] * (1 - a) + src[2] * a
  ];
};

const pointInPolygon = (px, py, poly) => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
};

const sampleCubicBezier = (p0, p1, p2, p3, steps = 10) => {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    const x =
      mt * mt * mt * p0[0] +
      3 * mt * mt * t * p1[0] +
      3 * mt * t * t * p2[0] +
      t * t * t * p3[0];
    const y =
      mt * mt * mt * p0[1] +
      3 * mt * mt * t * p1[1] +
      3 * mt * t * t * p2[1] +
      t * t * t * p3[1];
    pts.push([x, y]);
  }
  return pts;
};

// Géométrie officielle DeltaLogoMark (viewBox 0 0 64 64)
const DELTA_LEFT_PEAK = [
  [31.5, 14.5],
  [13.5, 47.5],
  [26.5, 47.5],
  [32.8, 35.8]
];
const DELTA_RIGHT_PEAK = [
  [31.5, 14.5],
  [32.8, 35.8],
  [39.0, 47.5],
  [50.5, 47.5]
];
const DELTA_TRAIL_CUTOUT = [
  ...sampleCubicBezier([27.2, 47.5], [29.4, 42.6], [31.8, 39.2], [35.2, 36.2], 10),
  ...sampleCubicBezier([35.2, 36.2], [32.2, 39.8], [32.8, 43.2], [35.8, 47.5], 10)
];

const sampleDeltaLogoColor = (u, v) => {
  // Badge arrondi x=2..62, y=2..62, rx=16
  const dx = Math.abs(u - 32) - 14;
  const dy = Math.abs(v - 32) - 14;
  const badgeDist =
    Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - 16;

  if (badgeDist > 0) {
    return [255, 255, 255];
  }

  // Dégradé diagonal émeraude (#064e3b -> #059669 -> #34d399)
  const bgT = clamp((u - 4 + (v - 4)) / 112, 0, 1);
  let col =
    bgT < 0.5
      ? lerpColor([6, 78, 59], [5, 150, 105], bgT * 2)
      : lerpColor([5, 150, 105], [52, 211, 153], (bgT - 0.5) * 2);

  // Bordure intérieure blanche subtile
  if (badgeDist >= -1.6) {
    col = blendOver(col, [255, 255, 255], 0.24);
  }

  // Halo + Soleil levant doré (cx=44.5, cy=19.5)
  const sunDist = Math.hypot(u - 44.5, v - 19.5);
  if (sunDist <= 8.5) {
    col = blendOver(col, [251, 191, 36], 0.2);
  }
  if (sunDist <= 5.6) {
    const sunT = clamp((u - 38 + (v - 12)) / 26, 0, 1);
    col = lerpColor([253, 230, 138], [245, 158, 11], sunT);
  }

  // Facette gauche éclairée du Delta
  if (pointInPolygon(u, v, DELTA_LEFT_PEAK)) {
    const leftT = clamp((u - 14 + (48 - v)) / 52, 0, 1);
    col = blendOver(col, lerpColor([255, 255, 255], [209, 250, 229], leftT), 0.96);
  }

  // Facette droite menthe du Delta
  if (pointInPolygon(u, v, DELTA_RIGHT_PEAK)) {
    const rightT = clamp((u - 32 + (v - 16)) / 50, 0, 1);
    col = blendOver(col, lerpColor([167, 243, 208], [110, 231, 183], rightT), 0.88);
  }

  // Sentier d'aventure découpé au centre du Delta
  if (pointInPolygon(u, v, DELTA_TRAIL_CUTOUT)) {
    col = [6, 78, 59];
  }

  // Ligne d'horizon dorée (segment capsule x=16..48, y=51.5, r=1.15)
  const segX = clamp(u, 16, 48);
  if (Math.hypot(u - segX, v - 51.5) <= 1.2) {
    col = blendOver(col, [253, 230, 138], 0.9);
  }

  return col;
};

const logoSpriteCache = new Map();

const getDeltaLogoSprite = (badgePx) => {
  if (logoSpriteCache.has(badgePx)) {
    return logoSpriteCache.get(badgePx);
  }
  const buf = Buffer.alloc(badgePx * badgePx * 3);
  const ss = 4; // Supersampling 4x4 pour un anti-aliasing vectoriel ultra net
  const invSamples = 1 / (ss * ss);

  for (let y = 0; y < badgePx; y++) {
    for (let x = 0; x < badgePx; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = 0; sy < ss; sy++) {
        const v = ((y + (sy + 0.5) / ss) / badgePx) * 64;
        for (let sx = 0; sx < ss; sx++) {
          const u = ((x + (sx + 0.5) / ss) / badgePx) * 64;
          const c = sampleDeltaLogoColor(u, v);
          r += c[0];
          g += c[1];
          b += c[2];
        }
      }
      const idx = (y * badgePx + x) * 3;
      buf[idx] = Math.round(r * invSamples);
      buf[idx + 1] = Math.round(g * invSamples);
      buf[idx + 2] = Math.round(b * invSamples);
    }
  }

  logoSpriteCache.set(badgePx, buf);
  return buf;
};

/**
 * Génère un Buffer PNG haute netteté du QR code pour un billet,
 * avec le logo officiel Delta-Events intégré au centre (correction d'erreur niveau H = 30 %).
 */
const generateTicketQrPngBuffer = async (codeUnique, frontendBaseUrl = null) => {
  const payload = buildTicketVerifyUrl(codeUnique, frontendBaseUrl);

  // Niveau H (30 % de tolérance) indispensable pour garantir une lecture 100 % fiable avec logo centré
  const qr = QRCode.create(payload, { errorCorrectionLevel: 'H' });
  const qrModules = qr.modules.size;
  const qrData = qr.modules.data;
  const quietMargin = 2; // modules de marge blanche autour du QR
  const totalModules = qrModules + quietMargin * 2;
  const modulePx = Math.max(6, Math.floor(340 / totalModules));
  const imgSize = totalModules * modulePx;

  // Fenêtre centrale excavée en modules entiers (~24 % de la largeur => ~5,8 % de la surface)
  let logoModules = Math.round(qrModules * 0.25);
  if (logoModules % 2 !== qrModules % 2) logoModules += 1;
  logoModules = clamp(logoModules, 7, Math.floor(qrModules * 0.28));
  const excavateStart = Math.floor((qrModules - logoModules) / 2);
  const excavateEnd = excavateStart + logoModules - 1;

  const png = new PNG({ width: imgSize, height: imgSize });
  // Fond blanc pur
  png.data.fill(255);

  // Couleur foncée des modules (#0f172a)
  const darkR = 15;
  const darkG = 23;
  const darkB = 42;

  for (let row = 0; row < qrModules; row++) {
    for (let col = 0; col < qrModules; col++) {
      // Laisse intacte la zone blanche réservée au logo centré (aucun module tronqué)
      if (row >= excavateStart && row <= excavateEnd && col >= excavateStart && col <= excavateEnd) {
        continue;
      }
      if (!qrData[row * qrModules + col]) continue;

      const pxStart = (col + quietMargin) * modulePx;
      const pyStart = (row + quietMargin) * modulePx;
      for (let dy = 0; dy < modulePx; dy++) {
        let idx = ((pyStart + dy) * imgSize + pxStart) * 4;
        for (let dx = 0; dx < modulePx; dx++) {
          png.data[idx] = darkR;
          png.data[idx + 1] = darkG;
          png.data[idx + 2] = darkB;
          png.data[idx + 3] = 255;
          idx += 4;
        }
      }
    }
  }

  // Incrustation du badge Delta-Events centré avec coussin blanc propre autour
  const excavatedPx = logoModules * modulePx;
  const badgePx = Math.max(24, Math.round(excavatedPx * 0.86));
  const offset = Math.floor((imgSize - badgePx) / 2);
  const sprite = getDeltaLogoSprite(badgePx);

  for (let y = 0; y < badgePx; y++) {
    for (let x = 0; x < badgePx; x++) {
      const sIdx = (y * badgePx + x) * 3;
      const dIdx = ((offset + y) * imgSize + (offset + x)) * 4;
      png.data[dIdx] = sprite[sIdx];
      png.data[dIdx + 1] = sprite[sIdx + 1];
      png.data[dIdx + 2] = sprite[sIdx + 2];
      png.data[dIdx + 3] = 255;
    }
  }

  return PNG.sync.write(png);
};

/**
 * Construit en mémoire les données des N billets individuels à insérer pour une réservation.
 */
const buildBilletsDataForReservation = (reservation, existingPlaces = new Set()) => {
  if (!reservation || !reservation.id) return [];

  const targetCount = Math.max(1, Number(reservation.nb_places || 1));
  const defaultStatus = reservation.statut === 'annulée' ? 'annulé' : 'valide';
  const rows = [];

  for (let place = 1; place <= targetCount; place++) {
    if (existingPlaces.has(place)) continue;
    rows.push({
      reservation_id: reservation.id,
      numero_place: place,
      code_unique: generateTicketCode(
        reservation.id,
        place,
        reservation.date_paiement || reservation.created_at
      ),
      statut: defaultStatus
    });
  }

  return rows;
};

/**
 * Insère en une seule requête SQL (createMany) tous les billets d'une réservation nouvellement créée.
 * Réduit drastiquement le nombre d'allers-retours réseau dans les transactions Prisma.
 */
const createBilletsForNewReservation = async (reservation, db = prisma) => {
  const rows = buildBilletsDataForReservation(reservation);
  if (rows.length === 0) return [];
  await db.billet.createMany({ data: rows });
  return rows;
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
  const missingRows = buildBilletsDataForReservation(reservation, existingPlaces);

  if (missingRows.length > 0) {
    await db.billet.createMany({
      data: missingRows,
      skipDuplicates: true
    });
  }

  return db.billet.findMany({
    where: { reservation_id: reservation.id },
    orderBy: { numero_place: 'asc' }
  });
};

module.exports = {
  generateTicketCode,
  extractTicketCode,
  buildTicketVerifyUrl,
  generateTicketQrPngBuffer,
  buildBilletsDataForReservation,
  createBilletsForNewReservation,
  ensureBilletsForReservation
};
