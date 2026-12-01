const express = require('express');
const router = express.Router();
const excursionController = require('../controllers/excursionController');
const { authMiddleware, requireRole, upload } = require('../middlewares/auth');

// SF-09: Dashboard
router.get('/dashboard', authMiddleware, requireRole('organisateur'), excursionController.getOrganisateurDashboard);

// SF-06: Création
router.post('/excursions', authMiddleware, requireRole('organisateur'), upload.single('photo'), excursionController.createExcursion);

// SF-07: Modification
router.put('/excursions/:id', authMiddleware, requireRole('organisateur'), upload.single('photo'), excursionController.updateExcursion);

// SF-08: Annulation
router.patch('/excursions/:id/annuler', authMiddleware, requireRole('organisateur'), excursionController.cancelExcursion);

// SF-09 / SF-16: Clôturer une excursion
router.patch('/excursions/:id/terminer', authMiddleware, requireRole('organisateur'), excursionController.completeExcursion);

// SF-18: Envoyer le rappel J-1 aux participants
router.post('/excursions/:id/rappel', authMiddleware, requireRole('organisateur'), excursionController.sendExcursionReminder);

module.exports = router;
