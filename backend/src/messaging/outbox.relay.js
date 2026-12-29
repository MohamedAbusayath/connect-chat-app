const crypto = require("node:crypto");
const defaultLogger = require("../utils/logger");

function computeBackoffMs(attempts) {
  const baseMs = 1000;
  return Math.min(60000, baseMs * Math.pow(2, Math.max(0, attempts - 1)));
}

function createOutboxRelay({
  OutboxEvent,
  eventPublisher,
  pollIntervalMs = 1000,
  batchSize = 50,
  leaseMs = 30000,
  maxAttempts = 5,
  instanceId = crypto.randomUUID(),
  logger = defaultLogger,
}) {
  if (!OutboxEvent) throw new Error("OutboxEvent model is required");
  if (!eventPublisher || typeof eventPublisher.publishEvent !== "function") {
    throw new Error("eventPublisher with publishEvent() is required");
  }

  let timer = null;
  let isPolling = false;
  let stopped = false;

  async function claimNextEvent(now = new Date()) {
    const leaseExpiry = new Date(now.getTime() - leaseMs);
    const claimToken = crypto.randomUUID();

    return OutboxEvent.findOneAndUpdate(
      {
        $or: [
          { status: "pending", nextAttemptAt: { $lte: now } },
          { status: "processing", lockedAt: { $lte: leaseExpiry } },
        ],
      },
      {
        $set: {
          status: "processing",
          lockedAt: now,
          lockedBy: instanceId,
          claimToken,
        },
      },
      {
        sort: { nextAttemptAt: 1, createdAt: 1 },
        returnDocument: "after",
      }
    );
  }

  async function markPublished(event, claimToken) {
    return OutboxEvent.findOneAndUpdate(
      { _id: event._id, status: "processing", claimToken },
      {
        $set: {
          status: "published",
          publishedAt: new Date(),
          lockedAt: null,
          lockedBy: null,
          claimToken: null,
          lastError: null,
        },
      },
      { returnDocument: "after" }
    );
  }

  async function markFailed(event, claimToken, error) {
    const nextAttempts = (event.attempts || 0) + 1;
    const exhausted = nextAttempts >= maxAttempts;
    const nextAttemptAt = exhausted
      ? event.nextAttemptAt
      : new Date(Date.now() + computeBackoffMs(nextAttempts));

    return OutboxEvent.findOneAndUpdate(
      { _id: event._id, status: "processing", claimToken },
      {
        $set: {
          status: exhausted ? "failed" : "pending",
          attempts: nextAttempts,
          nextAttemptAt,
          lockedAt: null,
          lockedBy: null,
          claimToken: null,
          lastError: error?.message || "Unknown publish error",
        },
      },
      { returnDocument: "after" }
    );
  }

  async function processBatch() {
    if (stopped || isPolling) return { claimed: 0, published: 0, failed: 0 };
    isPolling = true;
    let claimed = 0;
    let published = 0;
    let failed = 0;

    try {
      for (let i = 0; i < batchSize; i += 1) {
        if (stopped) break;
        const event = await claimNextEvent(new Date());
        if (!event) break;

        claimed += 1;
        const claimToken = event.claimToken;

        try {
          await eventPublisher.publishEvent({
            eventId: event.eventId,
            eventType: event.eventType,
            occurredAt: event.occurredAt,
            correlationId: event.correlationId,
            payload: event.payload,
          });
          const updated = await markPublished(event, claimToken);
          if (updated) {
            published += 1;
          } else {
            logger.warn("Outbox relay lost ownership of claim before marking published", {
              eventId: event.eventId,
              claimToken,
            });
          }
        } catch (error) {
          failed += 1;
          logger.error("Outbox event publish failed", {
            eventId: event.eventId,
            eventType: event.eventType,
            message: error.message,
          });
          await markFailed(event, claimToken, error);
        }
      }

      return { claimed, published, failed };
    } finally {
      isPolling = false;
    }
  }

  function start() {
    stopped = false;
    if (timer) return;
    timer = setInterval(() => {
      processBatch().catch((err) => {
        logger.error("Outbox relay poll error", { message: err.message });
      });
    }, Math.max(100, Number(pollIntervalMs) || 1000));
    if (typeof timer.unref === "function") timer.unref();
  }

  function stop() {
    stopped = true;
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  return {
    start,
    stop,
    processBatch,
    claimNextEvent,
    markPublished,
    markFailed,
  };
}

module.exports = { createOutboxRelay };
