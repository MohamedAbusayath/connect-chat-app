const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { createNotificationConsumer } = require("../../src/messaging/consumers/notification.consumer");
const { createChatEventConsumer } = require("../../src/messaging/consumers/chat-event.consumer");
const { createInvoiceConsumer } = require("../../src/messaging/consumers/invoice.consumer");
const { createPaymentReconcileConsumer } = require("../../src/messaging/consumers/payment-reconcile.consumer");

function createMockIdempotency({ claimResult, markProcessedResult = { status: "processed" } } = {}) {
  const processed = new Set();
  return {
    async claimEvent({ eventId, consumerName }) {
      if (claimResult) return claimResult;
      const key = `${consumerName}:${eventId}`;
      if (processed.has(key)) return { claimed: false, reason: "already_processed" };
      return { claimed: true, claimToken: `tok-${key}` };
    },
    async markProcessed({ eventId, consumerName }) {
      if (markProcessedResult === null) return null;
      processed.add(`${consumerName}:${eventId}`);
      return markProcessedResult;
    },
    async markFailed() {},
  };
}

function createMockChannels({ confirmError = null } = {}) {
  const published = [];
  const acked = [];

  const publisherChannel = new EventEmitter();
  publisherChannel.publish = (exchange, routingKey, content, options) => {
    published.push({ exchange, routingKey, content, options });
    return true;
  };
  publisherChannel.waitForConfirms = async () => {
    if (confirmError) throw confirmError;
  };

  const consumerChannel = {
    ack(msg) {
      acked.push(msg);
    },
    async consume() {
      return { consumerTag: "ctag-1" };
    },
    async cancel() {},
  };

  return { publisherChannel, consumerChannel, published, acked };
}

function makeMessage(body, routingKey = "order.placed") {
  return {
    fields: { routingKey },
    properties: { contentType: "application/json", messageId: body?.eventId, headers: {} },
    content: Buffer.from(typeof body === "string" ? body : JSON.stringify(body)),
  };
}

test("notification consumer emits Socket.IO notifications and deduplicates", async () => {
  const { publisherChannel, consumerChannel, acked } = createMockChannels();
  const idempotencyService = createMockIdempotency();
  const emitted = [];
  const io = {
    to(room) {
      return {
        emit(event, data) {
          emitted.push({ room, event, data });
        },
      };
    },
  };

  const consumer = createNotificationConsumer({
    consumerChannel,
    publisherChannel,
    idempotencyService,
    io,
  });

  const msg = makeMessage({
    eventId: "evt-n1",
    eventType: "order.placed",
    payload: { orderId: "ORD-1", orderNumber: "ORD-001", customerId: "C1", sellerId: "S1" },
  });

  await consumer.handleMessage(msg);
  await consumer.handleMessage(msg);

  assert.equal(emitted.length, 2);
  assert.equal(acked.length, 2);
});

test("chat-event and invoice consumers prevent duplicate side effects", async () => {
  const { publisherChannel, consumerChannel, acked } = createMockChannels();
  const idempotencyService = createMockIdempotency();
  let chatCalls = 0;
  let invoiceCalls = 0;

  const chatConsumer = createChatEventConsumer({
    consumerChannel,
    publisherChannel,
    idempotencyService,
    messageService: {
      async createOrderEventMessage() {
        chatCalls += 1;
      },
    },
  });

  const invoiceConsumer = createInvoiceConsumer({
    consumerChannel,
    publisherChannel,
    idempotencyService,
    invoiceService: {
      async generateForOrder() {
        invoiceCalls += 1;
      },
    },
  });

  const msg = makeMessage({
    eventId: "evt-shared",
    eventType: "order.confirmed",
    payload: {
      conversationId: "conv-1",
      senderId: "S1",
      order: { _id: "ORD-1", orderStatus: "confirmed" },
      shop: { _id: "SHOP-1" },
    },
  });

  await chatConsumer.handleMessage(msg);
  await chatConsumer.handleMessage(msg);
  await invoiceConsumer.handleMessage(msg);
  await invoiceConsumer.handleMessage(msg);

  assert.equal(chatCalls, 1);
  assert.equal(invoiceCalls, 1);
  assert.equal(acked.length, 4);
});

