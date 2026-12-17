const jwt = require('jsonwebtoken');
const prisma = require('../prisma');
const multer = require('multer');
const { resolveExtension, saveMediaToDbAndDisk } = require('../services/mediaService');

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_excursions_2026_l3';

// Auth JWT Middleware
const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ erreur: 'Vous devez être connecté pour accéder à cette ressource' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);

    const user = await prisma.utilisateur.findUnique({
      where: { id: decoded.userId || decoded.id },
      include: { organisateur: true }
    });

    if (!user || user.statut === 'suspendu') {
      return res.status(401).json({ erreur: 'Utilisateur non trouvé ou compte suspendu' });
    }

    req.user = {
      id: user.id,
      email: user.email,
      nom: user.nom,
      prenom: user.prenom,
      role: user.role,
      photo: user.photo,
      organisateurId: user.organisateur ? user.organisateur.id : null,
      organisateur: user.organisateur
    };

    next();
  } catch (error) {
    return res.status(401).json({ erreur: 'Session invalide ou expirée, veuillez vous reconnecter' });
  }
};

// Optional auth for public views that can customize if logged in
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      const decoded = jwt.verify(token, JWT_SECRET);
      const user = await prisma.utilisateur.findUnique({
        where: { id: decoded.userId || decoded.id },
        include: { organisateur: true }
      });
      if (user) {
        req.user = {
          id: user.id,
          email: user.email,
          nom: user.nom,
          prenom: user.prenom,
          role: user.role,
          photo: user.photo,
          organisateurId: user.organisateur ? user.organisateur.id : null,
          organisateur: user.organisateur
        };
      }
    }
  } catch (err) {
    // ignore token errors for optional auth
  }
  next();
};

// Role Check Middleware
const requireRole = (role) => {
  return (req, res, next) => {
    if (!req.user || req.user.role !== role) {
      return res.status(403).json({ erreur: `Accès réservé aux comptes de type ${role}` });
    }
    next();
  };
};

// Multer en mémoire + persistance automatique dans MySQL (table `medias`) et cache disque
const rawUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Seules les images sont autorisées !'));
    }
  }
});

const upload = {
  single: (fieldName) => (req, res, next) => {
    rawUpload.single(fieldName)(req, res, async (err) => {
      if (err) {
        return res.status(400).json({ erreur: err.message || 'Erreur lors du téléversement de la photo.' });
      }
      if (req.file && req.file.buffer) {
        try {
          const ext = resolveExtension(req.file.originalname, req.file.mimetype);
          const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
          const filename = `file-${uniqueSuffix}${ext}`;
          await saveMediaToDbAndDisk({
            filename,
            mimeType: req.file.mimetype,
            buffer: req.file.buffer
          });
          req.file.filename = filename;
        } catch (saveErr) {
          console.error('Erreur sauvegarde média:', saveErr);
          return res.status(500).json({ erreur: "Impossible d'enregistrer l'image téléversée." });
        }
      }
      return next();
    });
  }
};

module.exports = {
  authMiddleware,
  optionalAuth,
  requireRole,
  upload,
  JWT_SECRET
};
