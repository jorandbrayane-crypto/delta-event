const express = require('express');
const router = express.Router();
const reservationController = require('../controllers/reservationController');
const { authMiddleware } = require('../middlewares/auth');

// SF-15: Mes réservations
router.get('/mes-reservations', authMiddleware, reservationController.getMyReservations);

// SF-13: Réserver
router.post('/', authMiddleware, reservationController.createReservation);

// SF-14: Annuler
router.patch('/:id/annuler', authMiddleware, reservationController.cancelReservation);

module.exports = router;
