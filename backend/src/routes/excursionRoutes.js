const express = require('express');
const router = express.Router();
const excursionController = require('../controllers/excursionController');
const { authMiddleware, optionalAuth, requireRole, upload } = require('../middlewares/auth');

// Public endpoints
// SF-10
router.get('/recherche', excursionController.rechercheExcursions);
router.get('/', excursionController.rechercheExcursions);

// SF-11 (optionalAuth permet de renvoyer la réservation existante de l'utilisateur connecté)
// Accès public uniquement par slug lisible aléatoire (empêche l'énumération séquentielle /1, /2, /3)
router.get('/:slug', optionalAuth, excursionController.getExcursionById);

module.exports = router;
