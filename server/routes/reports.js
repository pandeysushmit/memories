import express from 'express';
import auth from '../middleware/auth.js';
import { createReport } from '../controllers/reports.js';

const router = express.Router();

router.post('/', auth, createReport);

export default router;
