const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { createEventPublisher } = require("../../src/messaging/event.publisher");

function createMockChannel({ publishReturn = true, confirmError = null, emitDrain = false } = {}) {
  const ch = new EventEmitter();
  ch.published = [];
  ch.waitForConfirmsCalled = 0;

  ch.publish = (exchange, routingKey, buffer, options) => {
    ch.published.push({ exchange, routingKey, buffer, options });
    if (!publishReturn && emitDrain) {
      setImmediate(() => ch.emit("drain"));
    }
    return publishReturn;
  };

  ch.waitForConfirms = async () => {
    ch.waitForConfirmsCalled += 1;
    if (confirmError) throw confirmError;
  };

  return ch;
}

const VALID_EVENT = {
  eventId: "evt-123",
  eventType: "order.placed",
  occurredAt: "2026-12-21T10:00:00.000Z",
  correlationId: "req-1",
  payload: { orderId: "ORD-1" },
};

test("publishes valid event and awaits broker confirmation", async () => {
  const ch = createMockChannel();
  const publisher = createEventPublisher({ channel: ch });

  const result = await publisher.publishEvent(VALID_EVENT);
  assert.deepEqual(result, { success: true, eventId: "evt-123", eventType: "order.placed" });
  assert.equal(ch.published.length, 1);
  assert.equal(ch.published[0].exchange, "connect.events");
  assert.equal(ch.published[0].routingKey, "order.placed");
  assert.equal(ch.published[0].options.persistent, true);
  assert.equal(ch.published[0].options.contentType, "application/json");
  assert.equal(ch.published[0].options.messageId, "evt-123");
  assert.equal(ch.waitForConfirmsCalled, 1);
});

test("rejects missing eventId, missing eventType, and invalid payload", async () => {
  const ch = createMockChannel();
  const publisher = createEventPublisher({ channel: ch });

  await assert.rejects(() => publisher.publishEvent({ ...VALID_EVENT, eventId: "" }), { code: "EVENT_VALIDATION_ERROR" });
  await assert.rejects(() => publisher.publishEvent({ ...VALID_EVENT, eventType: " " }), { code: "EVENT_VALIDATION_ERROR" });
  await assert.rejects(() => publisher.publishEvent({ ...VALID_EVENT, payload: null }), { code: "EVENT_VALIDATION_ERROR" });
  await assert.rejects(() => publisher.publishEvent({ ...VALID_EVENT, payload: [] }), { code: "EVENT_VALIDATION_ERROR" });
  await assert.rejects(() => publisher.publishEvent({ ...VALID_EVENT, occurredAt: "not-a-date" }), { code: "EVENT_VALIDATION_ERROR" });
  assert.equal(ch.published.length, 0);
});

test("rejects serialization failure", async () => {
  const ch = createMockChannel();
  const publisher = createEventPublisher({ channel: ch });
  const circular = {};
  circular.self = circular;

  await assert.rejects(
    () => publisher.publishEvent({ ...VALID_EVENT, payload: circular }),
    { code: "EVENT_SERIALIZATION_ERROR" }
  );
});

test("handles broker NACK from waitForConfirms", async () => {
  const ch = createMockChannel({ confirmError: new Error("Message NACKed") });
  const publisher = createEventPublisher({ channel: ch });

  await assert.rejects(() => publisher.publishEvent(VALID_EVENT), { code: "RABBITMQ_PUBLISH_ERROR" });
});

test("handles backpressure via drain event and channel closure", async () => {
  const chDrain = createMockChannel({ publishReturn: false, emitDrain: true });
  const pubDrain = createEventPublisher({ channel: chDrain });
  const res = await pubDrain.publishEvent(VALID_EVENT);
  assert.equal(res.success, true);

  const chClosed = createMockChannel({ publishReturn: false, emitDrain: false });
  const pubClosed = createEventPublisher({ channel: chClosed });
  setImmediate(() => chClosed.emit("close"));
  await assert.rejects(() => pubClosed.publishEvent(VALID_EVENT), { code: "RABBITMQ_CHANNEL_UNAVAILABLE" });
});
