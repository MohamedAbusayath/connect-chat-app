const test = require("node:test");
const assert = require("node:assert/strict");
const { createStoreService } = require("../../src/modules/stores/store.service");
const { createProductService } = require("../../src/modules/products/product.service");
const { createProductSchema } = require("../../src/modules/products/product.validation");
const { requireAuth } = require("../../src/middleware/auth.middleware");

function setup() {
  const storeService = createStoreService({ mongoEnabled: false });
  const productService = createProductService({ mongoEnabled: false, storeService });
  return { storeService, productService };
}

const shopPayload = (slug) => ({
  name: `Shop ${slug}`,
  slug,
  category: "groceries",
  description: "Test shop for product management.",
  businessEmail: `${slug}@test.local`,
  contactNumber: "+1 555 0100",
});

const validProduct = {
  name: "Organic Green Tea",
  description: "Fresh loose leaf green tea.",
  category: "groceries",
  brand: "TeaCo",
  sku: "TEA-001",
  basePrice: 12.5,
  compareAtPrice: 15,
  images: [{ url: "https://example.com/tea.jpg", alt: "Green tea", mimeType: "image/jpeg", sizeBytes: 1024 }],
  variants: [{ name: "250g", sku: "TEA-001-250", priceOverride: 12.5, attributes: { weight: "250g" } }],
  status: "active",
};

test("authenticated seller creates a product", async () => {
  const { storeService, productService } = setup();
  await storeService.createShop("seller_1", shopPayload("shop-one"));
  const product = await productService.createProduct("seller_1", validProduct);
  assert.equal(product.name, "Organic Green Tea");
  assert.equal(product.sku, "TEA-001");
  assert.equal(product.variants.length, 1);
});

test("unauthenticated user cannot create a product", () => {
  const req = { headers: {} };
  const res = {
    statusCode: null,
    status(c) { this.statusCode = c; return this; },
    json() { return this; },
  };
  let called = false;
  requireAuth(req, res, () => { called = true; });
  assert.equal(called, false);
  assert.equal(res.statusCode, 401);
});

test("seller cannot access another seller's product and listing is isolated", async () => {
  const { storeService, productService } = setup();
  await storeService.createShop("seller_1", shopPayload("shop-a"));
  await storeService.createShop("seller_2", shopPayload("shop-b"));
  const p1 = await productService.createProduct("seller_1", validProduct);

  await assert.rejects(
    () => productService.getProduct("seller_2", p1.id),
    (err) => err.status === 403,
  );
  const list2 = await productService.listProducts("seller_2");
  assert.equal(list2.items.length, 0);
});

test("duplicate SKU in same shop is rejected", async () => {
  const { storeService, productService } = setup();
  await storeService.createShop("seller_1", shopPayload("shop-dup"));
  await productService.createProduct("seller_1", validProduct);

  await assert.rejects(
    () => productService.createProduct("seller_1", { ...validProduct, name: "Another Tea" }),
    (err) => err.status === 409 && err.code === "DUPLICATE_SKU",
  );
});

test("invalid price, status, variants, and image URLs are rejected by validation", () => {
  assert.equal(createProductSchema.safeParse({ ...validProduct, basePrice: -5 }).success, false);
  assert.equal(createProductSchema.safeParse({ ...validProduct, status: "unknown" }).success, false);
  assert.equal(createProductSchema.safeParse({ ...validProduct, variants: [{ name: "", sku: "A" }] }).success, false);
  assert.equal(createProductSchema.safeParse({ ...validProduct, images: [{ url: "data:image/png;base64,abc" }] }).success, false);
});

test("product update, delete, search, and pagination work", async () => {
  const { storeService, productService } = setup();
  await storeService.createShop("seller_1", shopPayload("shop-crud"));
  const p1 = await productService.createProduct("seller_1", validProduct);
  await productService.createProduct("seller_1", { ...validProduct, name: "Black Coffee", sku: "COF-001", variants: [] });

  const updated = await productService.updateProduct("seller_1", p1.id, { name: "Matcha Green Tea" });
  assert.equal(updated.name, "Matcha Green Tea");

  const searchRes = await productService.listProducts("seller_1", { search: "matcha", page: 1, limit: 1 });
  assert.equal(searchRes.items.length, 1);
  assert.equal(searchRes.pagination.total, 1);

  const del = await productService.deleteProduct("seller_1", p1.id);
  assert.equal(del.deleted, true);
});
