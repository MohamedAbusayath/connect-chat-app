const test = require("node:test");
const assert = require("node:assert/strict");
const { createStoreService } = require("../../src/modules/stores/store.service");
const { createProductService } = require("../../src/modules/products/product.service");
const { createInventoryService } = require("../../src/modules/inventory/inventory.service");
const { createOrderService } = require("../../src/modules/orders/order.service");

function setup() {
  const storeService = createStoreService({ mongoEnabled: false });
  const productService = createProductService({ mongoEnabled: false, storeService });
  const inventoryService = createInventoryService({ mongoEnabled: false, storeService, productService });
  const orderService = createOrderService({ mongoEnabled: false, storeService, inventoryService });
  return { storeService, productService, inventoryService, orderService };
}

const shopPayload = {
  name: "Lifecycle Shop",
  slug: "lifecycle-shop",
  category: "groceries",
  description: "Order inventory lifecycle test shop.",
  businessEmail: "life@test.local",
  contactNumber: "+1 555 0100",
};

test("order creation reserves stock, shipping deducts reserved stock, and return restocks", async () => {
  const { storeService, productService, inventoryService, orderService } = setup();
  const shop = await storeService.createShop("seller_1", shopPayload);
  const product = await productService.createProduct("seller_1", {
    name: "Green Tea",
    description: "Organic tea.",
    category: "groceries",
    sku: "TEA-LC",
    basePrice: 10,
    variants: [],
    status: "active",
  });
  await inventoryService.adjustInventory("seller_1", product.id, { quantityChange: 10, reason: "Initial" });

  const ord = await orderService.createOrderInternal({
    shopId: shop.id,
    customerId: "cust_1",
    items: [{ productId: product.id, productName: "Green Tea", sku: "TEA-LC", quantity: 3, unitPrice: 10, lineTotal: 30 }],
    subtotal: 30,
    totalAmount: 30,
    paymentMethod: "cod",
  });

  let [inv] = await inventoryService.getProductInventory("seller_1", product.id);
  assert.equal(inv.availableQuantity, 7);
  assert.equal(inv.reservedQuantity, 3);

  await orderService.updateOrderStatus("seller_1", ord.id, { status: "confirmed" });
  await orderService.updateOrderStatus("seller_1", ord.id, { status: "processing" });
  await orderService.updateOrderStatus("seller_1", ord.id, { status: "shipped" });

  [inv] = await inventoryService.getProductInventory("seller_1", product.id);
  assert.equal(inv.availableQuantity, 7);
  assert.equal(inv.reservedQuantity, 0);

  // Repeated shipping rejected
  await assert.rejects(() => orderService.updateOrderStatus("seller_1", ord.id, { status: "shipped" }), (e) => e.status === 400);

  await orderService.updateOrderStatus("seller_1", ord.id, { status: "delivered" });
  await orderService.updateOrderStatus("seller_1", ord.id, { status: "returned" });

  [inv] = await inventoryService.getProductInventory("seller_1", product.id);
  assert.equal(inv.availableQuantity, 10);
  assert.equal(inv.reservedQuantity, 0);

  // Repeated return rejected
  await assert.rejects(() => orderService.updateOrderStatus("seller_1", ord.id, { status: "returned" }), (e) => e.status === 400);

  const history = await inventoryService.getHistory("seller_1", product.id);
  assert.equal(history.items.length, 4); // initial, reservation, order_deduction, return_restock
});

test("cancellation releases reserved stock and insufficient stock rejects order", async () => {
  const { storeService, productService, inventoryService, orderService } = setup();
  const shop = await storeService.createShop("seller_1", shopPayload);
  const product = await productService.createProduct("seller_1", {
    name: "Coffee",
    description: "Whole beans.",
    category: "groceries",
    sku: "COF-LC",
    basePrice: 15,
    variants: [],
    status: "active",
  });
  await inventoryService.adjustInventory("seller_1", product.id, { quantityChange: 2, reason: "Initial" });

  await assert.rejects(
    () => orderService.createOrderInternal({
      shopId: shop.id,
      customerId: "cust_1",
      items: [{ productId: product.id, productName: "Coffee", sku: "COF-LC", quantity: 5, unitPrice: 15, lineTotal: 75 }],
      subtotal: 75,
      totalAmount: 75,
      paymentMethod: "cod",
    }),
    (err) => err.status === 409 && err.code === "INSUFFICIENT_STOCK",
  );

  const ord = await orderService.createOrderInternal({
    shopId: shop.id,
    customerId: "cust_1",
    items: [{ productId: product.id, productName: "Coffee", sku: "COF-LC", quantity: 2, unitPrice: 15, lineTotal: 30 }],
    subtotal: 30,
    totalAmount: 30,
    paymentMethod: "cod",
  });

  await orderService.updateOrderStatus("seller_1", ord.id, { status: "cancelled", reason: "Customer cancelled" });
  const [inv] = await inventoryService.getProductInventory("seller_1", product.id);
  assert.equal(inv.availableQuantity, 2);
  assert.equal(inv.reservedQuantity, 0);

  // Repeated cancellation rejected
  await assert.rejects(() => orderService.updateOrderStatus("seller_1", ord.id, { status: "cancelled" }), (e) => e.status === 400);
});
