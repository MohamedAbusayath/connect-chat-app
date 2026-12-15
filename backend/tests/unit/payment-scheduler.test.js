const test = require("node:test");
const assert = require("node:assert/strict");
const { startPaymentExpiryScheduler } = require("../../src/modules/payments/payment.scheduler");

test("scheduler invokes expireUnpaidPayments, prevents overlapping runs, and stops cleanly", async () => {
  let calls = 0;
  let resolveSlow;
  const slowPromise = new Promise((r) => { resolveSlow = r; });

  const mockPaymentService = {
    async expireUnpaidPayments() {
      calls += 1;
      if (calls === 1) await slowPromise;
      return { processed: 1, results: [] };
    },
  };

  const logs = [];
  const mockLogger = {
    info: (msg) => logs.push({ level: "info", msg }),
    error: (msg) => logs.push({ level: "error", msg }),
  };

  const scheduler = startPaymentExpiryScheduler({
    paymentService: mockPaymentService,
    intervalMs: 5000,
    logger: mockLogger,
  });

  const p1 = scheduler.runOnce();
  const p2 = scheduler.runOnce(); // should be skipped because p1 is still running
  assert.equal(calls, 1);
  assert.equal(await p2, null);

  resolveSlow();
  await p1;
  assert.equal(logs.some((l) => l.level === "info"), true);

  scheduler.stop();
  const afterStop = await scheduler.runOnce();
  assert.equal(afterStop, null);
});

test("scheduler logs errors without crashing when Cashfree API fails", async () => {
  const mockPaymentService = {
    async expireUnpaidPayments() {
      throw new Error("Cashfree network timeout");
    },
  };
  const errors = [];
  const scheduler = startPaymentExpiryScheduler({
    paymentService: mockPaymentService,
    intervalMs: 5000,
    logger: { info() {}, error: (msg) => errors.push(msg) },
  });

  const res = await scheduler.runOnce();
  assert.equal(res, null);
  assert.equal(errors.length, 1);
  scheduler.stop();
});
