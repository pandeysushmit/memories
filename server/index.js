import express from 'express';
import bodyParser from 'body-parser';
import cors from 'cors';
import mongoose from 'mongoose';
import http from 'http';
import { Server } from 'socket.io';
import postRouters from './routes/posts.js';
import userRouters from './routes/users.js';
import chatRouters from './routes/chat.js';
import notificationRouters from './routes/notifications.js';
import reportRouters from './routes/reports.js';
import dotenv from 'dotenv';
import Conversation from './models/conversation.js';
import { getUserIdFromToken } from './utils/auth.js';
import { emitChatMessage, persistMessage, setChatSocketServer } from './controllers/chat.js';
import { setNotificationSocketServer } from './utils/notificationHelpers.js';
//We can remove const wala thing see index.js type
const app=express();
dotenv.config();
app.use(bodyParser.json({limit: "30mb",extended: true}));
app.use(bodyParser.urlencoded({limit: "30mb",extended: true}));
app.use(cors());//cors policy 
app.use('/posts',postRouters);
app.use('/user',userRouters);
app.use('/chat',chatRouters);
app.use('/notifications', notificationRouters);
app.use('/reports', reportRouters);
// const CONNECTIONURL="mongodb://0.0.0.0:27017/memories_db";
mongoose.set("strictQuery",false);//strictQuery is deprecated in mongo 6.0
const PORT= process.env.PORT || 5000;
const httpServer = http.createServer(app);
const io = new Server(httpServer, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST'],
    },
    maxHttpBufferSize: 3e7,
});

setChatSocketServer(io);
setNotificationSocketServer(io);

io.use((socket, next) => {
    try {
        const token = socket.handshake.auth?.token;
        const userId = getUserIdFromToken(token ? `Bearer ${token}` : '');

        if (!userId) {
            return next(new Error('Unauthenticated'));
        }

        socket.userId = String(userId);
        return next();
    } catch (error) {
        return next(new Error('Unauthenticated'));
    }
});

io.on('connection', (socket) => {
    socket.join(socket.userId);

    socket.on('chat:join', async ({ conversationId }) => {
        if (!conversationId) {
            socket.emit('chat:error', { message: 'Conversation id is required' });
            return;
        }

        try {
            const conversation = await Conversation.findById(conversationId);
            if (!conversation || !conversation.participants.includes(socket.userId)) {
                socket.emit('chat:error', { message: 'Unauthorized conversation access' });
                return;
            }

            socket.join(`conversation:${conversationId}`);
        } catch (error) {
            socket.emit('chat:error', { message: 'Unable to join conversation' });
        }
    });

    socket.on('chat:send', async ({ conversationId, recipientId, body, attachment, sharedPost }) => {
        try {
            const { conversation, message } = await persistMessage({
                senderId: socket.userId,
                recipientId,
                body,
                conversationId,
                attachment,
                sharedPost,
            });

            emitChatMessage(conversation, message);
        } catch (error) {
            socket.emit('chat:error', { message: error.message || 'Unable to send message' });
        }
    });
});

mongoose.connect(process.env.CONNECTION_URL)
    .then(()=>httpServer.listen(PORT,()=>console.log('Server running on :'+ PORT)))
    .catch((error)=> console.log(error.message));
// mongoose.set('useFindAndModify',false);this is deprecated in mongo 6.0
