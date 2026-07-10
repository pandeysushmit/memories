import Express from 'express';

import {
  signin,
  signup,
  getUsers,
  getProfile,
  updateProfile,
  toggleFollowUser,
  getUserPosts,
  getSuggestedUsers,
  blockUser,
} from '../controllers/user.js';
import auth from '../middleware/auth.js';
const router=Express.Router();
router.post('/signin',signin);//post because we are sending data
router.post('/signup',signup);//post because we are sending data
router.get('/',auth,getUsers);
router.get('/suggestions', auth, getSuggestedUsers);
router.get('/:id/posts', getUserPosts);
router.get('/:id', getProfile);
router.patch('/:id', auth, updateProfile);
router.patch('/:id/follow', auth, toggleFollowUser);
router.patch('/:id/block', auth, blockUser);
export default router;
