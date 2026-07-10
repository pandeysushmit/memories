import Conversation from '../models/conversation.js';
import Message from '../models/message.js';
import User from '../models/user.js';
import { createNotification } from '../utils/notificationHelpers.js';

let ioInstance = null;

export const setChatSocketServer = (io) => {
  ioInstance = io;
};

const emitChatMessage = (conversation, message) => {
  if (!ioInstance) {
    return;
  }

  const payload = {
    conversationId: String(conversation._id),
    message,
  };

  conversation.participants.forEach((participantId) => {
    ioInstance.to(participantId).emit('chat:message', payload);
  });
};

const normalizeParticipants = (userId, recipientId) => [String(userId), String(recipientId)].sort();

const buildOtherUserMap = async (conversations, currentUserId) => {
  const otherUserIds = conversations
    .map((conversation) => conversation.participants.find((participant) => participant !== currentUserId))
    .filter(Boolean);

  const users = await User.find({ _id: { $in: otherUserIds } }).select('_id name email');
  return users.reduce((acc, user) => {
    acc[String(user._id)] = user;
    return acc;
  }, {});
};

const toConversationListItem = (conversation, currentUserId, otherUsersById) => {
  const otherUserId = conversation.participants.find((participant) => participant !== currentUserId);
  const otherUser = otherUsersById[otherUserId];

  return {
    _id: conversation._id,
    participants: conversation.participants,
    otherUser: otherUser
      ? {
          _id: otherUser._id,
          name: otherUser.name,
          email: otherUser.email,
        }
      : null,
    lastMessage: conversation.lastMessage || null,
    updatedAt: conversation.updatedAt,
    unreadCount: Number(conversation.unreadCounts?.get?.(currentUserId) || conversation.unreadCounts?.[currentUserId] || 0),
  };
};

export const createOrGetConversation = async (userId, recipientId) => {
  const participants = normalizeParticipants(userId, recipientId);

  let conversation = await Conversation.findOne({ participants });
  if (!conversation) {
    conversation = await Conversation.create({ participants });
  }

  return conversation;
};

export const buildMessagePayload = async (messageDocument) => {
  const message = messageDocument.toObject ? messageDocument.toObject() : messageDocument;
  const sender = await User.findById(message.senderId).select('_id name email');

  return {
    _id: message._id,
    conversationId: message.conversationId,
    senderId: message.senderId,
    recipientId: message.recipientId,
    body: message.body,
    attachment: message.attachment || null,
    sharedPost: message.sharedPost || null,
    createdAt: message.createdAt,
    readAt: message.readAt,
    deliveredAt: message.deliveredAt,
    sender: sender
      ? {
          _id: sender._id,
          name: sender.name,
          email: sender.email,
        }
      : null,
  };
};

const getMessagePreview = ({ body, attachment, sharedPost }) => {
  const trimmedBody = body?.trim();

  if (trimmedBody) {
    return trimmedBody;
  }

  if (sharedPost?.title) {
    return `Shared post: ${sharedPost.title}`;
  }

  if (attachment?.type?.startsWith('image/')) {
    return 'Shared an image';
  }

  if (attachment?.name) {
    return `Shared file: ${attachment.name}`;
  }

  return 'New message';
};

