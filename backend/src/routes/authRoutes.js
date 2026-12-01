const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authMiddleware, upload } = require('../middlewares/auth');

// SF-01
router.post('/register/utilisateur', authController.registerUtilisateur);

// SF-02
router.post('/register/organisateur', authController.registerOrganisateur);

// Confirmation d'inscription par email (lien ou code à 6 chiffres)
router.get('/verify-email/:token', authController.verifyEmail);
router.get('/verify-email', authController.verifyEmail);
router.post('/verify-email-code', authController.verifyEmailCode);
router.post('/resend-verification', authController.resendVerificationEmail);

// SF-03
router.post('/login', authController.login);

// SF-04
router.post('/reset-password', authController.resetPassword);
router.post('/reset-password/confirm', authController.confirmResetPassword);

// SF-05
router.get('/profile', authMiddleware, authController.getProfile);
router.put('/profile', authMiddleware, upload.single('photo'), authController.updateProfile);

module.exports = router;
