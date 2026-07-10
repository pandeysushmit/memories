import mongoose from "mongoose";
import PostMessage from "../models/postMessage.js";
import User from "../models/user.js";
import { createNotification } from "../utils/notificationHelpers.js";
import { normalizeMedia, normalizePostDocument } from "../utils/postHelpers.js";

const PAGE_LIMIT = 6;

const getCommentCount = (post) => (post.comments || []).length;

const getFeedScore = (post) => {
  const createdAt = new Date(post.createdAt || Date.now()).getTime();
  return createdAt + ((post.likes?.length || 0) * 60000) + (getCommentCount(post) * 90000) + ((post.shareCount || 0) * 120000);
};

const mapPostInput = (post = {}) => {
  const tags = Array.isArray(post.tags) ? post.tags : String(post.tags || '').split(',').map((tag) => tag.trim()).filter(Boolean);
  const media = Array.isArray(post.media) && post.media.length ? post.media : normalizeMedia(post);

  return {
    title: post.title || '',
    message: post.message || '',
    tags,
    selectedFile: post.selectedFile || media[0]?.url || '',
    media,
    repostOf: post.repostOf || null,
  };
};

const fetchPostsPage = async ({ query = {}, page = 1, sort = { _id: -1 }, populate = true }) => {
  const total = await PostMessage.countDocuments(query);
  const startIndex = (Number(page) - 1) * PAGE_LIMIT;
  let postsQuery = PostMessage.find(query).sort(sort).limit(PAGE_LIMIT).skip(startIndex);

  if (populate) {
    postsQuery = postsQuery.populate('repostOf');
  }

  const posts = await postsQuery;

  return {
    data: posts.map(normalizePostDocument),
    currentPage: Number(page),
    numberOfPages: Math.ceil(total / PAGE_LIMIT),
  };
};

export const getPost=async(req,res)=>{
    const {id}=req.params;
    try{
        const post=await PostMessage.findById(id).populate('repostOf');
        res.status(200).json(normalizePostDocument(post));
    }catch(error){
        res.status(404).json({message:error.message});
    }
}

export const getPosts = async(req,res)=>{
    const {page}=req.query;
    try{
        const payload = await fetchPostsPage({ page: page || 1 });
        res.status(200).json(payload);
    }
    catch(error){
        res.status(404).json({message:error.message});
    }
}

