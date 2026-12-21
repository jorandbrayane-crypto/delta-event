const prisma = require('../prisma');
const { resolveUserFromToken } = require('../middlewares/auth');

let ioInstance = null;

const extractSocketToken = (socket) => {
  const authToken = socket.handshake?.auth?.token;
  if (typeof authToken === 'string' && authToken.trim()) {
    return authToken.replace(/^Bearer\s+/i, '').trim();
  }
  const authHeader = socket.handshake?.headers?.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return '';
};

const initSocketIO = (io) => {
  ioInstance = io;

  // Authentification JWT côté serveur pour toute connexion Socket.io souhaitant accéder aux salons privés
  io.use(async (socket, next) => {
    try {
      const token = extractSocketToken(socket);
      if (!token) {
        // Visiteur anonyme : autorisé uniquement pour les événements publics (stock_updated)
        socket.user = null;
        return next();
      }

      const resolvedUser = await resolveUserFromToken(token);
      if (!resolvedUser) {
        return next(new Error('AUTH_INVALID'));
      }

      socket.user = resolvedUser;
      return next();
    } catch (err) {
      return next(new Error('AUTH_INVALID'));
    }
  });

  io.on('connection', (socket) => {
    // Inscription automatique et stricte aux salons autorisés pour l'utilisateur authentifié
    if (socket.user) {
      socket.join(`user_${socket.user.id}`);
      if (socket.user.role === 'admin') {
        socket.join('admin_room');
      }
      if (socket.user.organisateurId) {
        socket.join(`organizer_${socket.user.organisateurId}`);
      }
    }

    // Compatibilité contrôlée : un client ne peut jamais rejoindre le salon d'un autre utilisateur ou rôle
    socket.on('join_user_room', (userId) => {
      if (socket.user && Number(userId) === Number(socket.user.id)) {
        socket.join(`user_${socket.user.id}`);
      }
    });

    socket.on('join_admin_room', () => {
      if (socket.user && socket.user.role === 'admin') {
        socket.join('admin_room');
      }
    });

    socket.on('join_organizer_room', (organisateurId) => {
      if (
        socket.user &&
        socket.user.organisateurId &&
        Number(organisateurId) === Number(socket.user.organisateurId)
      ) {
        socket.join(`organizer_${socket.user.organisateurId}`);
      }
    });
  });
};

/**
 * Diffuse en temps réel la mise à jour du stock d'une excursion à tous les visiteurs connectés
 */
const emitStockUpdated = ({
  excursionId,
  excursionSlug = null,
  nb_places_restantes,
  nb_places_total,
  statut = 'actif',
  reason = 'update'
}) => {
  if (!ioInstance || !excursionId) return;
  ioInstance.emit('stock_updated', {
    excursionId: Number(excursionId),
    ...(excursionSlug ? { excursionSlug } : {}),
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

const emitNotificationRead = (userId, notificationId) => {
  if (!ioInstance || !userId || !notificationId) return;
  ioInstance.to(`user_${userId}`).emit('notification_read', {
    id: Number(notificationId)
  });
};

const emitAllNotificationsRead = (userId) => {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user_${userId}`).emit('notifications_all_read', {
    timestamp: new Date().toISOString()
  });
};

module.exports = {
  initSocketIO,
  sendNotification,
  emitNotificationRead,
  emitAllNotificationsRead,
  emitStockUpdated,
  emitDashboardUpdated
};
