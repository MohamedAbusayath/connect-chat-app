const test = require("node:test");
const assert = require("node:assert/strict");
const { OutboxEvent } = require("../../src/models/OutboxEvent");
const { recordOutboxEvent } = require("../../src/messaging/outbox.helper");

test("records valid outbox event, preserves deterministic eventId, and propagates session", async () => {
  const calls = [];
  const fakeSession = { id: "sess-1" };
  const mockModel = {
    async create(docs, options) {
      calls.push({ docs, options });
      return docs;
    },
  };

  const saved = await recordOutboxEvent({
    eventType: "order.placed",
    payload: Object.assign(Object.create(null), { orderId: "ORD-1" }),
    eventId: "  evt-det-1  ",
    correlationId: "  req-1  ",
    session: fakeSession,
    OutboxEventModel: mockModel,
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].options.session, fakeSession);
  assert.equal(saved.eventId, "evt-det-1");
  assert.equal(saved.correlationId, "req-1");
  assert.equal(saved.status, "pending");

  const instance = new OutboxEvent(saved);
  await instance.validate();
});

test("rejects non-plain payloads (Date, Buffer, Array, custom class)", async () => {
  const mockModel = { async create() { throw new Error("Should not be called"); } };
  class CustomOrder {}

  for (const badPayload of [null, [], new Date(), Buffer.from("x"), new CustomOrder()]) {
    await assert.rejects(
      () => recordOutboxEvent({ eventType: "order.placed", payload: badPayload, OutboxEventModel: mockModel }),
      { message: /plain object/ }
    );
  }
});

test("rejects invalid eventId, correlationId, and occurredAt values", async () => {
  const mockModel = { async create() { throw new Error("Should not be called"); } };

  for (const badId of ["", "   ", 123, {}]) {
    await assert.rejects(
      () => recordOutboxEvent({ eventType: "order.placed", payload: { a: 1 }, eventId: badId, OutboxEventModel: mockModel }),
      { message: /eventId/ }
    );
  }

  for (const badCorr of ["", "   ", 123, {}, []]) {
    await assert.rejects(
      () => recordOutboxEvent({ eventType: "order.placed", payload: { a: 1 }, correlationId: badCorr, OutboxEventModel: mockModel }),
      { message: /correlationId/ }
    );
  }

  for (const badDate of [null, "not-a-date", new Date("invalid"), {}, []]) {
    await assert.rejects(
      () => recordOutboxEvent({ eventType: "order.placed", payload: { a: 1 }, occurredAt: badDate, OutboxEventModel: mockModel }),
      { message: /occurredAt/ }
    );
  }
});

test("propagates database insertion failures to caller", async () => {
  const mockModel = {
    async create() {
      throw new Error("MongoWriteError: E11000");
    },
  };

  await assert.rejects(
    () => recordOutboxEvent({ eventType: "order.placed", payload: { orderId: "ORD-1" }, OutboxEventModel: mockModel }),
    { message: /E11000/ }
  );
});
