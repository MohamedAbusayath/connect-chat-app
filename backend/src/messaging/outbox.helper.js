const crypto = require("node:crypto");
const { OutboxEvent } = require("../models/OutboxEvent");

function isPlainObject(value) {
  if (typeof value !== "object" || value === null) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function generateEventId() {
  if (typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return crypto.randomBytes(16).toString("hex");
}

function resolveEventId(eventId) {
  if (eventId === undefined || eventId === null) {
    return generateEventId();
  }

  if (typeof eventId !== "string" || !eventId.trim()) {
    throw new Error("eventId must be a non-empty string when provided");
  }

  return eventId.trim();
}

function resolveCorrelationId(correlationId) {
  if (correlationId === undefined || correlationId === null) {
    return null;
  }
  if (typeof correlationId !== "string" || !correlationId.trim()) {
    throw new Error("correlationId must be a non-empty string when provided");
  }
  return correlationId.trim();
}

function resolveOccurredAt(occurredAt) {
  if (occurredAt === undefined) {
    return new Date();
  }
  if (
    occurredAt === null ||
    (typeof occurredAt !== "string" && typeof occurredAt !== "number" && !(occurredAt instanceof Date))
  ) {
    throw new Error("occurredAt must be a valid Date, timestamp, or date string");
  }
  const date = occurredAt instanceof Date ? new Date(occurredAt.getTime()) : new Date(occurredAt);
  if (Number.isNaN(date.getTime())) {
    throw new Error("occurredAt must be a valid date");
  }
  return date;
}

async function recordOutboxEvent({
  eventType,
  payload,
  correlationId,
  eventId,
  occurredAt,
  session = null,
  OutboxEventModel = OutboxEvent,
}) {
  if (typeof eventType !== "string" || !eventType.trim()) {
    throw new Error("eventType must be a non-empty string");
  }
  if (!isPlainObject(payload)) {
    throw new Error("payload must be a plain object");
  }

  const resolvedEventId = resolveEventId(eventId);
  const resolvedCorrelationId = resolveCorrelationId(correlationId);
  const resolvedOccurredAt = resolveOccurredAt(occurredAt);

  const doc = {
    eventId: resolvedEventId,
    eventType: eventType.trim(),
    payload,
    occurredAt: resolvedOccurredAt,
    correlationId: resolvedCorrelationId,
    status: "pending",
    nextAttemptAt: resolvedOccurredAt,
  };

  const options = session ? { session } : undefined;
  const created = await OutboxEventModel.create([doc], options);
  return Array.isArray(created) ? created[0] : created;
}

module.exports = { recordOutboxEvent, isPlainObject };
