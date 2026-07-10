import mongoose from 'mongoose';

const conversationSchema = mongoose.Schema(
  {
    participants: {
      type: [String],
      required: true,
      validate: [(value) => value.length === 2, 'Conversation must have two participants'],
    },
    lastMessage: {
      body: String,
      senderId: String,
      createdAt: Date,
    },
    unreadCounts: {
      type: Map,
      of: Number,
      default: {},
    },
  },
  { timestamps: true }
);

conversationSchema.index({ participants: 1 });

const Conversation = mongoose.model('Conversation', conversationSchema);

export default Conversation;
