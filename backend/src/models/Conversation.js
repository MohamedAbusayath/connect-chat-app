const mongoose = require("mongoose");

const conversationSchema = new mongoose.Schema({
  type: { type: String, enum: ["direct", "group"], required: true },
  participants: [{ type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }],
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  directKey: { type: String, unique: true, sparse: true },
  groupName: { type: String, trim: true, maxlength: 80 },
  groupAvatar: { type: String, default: "" },
  admins: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  lastMessage: {
    content: String,
    senderId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    createdAt: Date,
  },
  lastActivityAt: { type: Date, default: Date.now, index: true },
}, { timestamps: true });

conversationSchema.index({ participants: 1, lastActivityAt: -1 });

module.exports = mongoose.model("Conversation", conversationSchema);
