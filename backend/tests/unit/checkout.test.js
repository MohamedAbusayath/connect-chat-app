const test = require("node:test");
const assert = require("node:assert/strict");
const { createStoreService } = require("../../src/modules/stores/store.service");
const { createProductService } = require("../../src/modules/products/product.service");
const { createInventoryService } = require("../../src/modules/inventory/inventory.service");
const { createCartService } = require("../../src/modules/cart/cart.service");
const { createAddressService } = require("../../src/modules/addresses/address.service");
const { createOrderService } = require("../../src/modules/orders/order.service");

function setup() {
  const storeService = createStoreService({ mongoEnabled: false });
  const productService = createProductService({ mongoEnabled: false, storeService });
  const inventoryService = createInventoryService({ mongoEnabled: false, storeService, productService });
  const cartService = createCartService({ mongoEnabled: false, storeService, productService, inventoryService });
  const addressService = createAddressService({ mongoEnabled: false });
  const orderService = createOrderService({ mongoEnabled: false, storeService, inventoryService, cartService, addressService });
  return { storeService, productService, inventoryService, cartService, addressService, orderService };
}

test("address CRUD, ownership, and default address handling", async () => {
  const { addressService } = setup();
  const a1 = await addressService.createAddress("cust_1", {
    fullName: "Alice",
    phone: "+1 555 0100",
    addressLine1: "123 Main St",
    city: "Austin",
    state: "TX",
    postalCode: "78701",
    country: "USA",
    isDefault: true,
  });
  const a2 = await addressService.createAddress("cust_1", {
    fullName: "Alice Work",
    phone: "+1 555 0101",
    addressLine1: "456 Congress Ave",
    city: "Austin",
    state: "TX",
    postalCode: "78701",
    country: "USA",
    isDefault: true,
  });

  const list = await addressService.listAddresses("cust_1");
  assert.equal(list.items.length, 2);
  assert.equal(list.items.find((a) => a.id === a1.id).isDefault, false);
  assert.equal(list.items.find((a) => a.id === a2.id).isDefault, true);

  await assert.rejects(() => addressService.getAddressForCustomer("cust_2", a1.id), (e) => e.status === 403);
});

test("checkout recalculates totals, reserves stock, sets pending payment, and clears cart", async () => {
  const { storeService, productService, inventoryService, cartService, addressService, orderService } = setup();
  const shop = await storeService.createShop("seller_1", {
    name: "Checkout Shop",
    slug: "checkout-shop",
    category: "groceries",
    description: "Checkout test shop.",
    businessEmail: "chk@test.local",
    contactNumber: "+1 555 0100",
  });
  await storeService.publishMyShop("seller_1", shop.id);

  const prod = await productService.createProduct("seller_1", {
    name: "Matcha",
    description: "Ceremonial grade.",
    category: "groceries",
    sku: "MAT-1",
    basePrice: 25,
    variants: [],
    status: "active",
  });
  await inventoryService.adjustInventory("seller_1", prod.id, { quantityChange: 5, reason: "Init" });
  await cartService.addItem("cust_1", shop.id, { productId: prod.id, quantity: 2 });

  const addr = await addressService.createAddress("cust_1", {
    fullName: "Bob",
    phone: "+1 555 0199",
    addressLine1: "789 Oak St",
    city: "Austin",
    state: "TX",
    postalCode: "78701",
    country: "USA",
  });

  const summary = await orderService.getCheckoutSummary("cust_1", shop.id);
  assert.equal(summary.subtotal, 50);
  assert.equal(summary.totalAmount, 50);

  const order = await orderService.checkoutOrder("cust_1", {
    shopId: shop.id,
    addressId: addr.id,
    paymentMethod: "online",
    idempotencyKey: "idem_1",
  });
  assert.equal(order.totalAmount, 50);
  assert.equal(order.paymentMethod, "online");
  assert.equal(order.paymentStatus, "pending");
  assert.equal(inventoryService._getMemoryStock(shop.id, prod.id, null), 3);

  const cartAfter = await cartService.getCart("cust_1", shop.id);
  assert.equal(cartAfter.items.length, 0);
});
