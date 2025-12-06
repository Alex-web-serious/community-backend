const mongoose = require('mongoose');

const MessageSchema = new mongoose.Schema({
  community_name: { type: String, required: true },
  username: { type: String, required: true },
  avatar_number: { type: Number, required: true },
  text: { type: String, required: true, maxlength: 500 },
  replyTo: {
    username: String,
    text: String
  },
  timestamp: { type: Date, default: Date.now }
});

// The third argument 'UsersChat' explicitly specifies the collection name
module.exports = mongoose.model('Message', MessageSchema, 'UsersChat');
