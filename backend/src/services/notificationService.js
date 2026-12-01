const prisma = require('../prisma');

let ioInstance = null;

const initSocketIO = (io) => {
  ioInstance = io;
  io.on('connection', (socket) => {
    // When a client authenticates with socket
    socket.on('join_user_room', (userId) => {
      socket.join(`user_${userId}`);
    });
  });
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
  sendNotification
};