export const getFeedPosts = async (req, res) => {
  const { mode = 'explore', page = 1 } = req.query;

  try {
    if (mode === 'following' && req.userId) {
      const user = await User.findById(req.userId);
      const followingIds = user?.following || [];
      const payload = await fetchPostsPage({
        query: { creator: { $in: followingIds } },
        page,
        sort: { createdAt: -1 },
      });
      return res.status(200).json(payload);
    }

    const total = await PostMessage.countDocuments({});
    const posts = await PostMessage.find().populate('repostOf');
    const ranked = posts
      .map(normalizePostDocument)
      .sort((a, b) => getFeedScore(b) - getFeedScore(a));
    const startIndex = (Number(page) - 1) * PAGE_LIMIT;
    const pagedPosts = ranked.slice(startIndex, startIndex + PAGE_LIMIT);

    return res.status(200).json({
      data: pagedPosts,
      currentPage: Number(page),
      numberOfPages: Math.ceil(total / PAGE_LIMIT),
      mode,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Unable to fetch feed' });
  }
};

export const getTrendingTags = async (req, res) => {
  try {
    const posts = await PostMessage.find().select('tags likes comments shareCount');
    const scores = posts.reduce((acc, post) => {
      (post.tags || []).forEach((tag) => {
        acc[tag] = (acc[tag] || 0) + 1 + (post.likes?.length || 0) + getCommentCount(post) + (post.shareCount || 0);
      });
      return acc;
    }, {});

    const trending = Object.entries(scores)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([tag, score]) => ({ tag, score }));

    res.status(200).json(trending);
  } catch (error) {
    res.status(500).json({ message: 'Unable to fetch trending tags' });
  }
};

export const getPostsBySearch = async(req,res)=>{
    const {searchQuery,tags}=req.query;
    try{
        const title= new RegExp(searchQuery,"i");
        const tagList = tags ? tags.split(',').filter(Boolean) : [];
        const posts= await PostMessage.find({
          $or:[
            {title},
            {message:title},
            {tags:{$in:tagList}}
          ]
        }).populate('repostOf');
        res.status(200).json({data:posts.map(normalizePostDocument)});
    }
    catch(error){
        res.status(404).json({message:error.message});
    }
}

export const createPost= async (req,res)=>{
    const post= req.body;
    const normalizedPost = mapPostInput(post);
    const newPost = new PostMessage({
      ...normalizedPost,
      creator: req.userId,
      name: post.name,
      createdAt: new Date().toISOString()
    });
    try{
        await newPost.save();
        const populatedPost = await PostMessage.findById(newPost._id).populate('repostOf');
        res.status(201).json(normalizePostDocument(populatedPost));
    } catch(error){
        res.status(409).json({message:error});
    }
}

export const updatePost=async(req,res)=>{
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(404).send(`No post with id: ${id}`);
    const existingPost = await PostMessage.findById(id);
    if (!existingPost) return res.status(404).send(`No post with id: ${id}`);

    const updatedFields = mapPostInput(req.body);
    const updatedPost = await PostMessage.findByIdAndUpdate(
      id,
      { ...existingPost.toObject(), ...updatedFields, name: req.body.name || existingPost.name },
      { new: true }
    ).populate('repostOf');

    res.json(normalizePostDocument(updatedPost));
}

export const deletePost= async(req,res) => {
    const {id}=req.params;
    if(!mongoose.Types.ObjectId.isValid(id)) return res.status(404).send('No post with that id');
    await PostMessage.findByIdAndRemove(id);
    res.json({message:'Post deleted Sucessfully'});
}

export const likePost= async(req,res)=>{
    const {id}=req.params;
    if(!req.userId) return res.status(401).json({message:'Unauthenticated'});
    if(!mongoose.Types.ObjectId.isValid(id)) return res.status(404).send('No post with that id');
    const post=await PostMessage.findById(id);
    const index=post.likes.findIndex((userId)=>userId=== String(req.userId));
    if(index===-1){
        post.likes.push(req.userId)
        await createNotification({
          userId: post.creator,
          actorId: req.userId,
          type: 'like',
          entityType: 'post',
          entityId: post._id,
          metadata: { postTitle: post.title }
        });
    }else{
        post.likes= post.likes.filter((userId)=>userId!== String(req.userId));
    }

    const updatedPost=await PostMessage.findByIdAndUpdate(id,post,{new:true}).populate('repostOf');
    res.status(200).json(normalizePostDocument(updatedPost));
}

export const commentPost=async(req,res)=>{
    const {id}=req.params;
    const {text,parentId}=req.body;
    const post=await PostMessage.findById(id);

    const newComment = {
      _id: new mongoose.Types.ObjectId(),
      userId: String(req.userId),
      userName: req.body.userName,
      text,
      parentId: parentId || null,
      createdAt: new Date().toISOString(),
    };

    post.comments.push(newComment);
    const updatedPost= await PostMessage.findByIdAndUpdate(id,post,{new:true}).populate('repostOf');

    await createNotification({
      userId: post.creator,
      actorId: req.userId,
      type: parentId ? 'reply' : 'comment',
      entityType: 'post',
      entityId: post._id,
      metadata: {
        postTitle: post.title,
        commentText: text,
      }
    });

    res.json(normalizePostDocument(updatedPost));
}

export const toggleSavePost = async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    const postId = String(req.params.id);
    const isSaved = user.savedPosts.includes(postId);

    user.savedPosts = isSaved
      ? user.savedPosts.filter((savedPostId) => savedPostId !== postId)
      : [...user.savedPosts, postId];

    await user.save();
    res.status(200).json({ savedPosts: user.savedPosts, saved: !isSaved });
  } catch (error) {
    res.status(400).json({ message: 'Unable to update saved posts' });
  }
};

export const repostPost = async (req, res) => {
  try {
    const originalPost = await PostMessage.findById(req.params.id);

    if (!originalPost) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const currentUser = await User.findById(req.userId);
    const repost = await PostMessage.create({
      title: originalPost.title,
      message: req.body.message || '',
      name: currentUser?.name || req.body.name,
      creator: req.userId,
      tags: originalPost.tags,
      selectedFile: originalPost.selectedFile,
      media: normalizeMedia(originalPost),
      repostOf: originalPost._id,
      createdAt: new Date().toISOString(),
    });

    originalPost.shareCount = (originalPost.shareCount || 0) + 1;
    await originalPost.save();

    await createNotification({
      userId: originalPost.creator,
      actorId: req.userId,
      type: 'repost',
      entityType: 'post',
      entityId: originalPost._id,
      metadata: { postTitle: originalPost.title }
    });

    const populatedRepost = await PostMessage.findById(repost._id).populate('repostOf');
    return res.status(201).json(normalizePostDocument(populatedRepost));
  } catch (error) {
    return res.status(400).json({ message: 'Unable to repost' });
  }
};
