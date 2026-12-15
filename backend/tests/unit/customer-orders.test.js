const test = require("node:test");
const assert = require("node:assert/strict");
const { createStoreService } = require("../../src/modules/stores/store.service");
const { createOrderService } = require("../../src/modules/orders/order.service");

test("listCustomerOrders returns only the authenticated customer's orders with shopName", async () => {
  const storeService = createStoreService({ mongoEnabled: false });
  const orderService = createOrderService({ mongoEnabled: false, storeService });

  const shop = await storeService.createShop("seller_1", {
    name: "Fresh Mart",
    slug: "fresh-mart",
    category: "groceries",
    description: "Fresh groceries.",
    businessEmail: "fresh@test.local",
    contactNumber: "+1 555 0100",
  });

  await orderService.createOrderInternal({
    shopId: shop.id,
    customerId: "cust_1",
    items: [{ productId: "p1", productName: "Tea", sku: "T1", quantity: 1, unitPrice: 10, lineTotal: 10 }],
    subtotal: 10,
    totalAmount: 10,
    paymentMethod: "cod",
  });
  await orderService.createOrderInternal({
    shopId: shop.id,
    customerId: "cust_2",
    items: [{ productId: "p1", productName: "Coffee", sku: "C1", quantity: 1, unitPrice: 15, lineTotal: 15 }],
    subtotal: 15,
    totalAmount: 15,
    paymentMethod: "online",
  });

  const c1 = await orderService.listCustomerOrders("cust_1");
  assert.equal(c1.items.length, 1);
  assert.equal(c1.items[0].customerId, "cust_1");
  assert.equal(c1.items[0].shopName, "Fresh Mart");

  const c3 = await orderService.listCustomerOrders("cust_3");
  assert.equal(c3.items.length, 0);
});
