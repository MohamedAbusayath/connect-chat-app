const mongoose = require("mongoose");

const outboxEventSchema = new mongoose.Schema(
  {
    eventId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    eventType: {
      type: String,
      required: true,
      trim: true,
    },
    payload: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    occurredAt: {
      type: Date,
      default: Date.now,
    },
    correlationId: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      enum: ["pending", "processing", "published", "failed"],
      default: "pending",
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    nextAttemptAt: {
      type: Date,
      default: Date.now,
    },
    lockedAt: {
      type: Date,
      default: null,
    },
    lockedBy: {
      type: String,
      default: null,
    },
    claimToken: {
      type: String,
      default: null,
    },
    publishedAt: {
      type: Date,
      default: null,
    },
    lastError: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

outboxEventSchema.index({ status: 1, nextAttemptAt: 1 });
outboxEventSchema.index({ status: 1, lockedAt: 1 });

const OutboxEvent = mongoose.models.OutboxEvent || mongoose.model("OutboxEvent", outboxEventSchema);

module.exports = { OutboxEvent, outboxEventSchema };
