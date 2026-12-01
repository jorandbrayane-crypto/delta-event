const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { authMiddleware, requireRole, upload } = require('../middlewares/auth');

// Toutes les routes admin nécessitent le rôle "admin"
router.use(authMiddleware, requireRole('admin'));

// Vue d'ensemble
router.get('/dashboard', adminController.getAdminDashboard);

// Gestion des comptes (Clients, Organisateurs, Admins)
router.post('/utilisateurs', adminController.createUser);
router.patch('/utilisateurs/:id/statut', adminController.toggleUserStatus);
router.patch('/utilisateurs/:id/role', adminController.updateUserRole);
router.patch('/utilisateurs/:id/verifier', adminController.verifyUserEmail);
router.delete('/utilisateurs/:id', adminController.deleteUser);

// Gestion des excursions (tous organisateurs)
router.post('/excursions', upload.single('photo'), adminController.createExcursion);
router.put('/excursions/:id', upload.single('photo'), adminController.updateExcursion);
router.patch('/excursions/:id/annuler', adminController.cancelExcursion);
router.patch('/excursions/:id/terminer', adminController.completeExcursion);
router.delete('/excursions/:id', adminController.deleteExcursion);

// Gestion des réservations (tous clients)
router.patch('/reservations/:id/statut', adminController.updateReservationStatus);
router.delete('/reservations/:id', adminController.deleteReservation);

// Modération des avis
router.delete('/avis/:id', adminController.deleteAvis);

// Annonce globale en temps réel
router.post('/notifications/broadcast', adminController.broadcastNotification);

module.exports = router;
