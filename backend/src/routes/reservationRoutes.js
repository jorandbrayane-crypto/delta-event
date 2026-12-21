const express = require('express');
const router = express.Router();
const reservationController = require('../controllers/reservationController');
const { authMiddleware, optionalAuth } = require('../middlewares/auth');

// SF-15: Mes réservations (placé avant /:id)
router.get('/mes-reservations', authMiddleware, reservationController.getMyReservations);

// SF-31: Billets QR individuels — image PNG publique, vérification (avec optionalAuth) & scan check-in organisateur/admin
router.get('/billets/:code/qr.png', reservationController.getTicketQrImage);
router.get('/billets/:code/verifier', optionalAuth, reservationController.verifyTicketByCode);
router.post('/billets/scanner', authMiddleware, reservationController.scanTicket);

// Téléchargement automatique de la facture / reçu PDF (SF-30) — accepte JWT OU signature HMAC sécurisée (?sig=...) depuis l'e-mail
router.get('/:id/facture-pdf', optionalAuth, reservationController.downloadInvoicePdf);

// Renvoi de l'e-mail récapitulatif avec billets QR individuels (SF-30 / SF-31)
router.post('/:id/renvoyer-email', authMiddleware, reservationController.resendReservationEmail);

// Reçu / détail d'une réservation payée
router.get('/:id', authMiddleware, reservationController.getReservationById);

// SF-13: Réserver (avec ou sans paiement Mobile Money)
router.post('/', authMiddleware, reservationController.createReservation);

// Paiement Mobile Money d'une réservation en attente
router.post('/:id/payer', authMiddleware, reservationController.payExistingReservation);

// SF-14: Annuler
router.patch('/:id/annuler', authMiddleware, reservationController.cancelReservation);

module.exports = router;
