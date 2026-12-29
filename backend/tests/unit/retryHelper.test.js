const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { handleMessageFailure, handleContentionRedelivery, resolveRetryRoutingKey } = require("../../src/messaging/retry.helper");

function createMockChannels({ publishReturn = true, emitDrain = false, confirmError = null } = {}) {
  const published = [];
  const acked = [];

  const publisherChannel = new EventEmitter();
  publisherChannel.publish = (exchange, routingKey, content, options) => {
    published.push({ exchange, routingKey, content, options });
    if (!publishReturn && emitDrain) {
      setImmediate(() => publisherChannel.emit("drain"));
    }
    return publishReturn;
  };
  publisherChannel.waitForConfirms = async () => {
    if (confirmError) throw confirmError;
  };

  const consumerChannel = {
    ack(msg) {
      acked.push(msg);
    },
  };

  return { publisherChannel, consumerChannel, published, acked };
}

function makeMessage({ routingKey = "payment.succeeded", headers = {}, content = '{"eventId":"evt-1"}' } = {}) {
  return {
    fields: { routingKey },
    properties: {
      contentType: "application/json",
      messageId: "evt-1",
      correlationId: "corr-1",
      headers,
    },
    content: Buffer.from(content),
  };
}

test("routes 1st, 2nd, and 3rd failures to 5s, 30s, and 2m retry queues preserving metadata", async () => {
  const { publisherChannel, consumerChannel, published, acked } = createMockChannels();

  const r1 = await handleMessageFailure({
    message: makeMessage(),
    consumerChannel,
    publisherChannel,
    error: new Error("Transient 1"),
    consumerName: "notification",
  });
  assert.equal(r1.routingKey, "retry.5s");
  assert.equal(published[0].options.headers["x-original-routing-key"], "payment.succeeded");

  const r2 = await handleMessageFailure({
    message: makeMessage({ headers: { "x-retry-count": 1, "x-original-routing-key": "payment.succeeded" } }),
    consumerChannel,
    publisherChannel,
    error: new Error("Transient 2"),
    consumerName: "notification",
  });
  assert.equal(r2.routingKey, "retry.30s");

  const r3 = await handleMessageFailure({
    message: makeMessage({ headers: { "x-retry-count": 2, "x-original-routing-key": "payment.succeeded" } }),
    consumerChannel,
    publisherChannel,
    error: new Error("Transient 3"),
    consumerName: "notification",
  });
  assert.equal(r3.routingKey, "retry.2m");
  assert.equal(acked.length, 3);
});

test("resolves consumer-specific retry routing keys for all 4 consumers", () => {
  assert.equal(resolveRetryRoutingKey("notification", 0), "retry.5s");
  assert.equal(resolveRetryRoutingKey("chat-event", 0), "connect.chat.events.retry.5s");
  assert.equal(resolveRetryRoutingKey("invoice", 1), "connect.invoices.retry.30s");
  assert.equal(resolveRetryRoutingKey("payment-reconcile", 2), "connect.payments.reconcile.retry.2m");
  assert.throws(() => resolveRetryRoutingKey("unknown-consumer", 0), {
    message: /Unsupported consumerName/,
  });
});

test("rejects unknown consumerName without publishing or ACKing", async () => {
  const { publisherChannel, consumerChannel, published, acked } = createMockChannels();

  await assert.rejects(
    () =>
      handleMessageFailure({
        message: makeMessage(),
        consumerChannel,
        publisherChannel,
        error: new Error("Failure"),
        consumerName: "unknown-consumer",
      }),
    { message: /Unsupported consumerName/ }
  );
  assert.equal(published.length, 0);
  assert.equal(acked.length, 0);
});

test("malformed x-contention-count headers route directly to DLQ with invalid_contention_count", async () => {
  const { publisherChannel, consumerChannel, published, acked } = createMockChannels();

  for (const badVal of ["abc", -3, 1.5, Infinity, null]) {
    const res = await handleContentionRedelivery({
      message: makeMessage({ headers: { "x-contention-count": badVal } }),
      consumerChannel,
      publisherChannel,
      consumerName: "notification",
    });
    assert.equal(res.action, "dlq");
    assert.equal(res.exchange, "connect.dlx");
    assert.equal(res.failureReason, "invalid_contention_count");
  }
  assert.equal(published.length, 5);
  assert.equal(published[0].options.headers["x-failure-reason"], "invalid_contention_count");
  assert.equal(published[0].options.headers["x-contention-count"], undefined);
  assert.equal(acked.length, 5);
});

