const fs = require('fs');
const path = require('path');
const prisma = require('../prisma');

const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  try {
    fs.mkdirSync(uploadDir, { recursive: true });
  } catch {
    // ignore read-only fs errors
  }
}

const MIME_BY_EXT = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml'
};

const EXT_BY_MIME = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif',
  'image/svg+xml': '.svg'
};

const sanitizeFilename = (raw) => {
  const base = path.basename(String(raw || '')).replace(/[^a-zA-Z0-9._-]/g, '');
  if (!base || base === '.' || base === '..') return '';
  return base;
};

const resolveExtension = (originalName = '', mimeType = '') => {
  const fromName = path.extname(String(originalName || '')).toLowerCase();
  if (fromName && MIME_BY_EXT[fromName]) return fromName;
  return EXT_BY_MIME[String(mimeType || '').toLowerCase()] || '.jpg';
};

/**
 * Persiste une image téléversée en base MySQL (table `medias`) + cache disque local.
 * Garantit la survie des photos d'excursions et de profil après tout redéploiement Render.
 */
const saveMediaToDbAndDisk = async ({ filename, mimeType, buffer }) => {
  const safeName = sanitizeFilename(filename);
  if (!safeName || !Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error('Fichier image invalide');
  }

  const resolvedMime =
    (mimeType && mimeType.startsWith('image/') && mimeType) ||
    MIME_BY_EXT[path.extname(safeName).toLowerCase()] ||
    'image/jpeg';

  // 1. Persistance durable en base MySQL (Aiven / XAMPP)
  try {
    await prisma.media.upsert({
      where: { filename: safeName },
      update: { mime_type: resolvedMime, data: buffer },
      create: { filename: safeName, mime_type: resolvedMime, data: buffer }
    });
  } catch (dbErr) {
    console.error('[MEDIA] Erreur persistance MySQL (repli disque local):', dbErr.message);
  }

  // 2. Cache disque local rapide
  try {
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    fs.writeFileSync(path.join(uploadDir, safeName), buffer);
  } catch (fsErr) {
    console.warn('[MEDIA] Impossible de mettre en cache sur disque:', fsErr.message);
  }

  return safeName;
};

/**
 * Lit une image par son nom : d'abord depuis le cache disque, puis automatiquement depuis MySQL `medias`.
 */
const getMediaByFilename = async (rawFilename) => {
  const safeName = sanitizeFilename(rawFilename);
  if (!safeName) return null;

  const diskPath = path.join(uploadDir, safeName);
  if (fs.existsSync(diskPath)) {
    try {
      const data = fs.readFileSync(diskPath);
      const ext = path.extname(safeName).toLowerCase();
      return {
        filename: safeName,
        mimeType: MIME_BY_EXT[ext] || 'application/octet-stream',
        data
      };
    } catch {
      // continue to DB lookup
    }
  }

  try {
    const record = await prisma.media.findUnique({
      where: { filename: safeName }
    });
    if (!record || !record.data) return null;

    const buffer = Buffer.isBuffer(record.data) ? record.data : Buffer.from(record.data);

    // Re-cache en arrière-plan sur disque pour les requêtes suivantes
    try {
      if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
      fs.writeFileSync(diskPath, buffer);
    } catch {
      // ignore cache write failure
    }

    return {
      filename: record.filename,
      mimeType: record.mime_type || 'image/jpeg',
      data: buffer
    };
  } catch (dbErr) {
    console.error('[MEDIA] Erreur lecture MySQL:', dbErr.message);
    return null;
  }
};

module.exports = {
  uploadDir,
  resolveExtension,
  saveMediaToDbAndDisk,
  getMediaByFilename
};
