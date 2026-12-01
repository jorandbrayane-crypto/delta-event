const jwt = require('jsonwebtoken');
const prisma = require('../prisma');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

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

// Multer storage configuration for uploads
const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'file-' + uniqueSuffix + ext);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Seules les images sont autorisées !'));
    }
  }
});

module.exports = {
  authMiddleware,
  optionalAuth,
  requireRole,
  upload,
  JWT_SECRET
};
