const test = require("node:test");
const assert = require("node:assert/strict");
const { createStoreService } = require("../../src/modules/stores/store.service");
const { createProductService } = require("../../src/modules/products/product.service");

function setup() {
  const storeService = createStoreService({ mongoEnabled: false });
  const productService = createProductService({ mongoEnabled: false, storeService });
  return { storeService, productService };
}

test("public storefront lists only active products of a published shop", async () => {
  const { storeService, productService } = setup();
  const s1 = await storeService.createShop("o1", {
    name: "Green Mart",
    slug: "green-mart",
    category: "groceries",
    description: "Fresh groceries.",
    businessEmail: "gm@test.local",
    contactNumber: "+1 555 0100",
  });
  await storeService.publishMyShop("o1", s1.id);

  const activeProd = await productService.createProduct("o1", {
    name: "Apples",
    description: "Crisp red apples.",
    category: "groceries",
    sku: "APP-1",
    basePrice: 4,
    variants: [{ id: "v1", name: "2kg Bag", sku: "APP-1-2KG", priceOverride: 7 }],
    status: "active",
  });
  const draftProd = await productService.createProduct("o1", {
    name: "Draft Item",
    description: "Not ready.",
    category: "groceries",
    sku: "DRF-1",
    basePrice: 10,
    variants: [],
    status: "draft",
  });

  const list = await productService.listPublicProductsByShop(s1.id);
  assert.equal(list.items.length, 1);
  assert.equal(list.items[0].id, activeProd.id);
  assert.equal(list.items[0].variants[0].priceOverride, 7);

  await assert.rejects(
    () => productService.getPublicProduct(draftProd.id),
    (err) => err.status === 404,
  );
});
