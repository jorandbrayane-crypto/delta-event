const express = require('express');
const router = express.Router();
const excursionController = require('../controllers/excursionController');
const { authMiddleware, optionalAuth, requireRole, upload } = require('../middlewares/auth');

// Public endpoints
// SF-10
router.get('/recherche', excursionController.rechercheExcursions);
router.get('/', excursionController.rechercheExcursions);

// SF-11 (optionalAuth permet de renvoyer la réservation existante de l'utilisateur connecté)
router.get('/:id', optionalAuth, excursionController.getExcursionById);

module.exports = router;
