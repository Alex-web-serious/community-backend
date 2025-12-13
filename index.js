const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);

const Message = require('./models/Message');

const app = express();
app.use(cors());
app.use(express.json());

// Health check route to verify server is running
app.get('/', (req, res) => {
  res.send('Chat Server is running');
});

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// MongoDB Connection
mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/chat-app')
  .then(() => console.log('MongoDB Connected to UsersChat collection'))
  .catch(err => console.error('MongoDB Connection Error:', err));

// Socket.io Logic
const roomUsers = new Map(); // room -> count

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('join_room', async (room) => {
    socket.join(room);

    // Update user count
    const count = (roomUsers.get(room) || 0) + 1;
    roomUsers.set(room, count);
    io.to(room).emit('room_users', count);

    // Load history
    try {
      const history = await Message.find({ community_name: room })
        .sort({ timestamp: -1 })
        .limit(50);
      socket.emit('history', history.reverse());
    } catch (e) {
      console.error(e);
    }
  });

  socket.on('send_message', async (data) => {
    const { room, text, username, avatar_number, replyTo } = data;

    const newMessage = new Message({
      community_name: room,
      username,
      avatar_number,
      text,
      replyTo
    });

    await newMessage.save();

    // Update community last_message_at in Supabase
    try {
      await supabase
        .from('communities')
        .update({ last_message_at: new Date().toISOString() })
        .eq('id', room);
    } catch (err) {
      console.error('Failed to update community timestamp:', err);
    }

    io.to(room).emit('receive_message', {
      id: newMessage._id,
      text,
      username,
      avatar_number,
      timestamp: newMessage.timestamp,
      replyTo
    });
  });

  socket.on('leave_room', (room) => {
    socket.leave(room);
    const count = Math.max(0, (roomUsers.get(room) || 1) - 1);
    roomUsers.set(room, count);
    io.to(room).emit('room_users', count);
  });

  socket.on('disconnect', () => {
    console.log('User disconnected');
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
