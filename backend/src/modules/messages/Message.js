const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema({
  conversationId: { type: mongoose.Schema.Types.ObjectId, ref: "Conversation", required: true, index: true },
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  content: { type: String, required: true, trim: true, maxlength: 1000 },
  messageType: { type: String, enum: ["text", "image", "file"], default: "text" },
  attachments: [{ name: String, url: String, mimeType: String, size: Number }],
  clientMessageId: { type: String, trim: true, maxlength: 100 },
  replyTo: { type: mongoose.Schema.Types.ObjectId, ref: "Message", default: null },
  editedAt: Date,
  deletedAt: Date,
  deliveredTo: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
}, { timestamps: true });

messageSchema.index({ conversationId: 1, createdAt: 1, _id: 1 });
messageSchema.index(
  { conversationId: 1, senderId: 1, clientMessageId: 1 },
  { unique: true, partialFilterExpression: { clientMessageId: { $type: "string" } } }
);

module.exports = mongoose.model("Message", messageSchema);
