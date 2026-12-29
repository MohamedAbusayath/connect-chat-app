const { handleMessageFailure, handleContentionRedelivery } = require("../retry.helper");
const defaultLogger = require("../../utils/logger");

function validateParsedEvent(event) {
  if (!event || typeof event !== "object" || Array.isArray(event)) {
    const err = new Error("Event must be a JSON object");
    err.isPermanent = true;
    throw err;
  }
  if (typeof event.eventId !== "string" || !event.eventId.trim()) {
    const err = new Error("Event must have a non-empty eventId");
    err.isPermanent = true;
    throw err;
  }
  if (typeof event.eventType !== "string" || !event.eventType.trim()) {
    const err = new Error("Event must have a non-empty eventType");
    err.isPermanent = true;
    throw err;
  }
  if (!event.payload || typeof event.payload !== "object" || Array.isArray(event.payload)) {
    const err = new Error("Event must have an object payload");
    err.isPermanent = true;
    throw err;
  }
}

function createBaseConsumer({
  queue,
  consumerName,
  consumerChannel,
  publisherChannel,
  idempotencyService,
  maxRetries = 3,
  logger = defaultLogger,
  processEvent,
}) {
  if (!queue) throw new Error("queue is required");
  if (!consumerName) throw new Error("consumerName is required");
  if (!consumerChannel) throw new Error("consumerChannel is required");
  if (!publisherChannel) throw new Error("publisherChannel is required");
  if (!idempotencyService) throw new Error("idempotencyService is required");
  if (typeof processEvent !== "function") throw new Error("processEvent handler is required");

  let consumerTag = null;

  async function handleMessage(message) {
    if (!message) return;

    let event = null;
    let claim = null;

    try {
      event = JSON.parse(message.content.toString());
      validateParsedEvent(event);

      claim = await idempotencyService.claimEvent({
        eventId: event.eventId.trim(),
        consumerName,
        metadata: { eventType: event.eventType.trim() },
      });

      if (!claim.claimed) {
        if (claim.reason === "already_processed") {
          logger.info("Already-processed event skipped", {
            consumerName,
            eventId: event.eventId,
            eventType: event.eventType,
          });
          consumerChannel.ack(message);
          return;
        }

        try {
          await handleContentionRedelivery({
            message,
            consumerChannel,
            publisherChannel,
            consumerName,
          });
        } catch (contentionError) {
          logger.error("Contention redelivery handoff failed; leaving message unacknowledged", {
            consumerName,
            queue,
            eventId: event.eventId,
            message: contentionError.message,
          });
        }
        return;
      }

      await processEvent(event, message);

      const completed = await idempotencyService.markProcessed({
        eventId: event.eventId.trim(),
        consumerName,
        claimToken: claim.claimToken,
      });
      if (!completed) {
        throw new Error("Idempotency claim ownership lost");
      }

      consumerChannel.ack(message);
    } catch (error) {
      if (claim?.claimed && event?.eventId) {
        await idempotencyService
          .markFailed({
            eventId: event.eventId.trim(),
            consumerName,
            claimToken: claim.claimToken,
            error,
          })
          .catch(() => {});
      }

      logger.error("Consumer processing failed", {
        consumerName,
        queue,
        eventId: event?.eventId || null,
        eventType: event?.eventType || null,
        message: error.message,
      });

      try {
        await handleMessageFailure({
          message,
          consumerChannel,
          publisherChannel,
          error,
          consumerName,
          maxRetries,
        });
      } catch (retryError) {
        logger.error("Retry/DLQ handoff failed; leaving message unacknowledged", {
          consumerName,
          queue,
          message: retryError.message,
        });
      }
    }
  }

  async function start() {
    const result = await consumerChannel.consume(queue, handleMessage, { noAck: false });
    consumerTag = result?.consumerTag || null;
    logger.info("RabbitMQ consumer started", { consumerName, queue, consumerTag });
    return { consumerTag };
  }

  async function stop() {
    if (consumerTag && typeof consumerChannel.cancel === "function") {
      await consumerChannel.cancel(consumerTag).catch(() => {});
      consumerTag = null;
    }
  }

  return { start, stop, handleMessage };
}

module.exports = { createBaseConsumer, validateParsedEvent };
