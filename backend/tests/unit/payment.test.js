const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { config } = require("../../src/config/env");
const { createStoreService } = require("../../src/modules/stores/store.service");
const { createOrderService } = require("../../src/modules/orders/order.service");
const { createPaymentService } = require("../../src/modules/payments/payment.service");

function setup(mockFetch) {
  const storeService = createStoreService({ mongoEnabled: false });
  const orderService = createOrderService({ mongoEnabled: false, storeService });
  const paymentService = createPaymentService({ mongoEnabled: false, orderService, httpClient: mockFetch });
  return { storeService, orderService, paymentService };
}

test("Cashfree payment session creation, verification, and webhook idempotency", async () => {
  const origId = config.cashfreeClientId;
  const origSecret = config.cashfreeClientSecret;
  Object.assign(config, { cashfreeClientId: "test_id", cashfreeClientSecret: "test_secret" });

  let verifyStatus = "PAID";
  const mockFetch = async (_url, opts) => {
    if (opts.method === "POST") {
      return { ok: true, json: async () => ({ payment_session_id: "sess_test_123" }) };
    }
    return {
      ok: true,
      json: async () => ({ order_status: verifyStatus, order_amount: 50, order_currency: "INR" }),
    };
  };

  try {
    const { orderService, paymentService } = setup(mockFetch);
    const onlineOrder = await orderService.createOrderInternal({
      shopId: "shop_1",
      customerId: "cust_1",
      items: [{ productId: "p1", productName: "Tea", sku: "T1", quantity: 1, unitPrice: 50, lineTotal: 50 }],
      subtotal: 50,
      totalAmount: 50,
      paymentMethod: "online",
    });
    const codOrder = await orderService.createOrderInternal({
      shopId: "shop_1",
      customerId: "cust_1",
      items: [{ productId: "p1", productName: "Tea", sku: "T1", quantity: 1, unitPrice: 50, lineTotal: 50 }],
      subtotal: 50,
      totalAmount: 50,
      paymentMethod: "cod",
    });

    // Cross-customer rejected
    await assert.rejects(() => paymentService.createSession("cust_2", onlineOrder.id), (e) => e.status === 403);
    // COD rejected
    await assert.rejects(() => paymentService.createSession("cust_1", codOrder.id), (e) => e.status === 400);

    const s1 = await paymentService.createSession("cust_1", onlineOrder.id);
    const s2 = await paymentService.createSession("cust_1", onlineOrder.id);
    assert.equal(s1.providerOrderId, s2.providerOrderId);
    assert.equal(s1.paymentSessionId, "sess_test_123");

    // Verify PAID
    const v1 = await paymentService.verifyPayment("cust_1", onlineOrder.id);
    assert.equal(v1.paymentStatus, "paid");

    // Invalid webhook signature rejected
    await assert.rejects(
      () => paymentService.handleWebhook("{}", { "x-webhook-signature": "bad", "x-webhook-timestamp": "123" }),
      (e) => e.status === 401,
    );

    // Valid webhook with old FAILED event does not overwrite PAID
    const raw = JSON.stringify({
      event_time: "2026-12-14T10:00:00Z",
      type: "PAYMENT_FAILED_WEBHOOK",
      data: { order: { order_id: s1.providerOrderId }, payment: { payment_status: "FAILED" } },
    });
    const ts = "1700000000";
    const sig = crypto.createHmac("sha256", "test_secret").update(`${ts}${raw}`).digest("base64");
    const wh1 = await paymentService.handleWebhook(raw, { "x-webhook-signature": sig, "x-webhook-timestamp": ts });
    assert.equal(wh1.received, true);
    const wh2 = await paymentService.handleWebhook(raw, { "x-webhook-signature": sig, "x-webhook-timestamp": ts });
    assert.equal(wh2.duplicate, true);
    assert.equal(orderService._getMemoryOrder(onlineOrder.id).paymentStatus, "paid");
  } finally {
    Object.assign(config, { cashfreeClientId: origId, cashfreeClientSecret: origSecret });
  }
});
