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

const app = express();
const server = http.createServer(app);

// Socket.IO configuration
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});
initSocketIO(io);

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Servir les médias uploadés (cache disque local + persistance MySQL pour survivre aux redéploiements Render)
app.get('/uploads/:filename', async (req, res) => {
  try {
    const media = await getMediaByFilename(req.params.filename);
    if (!media) {
      return res.status(404).json({ erreur: 'Image introuvable' });
    }
    res.setHeader('Access-Control-Allow-Origin', '*');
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
  res.setHeader('Access-Control-Allow-Origin', '*');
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

// SF-12: Profil public organisateur
app.get('/api/organisateurs/:id', excursionController.getOrganisateurPublicProfile);

// Route d'état de santé / test
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'API Excursions opérationnelle', timestamp: new Date() });
});

// Middleware 404
app.use((req, res, next) => {
  res.status(404).json({ erreur: `Route introuvable : ${req.method} ${req.originalUrl}` });
});

// Middleware gestion d'erreurs
app.use((err, req, res, next) => {
  console.error('Erreur API non gérée:', err);
  res.status(500).json({ erreur: err.message || 'Erreur interne du serveur' });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`===============================================`);
  console.log(` Serveur API Excursions démarré sur http://localhost:${PORT}`);
  console.log(` WebSocket Socket.io prêt`);
  startCronJobs();
  ensureExcursionPracticalDetails();
  console.log(`===============================================`);
});
