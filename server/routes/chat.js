import express from 'express';
import auth from '../middleware/auth.js';
import {
  createConversation,
  getConversations,
  getMessages,
  sendMessage,
} from '../controllers/chat.js';

const router = express.Router();

router.get('/conversations', auth, getConversations);
router.get('/conversations/:conversationId/messages', auth, getMessages);
router.post('/conversations', auth, createConversation);
router.post('/messages', auth, sendMessage);

export default router;