export const persistMessage = async ({ senderId, recipientId, body, conversationId, attachment, sharedPost }) => {
  const trimmedBody = body?.trim();
  const hasAttachment = Boolean(attachment?.data && attachment?.name);
  const hasSharedPost = Boolean(sharedPost?._id && sharedPost?.title);

  if (!trimmedBody && !hasAttachment && !hasSharedPost) {
    throw new Error('Message content is required');
  }

  const conversation = conversationId
    ? await Conversation.findById(conversationId)
    : await createOrGetConversation(senderId, recipientId);

  if (!conversation) {
    throw new Error('Conversation not found');
  }

  if (!conversation.participants.includes(String(senderId)) || !conversation.participants.includes(String(recipientId))) {
    throw new Error('Unauthorized conversation access');
  }

  const message = await Message.create({
    conversationId: String(conversation._id),
    senderId: String(senderId),
    recipientId: String(recipientId),
    body: trimmedBody || '',
    attachment: hasAttachment ? attachment : undefined,
    sharedPost: hasSharedPost ? sharedPost : undefined,
    deliveredAt: new Date(),
  });

  const previewBody = getMessagePreview({
    body: trimmedBody,
    attachment,
    sharedPost,
  });

  conversation.lastMessage = {
    body: previewBody,
    senderId: String(senderId),
    createdAt: message.createdAt,
  };
  conversation.unreadCounts.set(String(senderId), 0);
  conversation.unreadCounts.set(
    String(recipientId),
    Number(conversation.unreadCounts.get(String(recipientId)) || 0) + 1
  );
  conversation.updatedAt = message.createdAt;
  await conversation.save();

  await createNotification({
    userId: recipientId,
    actorId: senderId,
    type: 'message',
    entityType: 'conversation',
    entityId: conversation._id,
    metadata: {
      preview: previewBody,
      conversationId: String(conversation._id),
    },
  });

  return {
    conversation,
    message: await buildMessagePayload(message),
  };
};

export const getConversations = async (req, res) => {
  try {
    const currentUserId = String(req.userId);
    const conversations = await Conversation.find({ participants: currentUserId }).sort({ updatedAt: -1 });
    const otherUsersById = await buildOtherUserMap(conversations, currentUserId);

    res.status(200).json(
      conversations.map((conversation) => toConversationListItem(conversation, currentUserId, otherUsersById))
    );
  } catch (error) {
    res.status(500).json({ message: 'Unable to fetch conversations' });
  }
};

export const getMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const currentUserId = String(req.userId);
    if (!conversationId) {
      return res.status(400).json({ message: 'Conversation id is required' });
    }
    const conversation = await Conversation.findById(conversationId);

    if (!conversation || !conversation.participants.includes(currentUserId)) {
      return res.status(403).json({ message: 'Unauthorized conversation access' });
    }

    const messages = await Message.find({ conversationId }).sort({ createdAt: 1 });
    const payload = await Promise.all(messages.map((message) => buildMessagePayload(message)));
    return res.status(200).json(payload);
  } catch (error) {
    return res.status(400).json({ message: 'Unable to fetch messages' });
  }
};

export const createConversation = async (req, res) => {
  try {
    const { recipientId } = req.body;

    if (!recipientId || String(recipientId) === String(req.userId)) {
      return res.status(400).json({ message: 'A valid recipient is required' });
    }

    const recipient = await User.findById(recipientId).select('_id name email');
    if (!recipient) {
      return res.status(404).json({ message: 'Recipient not found' });
    }

    const conversation = await createOrGetConversation(req.userId, recipientId);
    return res.status(200).json({
      _id: conversation._id,
      participants: conversation.participants,
      otherUser: {
        _id: recipient._id,
        name: recipient.name,
        email: recipient.email,
      },
      lastMessage: conversation.lastMessage || null,
      updatedAt: conversation.updatedAt,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Unable to create conversation' });
  }
};

export const markConversationRead = async (req, res) => {
  try {
    const conversation = await Conversation.findById(req.params.conversationId);

    if (!conversation || !conversation.participants.includes(String(req.userId))) {
      return res.status(404).json({ message: 'Conversation not found' });
    }

    conversation.unreadCounts.set(String(req.userId), 0);
    await conversation.save();

    await Message.updateMany(
      { conversationId: String(conversation._id), recipientId: String(req.userId), readAt: null },
      { readAt: new Date() }
    );

    return res.status(200).json({ success: true });
  } catch (error) {
    return res.status(400).json({ message: 'Unable to mark conversation as read' });
  }
};

export const sendMessage = async (req, res) => {
  try {
    const { conversationId, recipientId, body, attachment, sharedPost } = req.body;
    const { conversation, message } = await persistMessage({
      senderId: req.userId,
      recipientId,
      body,
      conversationId,
      attachment,
      sharedPost,
    });

    emitChatMessage(conversation, message);

    return res.status(201).json({
      conversationId: conversation._id,
      message,
    });
  } catch (error) {
    const statusCode = error.message === 'Unauthorized conversation access' ? 403 : 400;
    return res.status(statusCode).json({ message: error.message || 'Unable to send message' });
  }
};

export { emitChatMessage };
