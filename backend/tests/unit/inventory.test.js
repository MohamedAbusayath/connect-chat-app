const test = require("node:test");
const assert = require("node:assert/strict");
const { createStoreService } = require("../../src/modules/stores/store.service");
const { createProductService } = require("../../src/modules/products/product.service");
const { createInventoryService } = require("../../src/modules/inventory/inventory.service");
const { adjustInventorySchema } = require("../../src/modules/inventory/inventory.validation");

function setup() {
  const storeService = createStoreService({ mongoEnabled: false });
  const productService = createProductService({ mongoEnabled: false, storeService });
  const inventoryService = createInventoryService({ mongoEnabled: false, storeService, productService });
  return { storeService, productService, inventoryService };
}

const shopPayload = (slug) => ({
  name: `Shop ${slug}`,
  slug,
  category: "groceries",
  description: "Inventory test shop.",
  businessEmail: `${slug}@test.local`,
  contactNumber: "+1 555 0100",
});

test("seller can view, increase, and decrease inventory with movement history", async () => {
  const { storeService, productService, inventoryService } = setup();
  await storeService.createShop("seller_1", shopPayload("inv-1"));
  const product = await productService.createProduct("seller_1", {
    name: "Coffee Beans",
    description: "Roasted whole beans.",
    category: "groceries",
    sku: "COF-100",
    basePrice: 15,
    variants: [],
    status: "active",
  });

  const added = await inventoryService.adjustInventory("seller_1", product.id, {
    quantityChange: 20,
    reason: "Initial stock",
    lowStockThreshold: 5,
  });
  assert.equal(added.availableQuantity, 20);
  assert.equal(added.stockStatus, "in_stock");

  const reduced = await inventoryService.adjustInventory("seller_1", product.id, {
    quantityChange: -16,
    reason: "Manual count adjustment",
  });
  assert.equal(reduced.availableQuantity, 4);
  assert.equal(reduced.stockStatus, "low_stock");

  const history = await inventoryService.getHistory("seller_1", product.id);
  assert.equal(history.items.length, 2);
  assert.equal(history.items[0].previousQuantity, 20);
  assert.equal(history.items[0].newQuantity, 4);
});

test("negative stock and invalid quantities are rejected", async () => {
  const { storeService, productService, inventoryService } = setup();
  await storeService.createShop("seller_1", shopPayload("inv-neg"));
  const product = await productService.createProduct("seller_1", {
    name: "Tea",
    description: "Green tea.",
    category: "groceries",
    sku: "TEA-100",
    basePrice: 10,
    variants: [],
    status: "active",
  });

  await assert.rejects(
    () => inventoryService.adjustInventory("seller_1", product.id, { quantityChange: -5, reason: "Test" }),
    (err) => err.status === 400 && err.code === "NEGATIVE_STOCK",
  );
  assert.equal(adjustInventorySchema.safeParse({ quantityChange: 0, reason: "Zero" }).success, false);
  assert.equal(adjustInventorySchema.safeParse({ quantityChange: 1.5, reason: "Float" }).success, false);
});

test("seller cannot view or adjust another shop's inventory, and variants are isolated", async () => {
  const { storeService, productService, inventoryService } = setup();
  await storeService.createShop("seller_1", shopPayload("inv-a"));
  await storeService.createShop("seller_2", shopPayload("inv-b"));
  const product = await productService.createProduct("seller_1", {
    name: "T-Shirt",
    description: "Cotton tee.",
    category: "textiles",
    sku: "TEE-1",
    basePrice: 20,
    variants: [
      { id: "v_s", name: "Small", sku: "TEE-1-S", attributes: { size: "S" } },
      { id: "v_m", name: "Medium", sku: "TEE-1-M", attributes: { size: "M" } },
    ],
    status: "active",
  });

  await inventoryService.adjustInventory("seller_1", product.id, {
    variantId: "v_s",
    quantityChange: 10,
    reason: "Restock S",
  });

  const list1 = await inventoryService.listInventory("seller_1");
  assert.equal(list1.items.length, 2);
  assert.equal(list1.items.find((i) => i.variantId === "v_s").availableQuantity, 10);
  assert.equal(list1.items.find((i) => i.variantId === "v_m").availableQuantity, 0);

  await assert.rejects(
    () => inventoryService.getProductInventory("seller_2", product.id),
    (err) => err.status === 403,
  );
});
