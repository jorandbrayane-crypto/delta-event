require('dotenv').config();
const express = require('express');
const http = require('http');
const path = require('path');
const cors = require('cors');
const { Server } = require('socket.io');

const authRoutes = require('./routes/authRoutes');
const excursionRoutes = require('./routes/excursionRoutes');
const organisateurRoutes = require('./routes/organisateurRoutes');
const reservationRoutes = require('./routes/reservationRoutes');
const avisRoutes = require('./routes/avisRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const adminRoutes = require('./routes/adminRoutes');
const contactRoutes = require('./routes/contactRoutes');
const excursionController = require('./controllers/excursionController');
const { initSocketIO } = require('./services/notificationService');
const { startCronJobs } = require('./services/cronService');
const { ensureExcursionPracticalDetails } = require('./services/bootstrapService');
const { getMediaByFilename } = require('./services/mediaService');
const { corsOptions, socketCorsOptions, isOriginAllowed, getAllowedOrigins } = require('./config/cors');

const app = express();
app.disable('x-powered-by');
const server = http.createServer(app);

// Socket.IO configuration avec politique CORS stricte
const io = new Server(server, {
  cors: socketCorsOptions
});
initSocketIO(io);

// En-têtes de sécurité HTTP
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Vary', 'Origin');
  next();
});

// Middlewares (CORS limité strictement aux origines autorisées du site)
app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Servir les médias uploadés (cache disque local + persistance MySQL pour survivre aux redéploiements Render)
app.get('/uploads/:filename', async (req, res) => {
  try {
    const media = await getMediaByFilename(req.params.filename);
    if (!media) {
      return res.status(404).json({ erreur: 'Image introuvable' });
    }
    const reqOrigin = req.headers.origin;
    if (reqOrigin && isOriginAllowed(reqOrigin)) {
      res.setHeader('Access-Control-Allow-Origin', reqOrigin);
    }
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Content-Type', media.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.status(200).send(media.data);
  } catch (err) {
    console.error('Erreur lecture /uploads:', err.message);
    return res.status(500).json({ erreur: 'Erreur lors du chargement de la photo' });
  }
});

// Repli statique éventuel pour sous-dossiers /uploads
app.use('/uploads', (req, res, next) => {
  const reqOrigin = req.headers.origin;
  if (reqOrigin && isOriginAllowed(reqOrigin)) {
    res.setHeader('Access-Control-Allow-Origin', reqOrigin);
  }
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
}, express.static(path.join(__dirname, '../uploads')));

// Routes API
app.use('/api/auth', authRoutes);
app.use('/api/excursions', excursionRoutes);
app.use('/api/organisateur', organisateurRoutes);
app.use('/api/reservations', reservationRoutes);
app.use('/api/avis', avisRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/contact', contactRoutes);

// SF-12: Profil public organisateur (identifié par slug non prévisible)
app.get('/api/organisateurs/:slug', excursionController.getOrganisateurPublicProfile);

// Route d'état de santé / test
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'API Excursions opérationnelle', timestamp: new Date() });
});

// Middleware 404
app.use((req, res, next) => {
  res.status(404).json({ erreur: `Route introuvable : ${req.method} ${req.originalUrl}` });
});

// Middleware gestion d'erreurs (inclut le rejet CORS 403 sans exposer Access-Control-Allow-Origin)
app.use((err, req, res, next) => {
  if (err && err.code === 'CORS_NOT_ALLOWED') {
    return res.status(403).json({ erreur: err.message || 'Origine non autorisée par la politique CORS.' });
  }
  console.error('Erreur API non gérée:', err);
  return res.status(err.status || 500).json({ erreur: err.message || 'Erreur interne du serveur' });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`===============================================`);
  console.log(` Serveur API Excursions démarré sur http://localhost:${PORT}`);
  console.log(` CORS autorisé : ${Array.from(getAllowedOrigins()).join(', ')}`);
  console.log(` WebSocket Socket.io sécurisé prêt`);
  startCronJobs();
  ensureExcursionPracticalDetails();
  console.log(`===============================================`);
});
