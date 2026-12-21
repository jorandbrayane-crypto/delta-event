const express = require('express');
const router = express.Router();
const avisController = require('../controllers/avisController');
const { authMiddleware } = require('../middlewares/auth');

// SF-16: Poser un avis
router.post('/', authMiddleware, avisController.createAvis);

// SF-17: Avis d'une excursion (par slug public)
router.get('/excursion/:slug', avisController.getAvisByExcursion);

module.exports = router;
