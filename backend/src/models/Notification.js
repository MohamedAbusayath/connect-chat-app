const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema({
  recipientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  type: { type: String, enum: ["message", "system"], default: "message" },
  conversationId: { type: mongoose.Schema.Types.ObjectId, ref: "Conversation", required: true },
  messageId: { type: mongoose.Schema.Types.ObjectId, ref: "Message", required: true },
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  readAt: Date,
}, { timestamps: true });

notificationSchema.index({ recipientId: 1, createdAt: -1 });
notificationSchema.index({ recipientId: 1, messageId: 1 }, { unique: true });

module.exports = mongoose.model("Notification", notificationSchema);