test("malformed x-retry-count headers route directly to DLQ with invalid_retry_count", async () => {
  const { publisherChannel, consumerChannel, published, acked } = createMockChannels();

  for (const badVal of ["abc", -1, 2.5, Infinity, null]) {
    const res = await handleMessageFailure({
      message: makeMessage({ headers: { "x-retry-count": badVal, "x-custom": "keep-me" } }),
      consumerChannel,
      publisherChannel,
      error: new Error("Boom"),
      consumerName: "notification",
    });
    assert.equal(res.action, "dlq");
    assert.equal(res.exchange, "connect.dlx");
    assert.equal(res.failureReason, "invalid_retry_count");
  }
  assert.equal(published.length, 5);
  assert.equal(published[0].options.headers["x-failure-reason"], "invalid_retry_count");
  assert.equal(published[0].options.headers["x-custom"], "keep-me");
  assert.equal(published[0].options.headers["x-retry-count"], undefined);
  assert.equal(acked.length, 5);
});

test("handles backpressure drain, error, close, and timeout", async () => {
  const drainMocks = createMockChannels({ publishReturn: false, emitDrain: true });
  const res = await handleMessageFailure({
    message: makeMessage(),
    consumerChannel: drainMocks.consumerChannel,
    publisherChannel: drainMocks.publisherChannel,
    error: new Error("Transient"),
    consumerName: "chat-event",
  });
  assert.equal(res.routingKey, "connect.chat.events.retry.5s");
  assert.equal(drainMocks.acked.length, 1);
  assert.equal(drainMocks.publisherChannel.listenerCount("drain"), 0);
  assert.equal(drainMocks.publisherChannel.listenerCount("close"), 0);
  assert.equal(drainMocks.publisherChannel.listenerCount("error"), 0);

  const errorMocks = createMockChannels({ publishReturn: false, emitDrain: false });
  setImmediate(() => errorMocks.publisherChannel.emit("error", new Error("Channel failure")));
  await assert.rejects(
    () =>
      handleMessageFailure({
        message: makeMessage(),
        consumerChannel: errorMocks.consumerChannel,
        publisherChannel: errorMocks.publisherChannel,
        error: new Error("Transient"),
        consumerName: "invoice",
      }),
    { message: "Channel failure" }
  );
  assert.equal(errorMocks.acked.length, 0);
  assert.equal(errorMocks.publisherChannel.listenerCount("drain"), 0);
  assert.equal(errorMocks.publisherChannel.listenerCount("close"), 0);
  assert.equal(errorMocks.publisherChannel.listenerCount("error"), 0);

  const closedMocks = createMockChannels({ publishReturn: false, emitDrain: false });
  setImmediate(() => closedMocks.publisherChannel.emit("close"));
  await assert.rejects(
    () =>
      handleMessageFailure({
        message: makeMessage(),
        consumerChannel: closedMocks.consumerChannel,
        publisherChannel: closedMocks.publisherChannel,
        error: new Error("Transient"),
        consumerName: "invoice",
      }),
    { message: "RabbitMQ publisher channel closed during backpressure" }
  );
  assert.equal(closedMocks.acked.length, 0);
  assert.equal(closedMocks.publisherChannel.listenerCount("drain"), 0);
  assert.equal(closedMocks.publisherChannel.listenerCount("close"), 0);
  assert.equal(closedMocks.publisherChannel.listenerCount("error"), 0);

  const timeoutMocks = createMockChannels({ publishReturn: false, emitDrain: false });
  await assert.rejects(
    () =>
      handleMessageFailure({
        message: makeMessage(),
        consumerChannel: timeoutMocks.consumerChannel,
        publisherChannel: timeoutMocks.publisherChannel,
        error: new Error("Transient"),
        consumerName: "invoice",
        drainTimeoutMs: 20,
      }),
    { message: "RabbitMQ publisher backpressure drain timed out" }
  );
  assert.equal(timeoutMocks.acked.length, 0);
  assert.equal(timeoutMocks.publisherChannel.listenerCount("drain"), 0);
  assert.equal(timeoutMocks.publisherChannel.listenerCount("close"), 0);
  assert.equal(timeoutMocks.publisherChannel.listenerCount("error"), 0);
});