test("payment-reconcile consumer delegates to trusted verifyPayment and routes failures to retry", async () => {
  const { publisherChannel, consumerChannel, published, acked } = createMockChannels();
  const idempotencyService = createMockIdempotency();
  let verifyCalls = 0;

  const consumer = createPaymentReconcileConsumer({
    consumerChannel,
    publisherChannel,
    idempotencyService,
    paymentService: {
      async verifyPayment() {
        verifyCalls += 1;
        throw new Error("Cashfree timeout");
      },
    },
  });

  await consumer.handleMessage(
    makeMessage(
      { eventId: "evt-p1", eventType: "payment.reconcile", payload: { orderId: "ORD-1", customerId: "C1" } },
      "payment.reconcile"
    )
  );

  assert.equal(verifyCalls, 1);
  assert.equal(published.length, 1);
  assert.equal(published[0].routingKey, "connect.payments.reconcile.retry.5s");
  assert.equal(acked.length, 1);
});

test("invalid JSON routes to DLQ and publisher NACK leaves message unacknowledged", async () => {
  const dlqMocks = createMockChannels();
  const consumerOk = createNotificationConsumer({
    consumerChannel: dlqMocks.consumerChannel,
    publisherChannel: dlqMocks.publisherChannel,
    idempotencyService: createMockIdempotency(),
  });

  await consumerOk.handleMessage(makeMessage("{invalid-json"));
  assert.equal(dlqMocks.published[0].exchange, "connect.dlx");
  assert.equal(dlqMocks.acked.length, 1);

  const nackMocks = createMockChannels({ confirmError: new Error("Broker NACK") });
  const consumerFail = createNotificationConsumer({
    consumerChannel: nackMocks.consumerChannel,
    publisherChannel: nackMocks.publisherChannel,
    idempotencyService: createMockIdempotency(),
  });

  await consumerFail.handleMessage(makeMessage("{invalid-json"));
  assert.equal(nackMocks.acked.length, 0);
});

test("active in-flight claim and claim ownership loss route to retry instead of ACKing as processed", async () => {
  const inFlightMocks = createMockChannels();
  const inFlightConsumer = createNotificationConsumer({
    consumerChannel: inFlightMocks.consumerChannel,
    publisherChannel: inFlightMocks.publisherChannel,
    idempotencyService: createMockIdempotency({ claimResult: { claimed: false, reason: "in_flight" } }),
  });

  await inFlightConsumer.handleMessage(
    makeMessage({ eventId: "evt-inf", eventType: "order.placed", payload: { orderId: "1" } })
  );
  assert.equal(inFlightMocks.published.length, 1);
  assert.equal(inFlightMocks.published[0].routingKey, "retry.5s");
  assert.equal(inFlightMocks.published[0].options.headers["x-retry-count"], undefined);
  assert.equal(inFlightMocks.published[0].options.headers["x-contention-count"], 1);
  assert.equal(inFlightMocks.acked.length, 1);

  const inFlightFailMocks = createMockChannels({ confirmError: new Error("Broker NACK") });
  const inFlightFailConsumer = createNotificationConsumer({
    consumerChannel: inFlightFailMocks.consumerChannel,
    publisherChannel: inFlightFailMocks.publisherChannel,
    idempotencyService: createMockIdempotency({ claimResult: { claimed: false, reason: "in_flight" } }),
  });
  await inFlightFailConsumer.handleMessage(
    makeMessage({ eventId: "evt-inf-fail", eventType: "order.placed", payload: { orderId: "1" } })
  );
  assert.equal(inFlightFailMocks.acked.length, 0);

  const lostMocks = createMockChannels();
  const lostConsumer = createNotificationConsumer({
    consumerChannel: lostMocks.consumerChannel,
    publisherChannel: lostMocks.publisherChannel,
    idempotencyService: createMockIdempotency({ markProcessedResult: null }),
  });

  await lostConsumer.handleMessage(
    makeMessage({ eventId: "evt-lost", eventType: "order.placed", payload: { orderId: "1" } })
  );
  assert.equal(lostMocks.published.length, 1);
  assert.equal(lostMocks.published[0].routingKey, "retry.5s");
  assert.equal(lostMocks.acked.length, 1);
});

test("malformed consumer payloads route to DLQ instead of being marked processed", async () => {
  const { publisherChannel, consumerChannel, published, acked } = createMockChannels();
  const chatConsumer = createChatEventConsumer({
    consumerChannel,
    publisherChannel,
    idempotencyService: createMockIdempotency(),
    messageService: { async createOrderEventMessage() {} },
  });

  await chatConsumer.handleMessage(
    makeMessage({ eventId: "evt-bad-payload", eventType: "order.placed", payload: {} })
  );
  assert.equal(published.length, 1);
  assert.equal(published[0].exchange, "connect.dlx");
  assert.equal(acked.length, 1);
});
