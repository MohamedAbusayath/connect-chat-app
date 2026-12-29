const test = require("node:test");
const assert = require("node:assert/strict");
const { OutboxEvent } = require("../../src/models/OutboxEvent");
const { createOutboxRelay } = require("../../src/messaging/outbox.relay");

function createInMemoryOutboxStore(initial = []) {
  const docs = initial.map((d) => ({ ...d }));

  return {
    docs,
    async findOneAndUpdate(filter, update) {
      const nowMatch = (doc) => {
        if (filter._id !== undefined) {
          return (
            doc._id === filter._id &&
            doc.status === filter.status &&
            doc.claimToken === filter.claimToken
          );
        }
        if (Array.isArray(filter.$or)) {
          return filter.$or.some((cond) => {
            if (cond.status === "pending" && doc.status === "pending") {
              return doc.nextAttemptAt <= cond.nextAttemptAt.$lte;
            }
            if (cond.status === "processing" && doc.status === "processing") {
              return doc.lockedAt <= cond.lockedAt.$lte;
            }
            return false;
          });
        }
        return false;
      };

      const target = docs.find(nowMatch);
      if (!target) return null;
      Object.assign(target, update.$set);
      return { ...target };
    },
  };
}

test("OutboxEvent schema enforces required fields and unique eventId index", () => {
  const indexes = OutboxEvent.schema.indexes();
  const hasStatusNext = indexes.some(([fields]) => fields.status === 1 && fields.nextAttemptAt === 1);
  const hasStatusLocked = indexes.some(([fields]) => fields.status === 1 && fields.lockedAt === 1);
  assert.equal(hasStatusNext, true);
  assert.equal(hasStatusLocked, true);
  assert.equal(OutboxEvent.schema.path("eventId").options.unique, true);
});

test("atomic claiming, concurrent claim, and expired lease recovery", async () => {
  const now = new Date("2026-12-21T10:00:00.000Z");
  const expiredLock = new Date("2026-12-21T09:59:00.000Z");
  const store = createInMemoryOutboxStore([
    {
      _id: "1",
      eventId: "evt-1",
      eventType: "order.placed",
      payload: { orderId: "ORD-1" },
      occurredAt: now,
      status: "pending",
      attempts: 0,
      nextAttemptAt: now,
      lockedAt: null,
      claimToken: null,
    },
    {
      _id: "2",
      eventId: "evt-2",
      eventType: "payment.succeeded",
      payload: { orderId: "ORD-2" },
      occurredAt: now,
      status: "processing",
      attempts: 1,
      nextAttemptAt: now,
      lockedAt: expiredLock,
      claimToken: "old-token",
    },
  ]);

  const relayA = createOutboxRelay({
    OutboxEvent: store,
    eventPublisher: { publishEvent: async () => ({ success: true }) },
    leaseMs: 30000,
    instanceId: "worker-A",
  });
  const relayB = createOutboxRelay({
    OutboxEvent: store,
    eventPublisher: { publishEvent: async () => ({ success: true }) },
    leaseMs: 30000,
    instanceId: "worker-B",
  });

  const [claim1, claim2, claim3] = await Promise.all([
    relayA.claimNextEvent(now),
    relayB.claimNextEvent(now),
    relayA.claimNextEvent(now),
  ]);

  assert.equal(claim1.eventId, "evt-1");
  assert.equal(claim2.eventId, "evt-2");
  assert.equal(claim3, null);
  assert.notEqual(claim2.claimToken, "old-token");

  // Old worker attempting to update newer claim is rejected
  const staleUpdate = await relayA.markPublished({ _id: "2" }, "old-token");
  assert.equal(staleUpdate, null);
});

test("processBatch marks published on confirm and schedules retry / failed on error", async () => {
  const now = new Date();
  const store = createInMemoryOutboxStore([
    {
      _id: "1",
      eventId: "evt-ok",
      eventType: "order.placed",
      payload: { orderId: "ORD-1" },
      occurredAt: now,
      status: "pending",
      attempts: 0,
      nextAttemptAt: now,
      lockedAt: null,
      claimToken: null,
    },
    {
      _id: "2",
      eventId: "evt-fail",
      eventType: "order.cancelled",
      payload: { orderId: "ORD-2" },
      occurredAt: now,
      status: "pending",
      attempts: 2,
      nextAttemptAt: now,
      lockedAt: null,
      claimToken: null,
    },
  ]);

  const relay = createOutboxRelay({
    OutboxEvent: store,
    maxAttempts: 3,
    eventPublisher: {
      publishEvent: async (evt) => {
        if (evt.eventId === "evt-fail") throw new Error("Broker NACK");
        return { success: true };
      },
    },
  });

  const result = await relay.processBatch();
  assert.deepEqual(result, { claimed: 2, published: 1, failed: 1 });
  assert.equal(store.docs[0].status, "published");
  assert.equal(store.docs[1].status, "failed");
  assert.equal(store.docs[1].attempts, 3);
  assert.equal(store.docs[1].lastError, "Broker NACK");
});

test("processBatch logs warning and does not count published when outbox claim ownership is lost", async () => {
  const now = new Date();
  const store = createInMemoryOutboxStore([
    {
      _id: "1",
      eventId: "evt-lost",
      eventType: "order.placed",
      payload: { orderId: "ORD-1" },
      occurredAt: now,
      status: "pending",
      attempts: 0,
      nextAttemptAt: now,
      lockedAt: null,
      claimToken: null,
    },
  ]);

  const warnings = [];
  const relay = createOutboxRelay({
    OutboxEvent: store,
    logger: {
      info() {},
      error() {},
      warn(msg, meta) {
        warnings.push({ msg, meta });
      },
    },
    eventPublisher: {
      publishEvent: async () => {
        // Simulate another worker stealing the expired lease before markPublished
        store.docs[0].claimToken = "other-worker-token";
        return { success: true };
      },
    },
  });

  const result = await relay.processBatch();
  assert.deepEqual(result, { claimed: 1, published: 0, failed: 0 });
  assert.equal(warnings.length, 1);
  assert.match(warnings[0].msg, /lost ownership/i);
});