test("rejects safely without ACKing when publisher channel is already closed", async () => {
  const { publisherChannel, consumerChannel, acked } = createMockChannels();
  publisherChannel.publish = () => {
    throw new Error("Channel closed");
  };

  await assert.rejects(
    () =>
      handleMessageFailure({
        message: makeMessage(),
        consumerChannel,
        publisherChannel,
        error: new Error("Transient"),
        consumerName: "notification",
      }),
    { message: "Channel closed" }
  );
  assert.equal(acked.length, 0);
});

test("malformed x-contention-count headers route directly to DLQ with invalid_contention_count", async () => {
  const { publisherChannel, consumerChannel, published, acked } = createMockChannels();

  for (const badVal of ["abc", -3, 1.5, Infinity, null]) {
    const res = await handleContentionRedelivery({
      message: makeMessage({ headers: { "x-contention-count": badVal } }),
      consumerChannel,
      publisherChannel,
      consumerName: "notification",
    });
    assert.equal(res.action, "dlq");
    assert.equal(res.exchange, "connect.dlx");
    assert.equal(res.failureReason, "invalid_contention_count");
  }
  assert.equal(published.length, 5);
  assert.equal(published[0].options.headers["x-failure-reason"], "invalid_contention_count");
  assert.equal(published[0].options.headers["x-contention-count"], undefined);
  assert.equal(acked.length, 5);
});

test("malformed x-retry-count headers route directly to DLQ with invalid_retry_count", async () => {
  const { publisherChannel, consumerChannel, published, acked } = createMockChannels();

  for (const badVal of ["abc", -1, 2.5, Infinity, null]) {
    const res = await handleMessageFailure({
      message: makeMessage({ headers: { "x-retry-count": badVal, "x-custom": "keep-me" } }),
      consumerChannel,
      publisherChannel,
      error: new Error("Boom"),
      consumerName: "notification",
    });
    assert.equal(res.action, "dlq");
    assert.equal(res.exchange, "connect.dlx");
    assert.equal(res.failureReason, "invalid_retry_count");
  }
  assert.equal(published.length, 5);
  assert.equal(published[0].options.headers["x-failure-reason"], "invalid_retry_count");
  assert.equal(published[0].options.headers["x-custom"], "keep-me");
  assert.equal(published[0].options.headers["x-retry-count"], undefined);
  assert.equal(acked.length, 5);
});

test("routes to DLQ after max retries or on malformed JSON, and does not ACK on NACK", async () => {
  const { publisherChannel, consumerChannel, acked } = createMockChannels();

  const exhausted = await handleMessageFailure({
    message: makeMessage({ headers: { "x-retry-count": 3, "x-original-routing-key": "order.placed" } }),
    consumerChannel,
    publisherChannel,
    error: new Error("Still failing"),
    consumerName: "invoice",
  });
  assert.equal(exhausted.action, "dlq");
  assert.equal(exhausted.routingKey, "order.placed");

  const malformed = await handleMessageFailure({
    message: makeMessage({ content: "{bad-json" }),
    consumerChannel,
    publisherChannel,
    error: new SyntaxError("Unexpected token"),
    consumerName: "notification",
  });
  assert.equal(malformed.action, "dlq");
  assert.equal(acked.length, 2);

  const nackMocks = createMockChannels({ confirmError: new Error("Broker NACK") });
  await assert.rejects(
    () =>
      handleMessageFailure({
        message: makeMessage(),
        consumerChannel: nackMocks.consumerChannel,
        publisherChannel: nackMocks.publisherChannel,
        error: new Error("Downstream error"),
        consumerName: "notification",
      }),
    { message: "Broker NACK" }
  );
  assert.equal(nackMocks.acked.length, 0);
});
