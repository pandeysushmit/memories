import bcrypt from 'bcrypt';//hashing password
import jwt from 'jsonwebtoken';//for creating token safely if user is authenticated and leave the site
import User from '../models/user.js';
import PostMessage from '../models/postMessage.js';
import { createNotification } from '../utils/notificationHelpers.js';
import { normalizePostDocument } from '../utils/postHelpers.js';

const buildHandle = async (seed) => {
    const base = seed
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .slice(0, 18) || `user${Date.now().toString().slice(-5)}`;

    let handle = base;
    let index = 1;

    while (await User.findOne({ handle })) {
        handle = `${base}${index}`;
        index += 1;
    }

    return handle;
};

const sanitizeUser = (user) => ({
    ...user.toObject(),
    password: undefined,
});

export const signin = async (req,res)=>{
    const {email,password}=req.body;
    try{
        const existingUser=await User.findOne({email});

        if(!existingUser)
            return res.status(404).json({message:"User doesn't exist"});
        const isPasswordCorrect=await bcrypt.compare(password,existingUser.password);
        if(!isPasswordCorrect)
            return res.status(400).json({message:"Invalid Credentials"});
        const token= jwt.sign({email:existingUser.email,id: existingUser._id},'test',{expiresIn:"1h"});//test is secret key and expiresIn is time for which token is valid
        res.status(200).json({result:sanitizeUser(existingUser),token});
    }catch(error){
        res.status(500).json({message:"Something went wrong"});//500 is internal server error undefined
    }
}
export const signup = async (req,res)=>{
    const {email,password,confirmPassword,firstName,lastName}=req.body;
    try{
        const existingUser= await User.findOne({email});
        if(existingUser)
            return res.status(400).json({message:"User already exists"});

        if(password !== confirmPassword)
            return res.status(400).json({message:"Password don't match"});

        const hashedPassword= await bcrypt.hash(password,12);
        const handle = await buildHandle(`${firstName}${lastName}`);

        const result= await User.create({
            email,
            password:hashedPassword,
            name:`${firstName} ${lastName}`,
            handle,
            avatar:'',
            coverImage:'',
            bio:'',
        })

        const token =jwt.sign({email:result.email,id:result._id},'test',{expiresIn:'1hr'})
        res.status(201).json({result:sanitizeUser(result),token});
    }catch(error){
        res.status(500).json({message:"Something went wrong"});//500 is internal server error undefined
        console.log(error);
    }

};

export const getUsers = async (req, res) => {
    try {
        const searchQuery = req.query.search || '';
        const searchRegex = new RegExp(searchQuery, 'i');
        const users = await User.find({
            $or: [{ name: searchRegex }, { email: searchRegex }],
        }).select('_id name email id handle avatar followers following bio');

        const filteredUsers = users.filter((user) => String(user._id) !== String(req.userId) && String(user.id) !== String(req.userId));

        res.status(200).json(filteredUsers);
    } catch (error) {
        res.status(500).json({ message: 'Unable to fetch users' });
    }
};

export const getProfile = async (req, res) => {
    try {
        const profile = await User.findById(req.params.id).select('-password');

        if (!profile) {
            return res.status(404).json({ message: 'User not found' });
        }

        return res.status(200).json(profile);
    } catch (error) {
        return res.status(400).json({ message: 'Unable to fetch profile' });
    }
};

export const updateProfile = async (req, res) => {
    try {
        if (String(req.params.id) !== String(req.userId)) {
            return res.status(403).json({ message: 'You can only edit your own profile' });
        }

        const updates = {
            bio: req.body.bio ?? '',
            avatar: req.body.avatar ?? '',
            coverImage: req.body.coverImage ?? '',
            isPrivate: Boolean(req.body.isPrivate),
        };

        if (req.body.handle) {
            const existingHandle = await User.findOne({ handle: req.body.handle, _id: { $ne: req.userId } });
            if (existingHandle) {
                return res.status(409).json({ message: 'Handle already in use' });
            }
            updates.handle = req.body.handle;
        }

        const profile = await User.findByIdAndUpdate(req.userId, updates, { new: true }).select('-password');
        return res.status(200).json(profile);
    } catch (error) {
        return res.status(400).json({ message: 'Unable to update profile' });
    }
};

export const toggleFollowUser = async (req, res) => {
    try {
        const currentUserId = String(req.userId);
        const targetUserId = String(req.params.id);

        if (currentUserId === targetUserId) {
            return res.status(400).json({ message: 'You cannot follow yourself' });
        }

        const [currentUser, targetUser] = await Promise.all([
            User.findById(currentUserId),
            User.findById(targetUserId),
        ]);

        if (!currentUser || !targetUser) {
            return res.status(404).json({ message: 'User not found' });
        }

        const isFollowing = currentUser.following.includes(targetUserId);

        if (isFollowing) {
            currentUser.following = currentUser.following.filter((id) => id !== targetUserId);
            targetUser.followers = targetUser.followers.filter((id) => id !== currentUserId);
        } else {
            currentUser.following.push(targetUserId);
            targetUser.followers.push(currentUserId);
            await createNotification({
                userId: targetUserId,
                actorId: currentUserId,
                type: 'follow',
                entityType: 'user',
                entityId: targetUserId,
                metadata: {
                    actorName: currentUser.name,
                },
            });
        }

        await Promise.all([currentUser.save(), targetUser.save()]);

        return res.status(200).json({
            currentUser: sanitizeUser(currentUser),
            targetUser: sanitizeUser(targetUser),
            following: !isFollowing,
        });
    } catch (error) {
        return res.status(400).json({ message: 'Unable to update follow state' });
    }
};

export const getUserPosts = async (req, res) => {
    try {
        const posts = await PostMessage.find({ creator: String(req.params.id) })
            .sort({ createdAt: -1 })
            .populate('repostOf');

        return res.status(200).json(posts.map(normalizePostDocument));
    } catch (error) {
        return res.status(500).json({ message: 'Unable to fetch user posts' });
    }
};

export const getSuggestedUsers = async (req, res) => {
    try {
        const currentUser = await User.findById(req.userId);
        const suggestions = await User.find({
            _id: { $ne: req.userId },
            blockedUsers: { $nin: [String(req.userId)] },
        })
            .select('_id name email handle avatar followers')
            .limit(8);

        const filtered = suggestions.filter((user) => !currentUser?.following?.includes(String(user._id)));
        return res.status(200).json(filtered);
    } catch (error) {
        return res.status(500).json({ message: 'Unable to fetch user suggestions' });
    }
};

export const blockUser = async (req, res) => {
    try {
        const currentUser = await User.findById(req.userId);
        const targetUserId = String(req.params.id);

        if (!currentUser) {
            return res.status(404).json({ message: 'User not found' });
        }

        const isBlocked = currentUser.blockedUsers.includes(targetUserId);
        currentUser.blockedUsers = isBlocked
            ? currentUser.blockedUsers.filter((id) => id !== targetUserId)
            : [...currentUser.blockedUsers, targetUserId];

        await currentUser.save();

        return res.status(200).json({ blockedUsers: currentUser.blockedUsers });
    } catch (error) {
        return res.status(400).json({ message: 'Unable to update blocked users' });
    }
};
