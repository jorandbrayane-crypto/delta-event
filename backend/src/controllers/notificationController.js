const prisma = require('../prisma');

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
    const notification = await prisma.notification.updateMany({
      where: {
        id,
        utilisateur_id: req.user.id
      },
      data: { lu: true }
    });

    return res.status(200).json({ message: 'Notification marquée comme lue' });
  } catch (error) {
    console.error('Erreur markAsRead:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la mise à jour' });
  }
};

const markAllAsRead = async (req, res) => {
  try {
    await prisma.notification.updateMany({
      where: { utilisateur_id: req.user.id },
      data: { lu: true }
    });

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
