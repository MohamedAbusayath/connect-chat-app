const test = require("node:test");
const assert = require("node:assert/strict");
const { ProcessedEvent } = require("../../src/models/ProcessedEvent");
const { createIdempotencyService } = require("../../src/messaging/idempotency.service");

function createInMemoryProcessedStore() {
  const docs = [];

  return {
    docs,
    async findOne(filter) {
      return (
        docs.find(
          (d) =>
            d.eventId === filter.eventId &&
            d.consumerName === filter.consumerName &&
            (!filter.status || d.status === filter.status)
        ) || null
      );
    },
    async create(doc) {
      const exists = docs.some(
        (d) => d.eventId === doc.eventId && d.consumerName === doc.consumerName
      );
      if (exists) {
        const err = new Error("E11000 duplicate key error");
        err.code = 11000;
        throw err;
      }
      const created = { ...doc };
      docs.push(created);
      return created;
    },
    async findOneAndUpdate(filter, update) {
      const target = docs.find((d) => {
        if (d.eventId !== filter.eventId || d.consumerName !== filter.consumerName) return false;
        if (filter.status && d.status !== filter.status) return false;
        if (filter.claimToken && d.claimToken !== filter.claimToken) return false;
        if (Array.isArray(filter.$or)) {
          return filter.$or.some((cond) => {
            if (cond.status === "failed" && d.status === "failed") return true;
            if (cond.status === "processing" && d.status === "processing") {
              return d.lockedAt <= cond.lockedAt.$lte;
            }
            return false;
          });
        }
        return true;
      });
      if (!target) return null;
      Object.assign(target, update.$set);
      return { ...target };
    },
  };
}

test("ProcessedEvent schema defines unique compound index on eventId + consumerName", () => {
  const indexes = ProcessedEvent.schema.indexes();
  const compound = indexes.find(
    ([fields, opts]) => fields.eventId === 1 && fields.consumerName === 1 && opts.unique === true
  );
  assert.ok(compound);
});

test("first-time processing, duplicate rejection, and different consumers for same event", async () => {
  const store = createInMemoryProcessedStore();
  const svc = createIdempotencyService({ ProcessedEvent: store });

  const c1 = await svc.claimEvent({ eventId: "evt-1", consumerName: "notification" });
  assert.equal(c1.claimed, true);

  await svc.markProcessed({ eventId: "evt-1", consumerName: "notification", claimToken: c1.claimToken });
  assert.equal(await svc.isProcessed("evt-1", "notification"), true);

  // Duplicate for same consumer is rejected
  const dup = await svc.claimEvent({ eventId: "evt-1", consumerName: "notification" });
  assert.equal(dup.claimed, false);

  // Same event for a different consumer succeeds
  const c2 = await svc.claimEvent({ eventId: "evt-1", consumerName: "chat-event" });
  assert.equal(c2.claimed, true);
});

test("concurrent claims for same event and consumer allow only one winner", async () => {
  const store = createInMemoryProcessedStore();
  const svc = createIdempotencyService({ ProcessedEvent: store });

  const [r1, r2] = await Promise.all([
    svc.claimEvent({ eventId: "evt-conc", consumerName: "invoice" }),
    svc.claimEvent({ eventId: "evt-conc", consumerName: "invoice" }),
  ]);

  const winners = [r1, r2].filter((r) => r.claimed);
  assert.equal(winners.length, 1);
});

test("processing failure and abandoned claim recovery", async () => {
  const store = createInMemoryProcessedStore();
  const svc = createIdempotencyService({ ProcessedEvent: store, leaseMs: 30000 });
  const t0 = new Date("2026-12-21T10:00:00.000Z");

  const first = await svc.claimEvent({ eventId: "evt-fail", consumerName: "notification", now: t0 });
  await svc.markFailed({
    eventId: "evt-fail",
    consumerName: "notification",
    claimToken: first.claimToken,
    error: new Error("Socket timeout"),
  });

  // Failed event can be reclaimed immediately
  const retry = await svc.claimEvent({ eventId: "evt-fail", consumerName: "notification", now: t0 });
  assert.equal(retry.claimed, true);
  assert.equal(retry.recovered, true);

  // Abandoned in-flight claim can be recovered after leaseMs
  const tExpired = new Date(t0.getTime() + 31000);
  const recovered = await svc.claimEvent({ eventId: "evt-fail", consumerName: "notification", now: tExpired });
  assert.equal(recovered.claimed, true);
  assert.equal(recovered.recovered, true);
});
