import Notification from '../models/notification.js';

let ioInstance = null;

export const setNotificationSocketServer = (io) => {
  ioInstance = io;
};

export const createNotification = async ({
  userId,
  actorId,
  type,
  entityType,
  entityId,
  metadata = {},
}) => {
  if (!userId || !actorId || String(userId) === String(actorId)) {
    return null;
  }

  const notification = await Notification.create({
    userId: String(userId),
    actorId: String(actorId),
    type,
    entityType,
    entityId: String(entityId),
    metadata,
  });

  if (ioInstance) {
    ioInstance.to(String(userId)).emit('notification:new', notification);
  }

  return notification;
};
