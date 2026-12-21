const mongoose = require("mongoose");

const processedEventSchema = new mongoose.Schema(
  {
    eventId: {
      type: String,
      required: true,
      trim: true,
    },
    consumerName: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ["processing", "processed", "failed"],
      default: "processing",
    },
    claimToken: {
      type: String,
      default: null,
    },
    lockedAt: {
      type: Date,
      default: null,
    },
    processedAt: {
      type: Date,
      default: null,
    },
    lastError: {
      type: String,
      default: null,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

processedEventSchema.index({ eventId: 1, consumerName: 1 }, { unique: true });

const ProcessedEvent =
  mongoose.models.ProcessedEvent || mongoose.model("ProcessedEvent", processedEventSchema);

module.exports = { ProcessedEvent, processedEventSchema };
