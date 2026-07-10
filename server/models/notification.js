import mongoose from 'mongoose';

const notificationSchema = mongoose.Schema(
  {
    userId: { type: String, required: true },
    actorId: { type: String, required: true },
    type: { type: String, required: true },
    entityType: { type: String, required: true },
    entityId: { type: String, required: true },
    read: { type: Boolean, default: false },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

const Notification = mongoose.model('Notification', notificationSchema);

export default Notification;
