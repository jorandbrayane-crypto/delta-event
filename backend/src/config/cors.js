const DEFAULT_PRODUCTION_ORIGINS = [
  'https://delta-event.netlify.app'
];

const DEFAULT_DEV_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5173'
];

const DEV_LAN_ORIGIN_REGEX =
  /^http:\/\/(192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}):(3000|5173)$/;

const normalizeOrigin = (raw) => {
  if (!raw || typeof raw !== 'string') return '';
  return raw.trim().replace(/\/+$/, '');
};

const getAllowedOrigins = () => {
  const isProd = process.env.NODE_ENV === 'production';
  const origins = new Set(DEFAULT_PRODUCTION_ORIGINS);

  if (!isProd) {
    DEFAULT_DEV_ORIGINS.forEach((origin) => origins.add(origin));
  }

  const fromFrontendEnv = normalizeOrigin(process.env.FRONTEND_URL);
  if (fromFrontendEnv) {
    origins.add(fromFrontendEnv);
  }

  if (process.env.CORS_ORIGINS) {
    process.env.CORS_ORIGINS.split(',')
      .map(normalizeOrigin)
      .filter(Boolean)
      .forEach((origin) => origins.add(origin));
  }

  return origins;
};

/**
 * Vérifie si une origine HTTP/WebSocket est autorisée.
 * - Les appels sans en-tête Origin (healthchecks serveur, outils CLI, requêtes same-origin)
 *   ne sont pas bloqués par CORS, mais toutes les routes privées imposent JWT + contrôle d'accès.
 * - Toute origine navigateur externe hors liste blanche est strictement refusée.
 */
const isOriginAllowed = (origin) => {
  if (!origin) return true;
  const normalized = normalizeOrigin(origin);
  if (!normalized) return false;

  const allowedOrigins = getAllowedOrigins();
  if (allowedOrigins.has(normalized)) return true;

  if (process.env.NODE_ENV !== 'production' && DEV_LAN_ORIGIN_REGEX.test(normalized)) {
    return true;
  }

  return false;
};

const corsOptions = {
  origin(origin, callback) {
    if (isOriginAllowed(origin)) {
      return callback(null, true);
    }
    const err = new Error('Origine non autorisée par la politique CORS.');
    err.status = 403;
    err.code = 'CORS_NOT_ALLOWED';
    return callback(err);
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
  optionsSuccessStatus: 204
};

const socketCorsOptions = {
  origin(origin, callback) {
    if (isOriginAllowed(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Origine WebSocket non autorisée par la politique CORS.'), false);
  },
  methods: ['GET', 'POST'],
  credentials: true
};

module.exports = {
  getAllowedOrigins,
  isOriginAllowed,
  corsOptions,
  socketCorsOptions
};
