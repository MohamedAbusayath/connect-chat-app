const test = require("node:test");
const assert = require("node:assert/strict");
const { createStoreService } = require("../../src/modules/stores/store.service");
const { createProductService } = require("../../src/modules/products/product.service");
const { createInventoryService } = require("../../src/modules/inventory/inventory.service");
const { createCartService } = require("../../src/modules/cart/cart.service");

function setup() {
  const storeService = createStoreService({ mongoEnabled: false });
  const productService = createProductService({ mongoEnabled: false, storeService });
  const inventoryService = createInventoryService({ mongoEnabled: false, storeService, productService });
  const cartService = createCartService({ mongoEnabled: false, storeService, productService, inventoryService });
  return { storeService, productService, inventoryService, cartService };
}

test("customer cart validates published shop, active product, variant price, stock, and does not mutate inventory", async () => {
  const { storeService, productService, inventoryService, cartService } = setup();
  const s1 = await storeService.createShop("seller_1", {
    name: "Cart Shop",
    slug: "cart-shop",
    category: "groceries",
    description: "Cart test shop.",
    businessEmail: "cart@test.local",
    contactNumber: "+1 555 0100",
  });
  const s2 = await storeService.createShop("seller_2", {
    name: "Other Shop",
    slug: "other-shop",
    category: "groceries",
    description: "Other shop.",
    businessEmail: "other@test.local",
    contactNumber: "+1 555 0101",
  });
  await storeService.publishMyShop("seller_1", s1.id);

  // Unpublished shop rejected
  await assert.rejects(() => cartService.getCart("cust_1", s2.id), (e) => e.status === 404);

  const prod = await productService.createProduct("seller_1", {
    name: "Tea",
    description: "Green tea.",
    category: "groceries",
    sku: "TEA-C",
    basePrice: 10,
    variants: [{ id: "v_lg", name: "Large", sku: "TEA-C-L", priceOverride: 18 }],
    status: "active",
  });
  await inventoryService.adjustInventory("seller_1", prod.id, { variantId: "v_lg", quantityChange: 5, reason: "Init" });

  // Add variant item
  let cart = await cartService.addItem("cust_1", s1.id, { productId: prod.id, variantId: "v_lg", quantity: 2 });
  assert.equal(cart.items.length, 1);
  assert.equal(cart.items[0].unitPrice, 18);
  assert.equal(cart.subtotal, 36);

  // Inventory must NOT be mutated
  assert.equal(inventoryService._getMemoryStock(s1.id, prod.id, "v_lg"), 5);

  // Insufficient stock rejected
  await assert.rejects(
    () => cartService.addItem("cust_1", s1.id, { productId: prod.id, variantId: "v_lg", quantity: 4 }),
    (e) => e.status === 409 && e.code === "INSUFFICIENT_STOCK",
  );

  // Update quantity
  cart = await cartService.updateItem("cust_1", s1.id, cart.items[0].id, { quantity: 3 });
  assert.equal(cart.subtotal, 54);

  // Remove & clear
  cart = await cartService.removeItem("cust_1", s1.id, cart.items[0].id);
  assert.equal(cart.items.length, 0);
  cart = await cartService.clearCart("cust_1", s1.id);
  assert.equal(cart.totalItems, 0);
});
