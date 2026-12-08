const prisma = require('../prisma');

let ioInstance = null;

const initSocketIO = (io) => {
  ioInstance = io;
  io.on('connection', (socket) => {
    // Abonnement aux notifications personnelles
    socket.on('join_user_room', (userId) => {
      if (userId) {
        socket.join(`user_${userId}`);
      }
    });

    // Abonnement temps réel pour le tableau de bord administrateur
    socket.on('join_admin_room', () => {
      socket.join('admin_room');
    });

    // Abonnement temps réel pour le tableau de bord organisateur
    socket.on('join_organizer_room', (organisateurId) => {
      if (organisateurId) {
        socket.join(`organizer_${organisateurId}`);
      }
    });
  });
};

/**
 * Diffuse en temps réel la mise à jour du stock d'une excursion à tous les visiteurs connectés
 */
const emitStockUpdated = ({ excursionId, nb_places_restantes, nb_places_total, statut = 'actif', reason = 'update' }) => {
  if (!ioInstance || !excursionId) return;
  ioInstance.emit('stock_updated', {
    excursionId: Number(excursionId),
    nb_places_restantes: Number(nb_places_restantes),
    nb_places_total: nb_places_total !== undefined ? Number(nb_places_total) : undefined,
    statut,
    reason,
    timestamp: new Date().toISOString()
  });
};

/**
 * Diffuse en temps réel une mise à jour métier vers le tableau de bord administrateur
 * (et optionnellement vers le tableau de bord de l'organisateur concerné)
 */
const emitDashboardUpdated = (payload, organisateurId = null) => {
  if (!ioInstance) return;
  const eventData = {
    ...payload,
    timestamp: new Date().toISOString()
  };
  ioInstance.to('admin_room').emit('dashboard_updated', eventData);
  if (organisateurId) {
    ioInstance.to(`organizer_${organisateurId}`).emit('dashboard_updated', eventData);
  }
};

const sendNotification = async ({ userId, message, type = 'info' }) => {
  try {
    const notification = await prisma.notification.create({
      data: {
        utilisateur_id: userId,
        message,
        type,
        lu: false
      }
    });

    if (ioInstance) {
      ioInstance.to(`user_${userId}`).emit('new_notification', notification);
    }

    return notification;
  } catch (error) {
    console.error('Erreur lors de la création de la notification:', error);
  }
};

module.exports = {
  initSocketIO,
  sendNotification,
  emitStockUpdated,
  emitDashboardUpdated
};
