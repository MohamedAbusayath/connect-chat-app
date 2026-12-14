const mongoose = require("mongoose");

const refreshSessionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  tokenHash: { type: String, required: true, unique: true },
  sessionId: { type: String, required: true, unique: true },
  deviceName: { type: String, default: "Unknown device" },
  ipAddress: String,
  expiresAt: { type: Date, required: true },
  revokedAt: Date,
  lastUsedAt: { type: Date, default: Date.now },
}, { timestamps: true });

refreshSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("RefreshSession", refreshSessionSchema);
