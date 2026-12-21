const crypto = require('crypto');
const prisma = require('../prisma');

/**
 * Transforme un texte (titre d'excursion ou nom d'organisateur) en préfixe de slug URL-safe.
 */
const slugify = (value, fallback = 'element') => {
  const normalized = String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 80)
    .replace(/-+$/g, '');

  return normalized || fallback;
};

/**
 * Valide qu'un identifiant public d'URL est bien un slug (et jamais un simple entier séquentiel).
 */
const isValidPublicSlug = (value) => {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 220) return false;
  // Rejette les identifiants purement numériques (ex: "3", "42") pour empêcher l'énumération séquentielle
  if (/^\d+$/.test(trimmed)) return false;
  return /^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(trimmed);
};

/**
 * Génère un slug lisible doté d'un suffixe cryptographique aléatoire (6 caractères hex = 16,7M combinaisons),
 * garantissant lisibilité SEO et imprévisibilité contre l'énumération.
 */
const generateUniqueSlug = async (baseText, fallbackPrefix, checkExistsFn) => {
  const prefix = slugify(baseText, fallbackPrefix);
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const suffix = crypto.randomBytes(3).toString('hex');
    const candidate = `${prefix}-${suffix}`;
    const existing = await checkExistsFn(candidate);
    if (!existing) {
      return candidate;
    }
  }
  return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
};

const generateUniqueExcursionSlug = async (titre, db = prisma) => {
  return generateUniqueSlug(titre, 'excursion', (slug) =>
    db.excursion.findUnique({ where: { slug }, select: { id: true } })
  );
};

const generateUniqueOrganisateurSlug = async (nomStructure, db = prisma) => {
  return generateUniqueSlug(nomStructure, 'organisateur', (slug) =>
    db.organisateur.findUnique({ where: { slug }, select: { id: true } })
  );
};

module.exports = {
  slugify,
  isValidPublicSlug,
  generateUniqueExcursionSlug,
  generateUniqueOrganisateurSlug
};
