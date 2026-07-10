import mongoose from "mongoose";

const userSchema = mongoose.Schema({
    name: {type: String, required: true},
    email: {type: String, required: true},
    password: {type: String, required: false},
    id: {type: String},
    handle: { type: String, required: true, unique: true },
    bio: { type: String, default: '' },
    avatar: { type: String, default: '' },
    coverImage: { type: String, default: '' },
    followers: { type: [String], default: [] },
    following: { type: [String], default: [] },
    savedPosts: { type: [String], default: [] },
    blockedUsers: { type: [String], default: [] },
    isPrivate: { type: Boolean, default: false }
});
const User = mongoose.model("User", userSchema);
export default User;
