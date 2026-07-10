import mongoose from "mongoose";

const mediaSchema = mongoose.Schema({
    kind: { type: String, enum: ['image', 'video'], default: 'image' },
    url: { type: String, required: true },
    thumbnailUrl: { type: String, default: '' },
    width: { type: Number, default: null },
    height: { type: Number, default: null }
}, { _id: true });

const postSchema =mongoose.Schema({
    title: String,
    message: String,
    name:String,
    creator: String,
    tags: [String],
    selectedFile: String,
    media: {
        type: [mediaSchema],
        default: []
    },
    repostOf: {
        type: mongoose.Schema.Types.ObjectId,
        ref:'postMessage',
        default: null
    },
    shareCount: {
        type: Number,
        default: 0
    },
    likes: {
        type: [String],
        default:[]
    },
    comments:{
        type:[mongoose.Schema.Types.Mixed],
        default:[]
    },
    createdAt:{
        type:Date,
        default:new Date()
    },
    // created:{
    // type: mongoose.Schema.Types.ObjectId,
    // ref:'User'
// },
},{timestamps: true});
const postMessage =mongoose.model('postMessage',postSchema);

export default postMessage;
