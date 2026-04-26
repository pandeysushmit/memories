import Express from 'express';

import {signin,signup,getUsers} from '../controllers/user.js';
import auth from '../middleware/auth.js';
const router=Express.Router();
router.post('/signin',signin);//post because we are sending data
router.post('/signup',signup);//post because we are sending data
router.get('/',auth,getUsers);
export default router;
