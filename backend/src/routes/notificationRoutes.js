const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notificationController');
const { authMiddleware } = require('../middlewares/auth');

router.get('/', authMiddleware, notificationController.getMyNotifications);
router.patch('/toutes/lu', authMiddleware, notificationController.markAllAsRead);
router.patch('/:id/lu', authMiddleware, notificationController.markAsRead);

module.exports = router;
