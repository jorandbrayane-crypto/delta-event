const express = require('express');
const router = express.Router();
const excursionController = require('../controllers/excursionController');
const { authMiddleware, requireRole, upload } = require('../middlewares/auth');

// Public endpoints
// SF-10
router.get('/recherche', excursionController.rechercheExcursions);
router.get('/', excursionController.rechercheExcursions);

// SF-11
router.get('/:id', excursionController.getExcursionById);

module.exports = router;
