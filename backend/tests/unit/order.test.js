const test = require("node:test");
const assert = require("node:assert/strict");
const { createStoreService } = require("../../src/modules/stores/store.service");
const { createOrderService } = require("../../src/modules/orders/order.service");

function setup() {
  const storeService = createStoreService({ mongoEnabled: false });
  const orderService = createOrderService({ mongoEnabled: false, storeService });
  return { storeService, orderService };
}

const shopPayload = (slug) => ({
  name: `Shop ${slug}`,
  slug,
  category: "groceries",
  description: "Order test shop.",
  businessEmail: `${slug}@test.local`,
  contactNumber: "+1 555 0100",
});

test("seller sees only their own orders and unauthorized seller is rejected", async () => {
  const { storeService, orderService } = setup();
  const s1 = await storeService.createShop("seller_1", shopPayload("ord-1"));
  await storeService.createShop("seller_2", shopPayload("ord-2"));

  const ord = await orderService.createOrderInternal({
    shopId: s1.id,
    customerId: "cust_1",
    items: [{ productId: "p1", productName: "Tea", sku: "TEA-1", quantity: 2, unitPrice: 10, lineTotal: 20 }],
    subtotal: 20,
    totalAmount: 20,
    paymentMethod: "cod",
  });

  const list1 = await orderService.listSellerOrders("seller_1");
  const list2 = await orderService.listSellerOrders("seller_2");
  assert.equal(list1.items.length, 1);
  assert.equal(list2.items.length, 0);

  await assert.rejects(
    () => orderService.getSellerOrder("seller_2", ord.id),
    (err) => err.status === 403,
  );
});

test("order lifecycle transitions, stockState guards, and history work", async () => {
  const { storeService, orderService } = setup();
  const s1 = await storeService.createShop("seller_1", shopPayload("ord-life"));

  const ord = await orderService.createOrderInternal({
    shopId: s1.id,
    customerId: "cust_1",
    items: [{ productId: "p1", productName: "Coffee", sku: "COF-1", quantity: 1, unitPrice: 15, lineTotal: 15 }],
    subtotal: 15,
    totalAmount: 15,
    paymentMethod: "online",
  });

  await assert.rejects(
    () => orderService.updateOrderStatus("seller_1", ord.id, { status: "delivered" }),
    (err) => err.status === 400 && err.code === "INVALID_TRANSITION",
  );

  await orderService.updateOrderStatus("seller_1", ord.id, { status: "confirmed", reason: "Accepted" });
  await orderService.updateOrderStatus("seller_1", ord.id, { status: "processing" });
  const shipped = await orderService.updateOrderStatus("seller_1", ord.id, {
    status: "shipped",
    tracking: { carrier: "UPS", trackingNumber: "1Z999" },
  });
  assert.equal(shipped.stockState, "deducted");
  assert.equal(shipped.tracking.carrier, "UPS");

  const history = await orderService.getOrderHistory("seller_1", ord.id);
  assert.equal(history.items.length, 4);
});

test("cancelled order releases reserved stock once and cannot be cancelled twice", async () => {
  const { storeService, orderService } = setup();
  const s1 = await storeService.createShop("seller_1", shopPayload("ord-cancel"));

  const ord = await orderService.createOrderInternal({
    shopId: s1.id,
    customerId: "cust_1",
    items: [{ productId: "p1", productName: "Tea", sku: "TEA-1", quantity: 1, unitPrice: 10, lineTotal: 10 }],
    subtotal: 10,
    totalAmount: 10,
    paymentMethod: "cod",
  });

  const cancelled = await orderService.updateOrderStatus("seller_1", ord.id, { status: "cancelled", reason: "Out of stock" });
  assert.equal(cancelled.stockState, "released");

  await assert.rejects(
    () => orderService.updateOrderStatus("seller_1", ord.id, { status: "cancelled" }),
    (err) => err.status === 400 && err.code === "INVALID_TRANSITION",
  );
});
