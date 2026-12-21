const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  displayName: { type: String, default: "", trim: true, maxlength: 80 },
  username: { type: String, lowercase: true, trim: true, maxlength: 40 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  passwordHash: { type: String, required: true, select: false },
  profilePicture: { type: String, default: "" },
  profileImage: { type: String, default: "" },
  about: { type: String, default: "", maxlength: 160 },
  isActive: { type: Boolean, default: true },
  lastSeen: { type: Date, default: Date.now },
}, { timestamps: true });

userSchema.index({ name: "text", email: "text" });
userSchema.index(
  { username: 1 },
  { unique: true, partialFilterExpression: { username: { $type: "string" } } },
);

module.exports = mongoose.model("User", userSchema);
