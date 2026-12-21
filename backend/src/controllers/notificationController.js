const prisma = require('../prisma');
const { emitNotificationRead, emitAllNotificationsRead } = require('../services/notificationService');

// SF-18: Notifications in-app
const getMyNotifications = async (req, res) => {
  try {
    const notifications = await prisma.notification.findMany({
      where: { utilisateur_id: req.user.id },
      orderBy: { created_at: 'desc' },
      take: 50
    });

    const unreadCount = await prisma.notification.count({
      where: {
        utilisateur_id: req.user.id,
        lu: false
      }
    });

    return res.status(200).json({
      notifications,
      unreadCount
    });
  } catch (error) {
    console.error('Erreur getMyNotifications:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la récupération des notifications' });
  }
};

const markAsRead = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ erreur: 'Identifiant de notification invalide.' });
    }

    const existing = await prisma.notification.findUnique({
      where: { id },
      select: { id: true, utilisateur_id: true, lu: true }
    });

    if (!existing) {
      return res.status(404).json({ erreur: 'Notification introuvable.' });
    }

    if (existing.utilisateur_id !== req.user.id) {
      return res.status(403).json({ erreur: 'Accès non autorisé à cette notification.' });
    }

    if (!existing.lu) {
      await prisma.notification.update({
        where: { id },
        data: { lu: true }
      });
    }

    emitNotificationRead(req.user.id, id);

    return res.status(200).json({
      id,
      lu: true,
      message: 'Notification marquée comme lue'
    });
  } catch (error) {
    console.error('Erreur markAsRead:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la mise à jour' });
  }
};

const markAllAsRead = async (req, res) => {
  try {
    await prisma.notification.updateMany({
      where: { utilisateur_id: req.user.id, lu: false },
      data: { lu: true }
    });

    emitAllNotificationsRead(req.user.id);

    return res.status(200).json({ message: 'Toutes les notifications ont été marquées comme lues' });
  } catch (error) {
    console.error('Erreur markAllAsRead:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la mise à jour' });
  }
};

module.exports = {
  getMyNotifications,
  markAsRead,
  markAllAsRead
};
