import  express from "express";
import {
  getPost,
  getPosts,
  getPostsBySearch,
  createPost,
  updatePost,
  deletePost,
  likePost,
  commentPost,
  getFeedPosts,
  getTrendingTags,
  toggleSavePost,
  repostPost,
} from "../controllers/posts.js";
const router= express.Router();

import auth from "../middleware/auth.js";
router.get('/feed', getFeedPosts);
router.get('/trending-tags', getTrendingTags);
router.get('/search',getPostsBySearch);
router.get('/',getPosts);
router.get('/:id',getPost);
router.post('/',auth,createPost);
router.patch('/:id',auth,updatePost);
router.delete('/:id',auth,deletePost);
router.patch('/:id/likePost',auth,likePost);
router.post('/:id/commentPost',auth,commentPost);
router.post('/:id/save', auth, toggleSavePost);
router.post('/:id/repost', auth, repostPost);
export default router;
