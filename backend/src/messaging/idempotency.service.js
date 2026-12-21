const crypto = require("node:crypto");

function createIdempotencyService({ ProcessedEvent, leaseMs = 30000 }) {
  if (!ProcessedEvent) {
    throw new Error("ProcessedEvent model is required");
  }

  async function isProcessed(eventId, consumerName) {
    const existing = await ProcessedEvent.findOne({
      eventId,
      consumerName,
      status: "processed",
    });
    return Boolean(existing);
  }

  async function claimEvent({ eventId, consumerName, metadata = {}, now = new Date() }) {
    if (!eventId || !consumerName) {
      throw new Error("eventId and consumerName are required");
    }

    const claimToken = crypto.randomUUID();
    const leaseExpiry = new Date(now.getTime() - leaseMs);

    try {
      const record = await ProcessedEvent.create({
        eventId,
        consumerName,
        status: "processing",
        claimToken,
        lockedAt: now,
        metadata,
      });
      return { claimed: true, claimToken, record };
    } catch (error) {
      if (error?.code !== 11000) {
        throw error;
      }

      const recovered = await ProcessedEvent.findOneAndUpdate(
        {
          eventId,
          consumerName,
          $or: [
            { status: "failed" },
            { status: "processing", lockedAt: { $lte: leaseExpiry } },
          ],
        },
        {
          $set: {
            status: "processing",
            claimToken,
            lockedAt: now,
            lastError: null,
            metadata,
          },
        },
        { returnDocument: "after" }
      );

      if (recovered) {
        return { claimed: true, claimToken, record: recovered, recovered: true };
      }

      const existing = await ProcessedEvent.findOne({ eventId, consumerName });
      if (existing && existing.status === "processed") {
        return { claimed: false, reason: "already_processed" };
      }

      return { claimed: false, reason: "in_flight" };
    }
  }

  async function markProcessed({ eventId, consumerName, claimToken }) {
    return ProcessedEvent.findOneAndUpdate(
      { eventId, consumerName, status: "processing", claimToken },
      {
        $set: {
          status: "processed",
          processedAt: new Date(),
          lockedAt: null,
          claimToken: null,
          lastError: null,
        },
      },
      { returnDocument: "after" }
    );
  }

  async function markFailed({ eventId, consumerName, claimToken, error }) {
    return ProcessedEvent.findOneAndUpdate(
      { eventId, consumerName, status: "processing", claimToken },
      {
        $set: {
          status: "failed",
          lockedAt: null,
          claimToken: null,
          lastError: error?.message || "Unknown processing error",
        },
      },
      { returnDocument: "after" }
    );
  }

  return {
    isProcessed,
    claimEvent,
    markProcessed,
    markFailed,
  };
}

module.exports = { createIdempotencyService };
