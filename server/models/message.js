import mongoose from 'mongoose';

const attachmentSchema = new mongoose.Schema(
  {
    name: String,
    type: String,
    size: Number,
    data: String,
  },
  { _id: false }
);

const messageSchema = mongoose.Schema(
  {
    conversationId: {
      type: String,
      required: true,
    },
    senderId: {
      type: String,
      required: true,
    },
    recipientId: {
      type: String,
      required: true,
    },
    body: {
      type: String,
      default: '',
      trim: true,
    },
    attachment: {
      type: attachmentSchema,
      default: null,
    },
    sharedPost: {
      _id: String,
      title: String,
      message: String,
      name: String,
      selectedFile: String,
    },
    readAt: {
      type: Date,
      default: null,
    },
    deliveredAt: {
      type: Date,
      default: () => new Date(),
    },
  },
  { timestamps: true }
);

messageSchema.index({ conversationId: 1, createdAt: 1 });

const Message = mongoose.model('Message', messageSchema);

export default Message;
