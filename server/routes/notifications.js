import express from 'express';
import auth from '../middleware/auth.js';
import { getNotifications, markAllNotificationsRead, markNotificationRead } from '../controllers/notifications.js';

const router = express.Router();

router.get('/', auth, getNotifications);
router.patch('/read-all', auth, markAllNotificationsRead);
router.patch('/:id/read', auth, markNotificationRead);

export default router;
