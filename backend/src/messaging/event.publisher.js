const { once } = require("node:events");
const { EXCHANGE_NAME } = require("./topology");

function createTypedError(message, code, cause) {
  const error = new Error(message);
  error.code = code;
  if (cause) error.cause = cause;
  return error;
}

function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateEvent(event) {
  if (!isPlainObject(event)) {
    throw createTypedError("Event must be a non-null object", "EVENT_VALIDATION_ERROR");
  }
  if (typeof event.eventId !== "string" || !event.eventId.trim()) {
    throw createTypedError("Event must have a non-empty eventId", "EVENT_VALIDATION_ERROR");
  }
  if (typeof event.eventType !== "string" || !event.eventType.trim()) {
    throw createTypedError("Event must have a non-empty eventType", "EVENT_VALIDATION_ERROR");
  }
  if (!isPlainObject(event.payload)) {
    throw createTypedError("Event payload must be a non-null object", "EVENT_VALIDATION_ERROR");
  }
  if (event.occurredAt !== undefined) {
    const parsed = new Date(event.occurredAt).getTime();
    if (Number.isNaN(parsed)) {
      throw createTypedError("Event occurredAt must be a valid timestamp", "EVENT_VALIDATION_ERROR");
    }
  }
}

function serializeEvent(event) {
  try {
    return Buffer.from(JSON.stringify(event));
  } catch (error) {
    throw createTypedError(`Failed to serialize event: ${error.message}`, "EVENT_SERIALIZATION_ERROR", error);
  }
}

function createEventPublisher({ channel }) {
  if (!channel) {
    throw createTypedError("Channel is not available for event publishing", "RABBITMQ_CHANNEL_UNAVAILABLE");
  }

  async function waitForDrainOrClose() {
    await new Promise((resolve, reject) => {
      function cleanup() {
        channel.removeListener("drain", onDrain);
        channel.removeListener("close", onClose);
        channel.removeListener("error", onError);
      }
      function onDrain() {
        cleanup();
        resolve();
      }
      function onClose() {
        cleanup();
        reject(createTypedError("RabbitMQ publisher channel closed during backpressure", "RABBITMQ_CHANNEL_UNAVAILABLE"));
      }
      function onError(err) {
        cleanup();
        reject(createTypedError(`RabbitMQ publisher channel error: ${err.message}`, "RABBITMQ_PUBLISH_ERROR", err));
      }
      channel.once("drain", onDrain);
      channel.once("close", onClose);
      channel.once("error", onError);
    });
  }

  async function publishEvent(event) {
    validateEvent(event);
    const messageBuffer = serializeEvent(event);

    const eventId = event.eventId.trim();
    const eventType = event.eventType.trim();
    const timestampMs = event.occurredAt ? new Date(event.occurredAt).getTime() : Date.now();

    const headers = {
      "x-event-id": eventId,
      "x-event-type": eventType,
    };
    if (event.correlationId !== undefined && event.correlationId !== null) {
      headers["x-correlation-id"] = String(event.correlationId);
    }

    try {
      const canContinue = channel.publish(EXCHANGE_NAME, eventType, messageBuffer, {
        persistent: true,
        contentType: "application/json",
        messageId: eventId,
        timestamp: Math.floor(timestampMs / 1000),
        headers,
      });

      if (!canContinue) {
        await waitForDrainOrClose();
      }

      await channel.waitForConfirms();

      return {
        success: true,
        eventId,
        eventType,
      };
    } catch (error) {
      if (error.code === "RABBITMQ_CHANNEL_UNAVAILABLE" || error.code === "RABBITMQ_PUBLISH_ERROR") {
        throw error;
      }
      throw createTypedError(`Failed to publish event ${eventId}: ${error.message}`, "RABBITMQ_PUBLISH_ERROR", error);
    }
  }

  return { publishEvent };
}

module.exports = { createEventPublisher, validateEvent };
