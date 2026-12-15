const test = require("node:test");
const assert = require("node:assert/strict");
const { createStoreService } = require("../../src/modules/stores/store.service");
const { createProductService } = require("../../src/modules/products/product.service");
const { createInventoryService } = require("../../src/modules/inventory/inventory.service");
const { createOrderService } = require("../../src/modules/orders/order.service");
const { createPaymentService } = require("../../src/modules/payments/payment.service");

function setup(mockFetch, expiryMinutes = 30) {
  const storeService = createStoreService({ mongoEnabled: false });
  const productService = createProductService({ mongoEnabled: false, storeService });
  const inventoryService = createInventoryService({ mongoEnabled: false, storeService, productService });
  const orderService = createOrderService({ mongoEnabled: false, storeService, inventoryService });
  const paymentService = createPaymentService({
    mongoEnabled: false,
    orderService,
    httpClient: mockFetch,
    cashfreeConfig: {
      cashfreeClientId: "test_id",
      cashfreeClientSecret: "test_secret",
      cashfreeEnv: "TEST",
      cashfreeApiVersion: "2025-01-01",
      paymentExpiryMinutes: expiryMinutes,
    },
  });
  return { storeService, productService, inventoryService, orderService, paymentService };
}

test("expired unpaid online order cancels order and releases reserved inventory idempotently", async () => {
  let providerStatus = "EXPIRED";
  const mockFetch = async (_url, opts) => {
    if (opts.method === "POST") return { ok: true, json: async () => ({ payment_session_id: "sess_exp_1" }) };
    return { ok: true, json: async () => ({ order_status: providerStatus, order_amount: 20, order_currency: "INR" }) };
  };

  const { storeService, productService, inventoryService, orderService, paymentService } = setup(mockFetch, -1);
  const shop = await storeService.createShop("seller_1", {
    name: "Exp Shop",
    slug: "exp-shop",
    category: "groceries",
    description: "Expiry test shop.",
    businessEmail: "exp@test.local",
    contactNumber: "+1 555 0100",
  });
  const prod = await productService.createProduct("seller_1", {
    name: "Tea",
    description: "Green tea.",
    category: "groceries",
    sku: "TEA-EXP",
    basePrice: 10,
    variants: [],
    status: "active",
  });
  await inventoryService.adjustInventory("seller_1", prod.id, { quantityChange: 5, reason: "Init" });

  const ord = await orderService.createOrderInternal({
    shopId: shop.id,
    customerId: "cust_1",
    items: [{ productId: prod.id, productName: "Tea", sku: "TEA-EXP", quantity: 2, unitPrice: 10, lineTotal: 20 }],
    subtotal: 20,
    totalAmount: 20,
    paymentMethod: "online",
  });
  assert.equal(inventoryService._getMemoryStock(shop.id, prod.id, null), 3);

  await paymentService.createSession("cust_1", ord.id);
  const res1 = await paymentService.expireUnpaidPayments(new Date(Date.now() + 60000));
  assert.equal(res1.processed, 1);
  assert.equal(res1.results[0].action, "expired_and_released");
  assert.equal(inventoryService._getMemoryStock(shop.id, prod.id, null), 5);
  assert.equal(orderService._getMemoryOrder(ord.id).orderStatus, "cancelled");

  // Duplicate expiry execution is a no-op
  const res2 = await paymentService.expireUnpaidPayments(new Date(Date.now() + 60000));
  assert.equal(res2.processed, 0);
  assert.equal(inventoryService._getMemoryStock(shop.id, prod.id, null), 5);
});

test("expiry check marks order paid instead of releasing stock if Cashfree reports PAID", async () => {
  const mockFetch = async (_url, opts) => {
    if (opts.method === "POST") return { ok: true, json: async () => ({ payment_session_id: "sess_paid_1" }) };
    return { ok: true, json: async () => ({ order_status: "PAID", order_amount: 20, order_currency: "INR" }) };
  };

  const { storeService, productService, inventoryService, orderService, paymentService } = setup(mockFetch, -1);
  const shop = await storeService.createShop("seller_1", {
    name: "Paid Shop",
    slug: "paid-shop",
    category: "groceries",
    description: "Paid test shop.",
    businessEmail: "paid@test.local",
    contactNumber: "+1 555 0100",
  });
  const prod = await productService.createProduct("seller_1", {
    name: "Coffee",
    description: "Beans.",
    category: "groceries",
    sku: "COF-EXP",
    basePrice: 20,
    variants: [],
    status: "active",
  });
  await inventoryService.adjustInventory("seller_1", prod.id, { quantityChange: 4, reason: "Init" });

  const ord = await orderService.createOrderInternal({
    shopId: shop.id,
    customerId: "cust_1",
    items: [{ productId: prod.id, productName: "Coffee", sku: "COF-EXP", quantity: 1, unitPrice: 20, lineTotal: 20 }],
    subtotal: 20,
    totalAmount: 20,
    paymentMethod: "online",
  });

  await paymentService.createSession("cust_1", ord.id);
  const res = await paymentService.expireUnpaidPayments(new Date(Date.now() + 60000));
  assert.equal(res.results[0].action, "marked_paid");
  assert.equal(orderService._getMemoryOrder(ord.id).paymentStatus, "paid");
  assert.equal(inventoryService._getMemoryStock(shop.id, prod.id, null), 3);
});
