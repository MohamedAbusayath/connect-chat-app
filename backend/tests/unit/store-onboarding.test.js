const test = require("node:test");
const assert = require("node:assert/strict");
const { createStoreService } = require("../../src/modules/stores/store.service");
const { requireAuth } = require("../../src/middleware/auth.middleware");

const validShopPayload = {
  name: "Green Valley Grocers",
  slug: "green-valley-grocers",
  category: "groceries",
  description: "Fresh local produce and daily essentials.",
  businessEmail: "owner@greenvalley.test",
  contactNumber: "+1 555 0100",
  logoUrl: "",
  bannerUrl: "",
  address: "123 Market St",
  city: "Springfield",
  postalCode: "12345",
};

test("authenticated user can create a shop draft", async () => {
  const storeService = createStoreService({ mongoEnabled: false });
  const shop = await storeService.createShop("user_1", validShopPayload);

  assert.equal(shop.ownerId, "user_1");
  assert.equal(shop.slug, "green-valley-grocers");
  assert.equal(shop.status, "draft");
});

test("unauthenticated request cannot pass auth middleware to create a shop", () => {
  const req = { headers: {} };
  const res = {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  let nextCalled = false;
  requireAuth(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
});

test("same user cannot create a second shop", async () => {
  const storeService = createStoreService({ mongoEnabled: false });
  await storeService.createShop("user_1", validShopPayload);

  await assert.rejects(
    () => storeService.createShop("user_1", { ...validShopPayload, name: "Second Shop", slug: "second-shop" }),
    (err) => err.status === 409 && err.code === "SHOP_ALREADY_EXISTS",
  );
});

test("duplicate slug is rejected", async () => {
  const storeService = createStoreService({ mongoEnabled: false });
  await storeService.createShop("user_1", validShopPayload);

  await assert.rejects(
    () => storeService.createShop("user_2", { ...validShopPayload, name: "Another Shop" }),
    (err) => err.status === 409 && err.code === "SLUG_TAKEN",
  );
});

test("user cannot update another user's shop", async () => {
  const storeService = createStoreService({ mongoEnabled: false });
  const shop = await storeService.createShop("user_1", validShopPayload);

  await assert.rejects(
    () => storeService.updateMyShop("user_2", shop.id, { name: "Hacked Name" }),
    (err) => err.status === 403 && err.code === "FORBIDDEN",
  );
});

test("draft shops are not publicly discoverable, but publishing makes them discoverable", async () => {
  const storeService = createStoreService({ mongoEnabled: false });
  const shop = await storeService.createShop("user_1", validShopPayload);

  await assert.rejects(
    () => storeService.getPublicShopBySlug("green-valley-grocers"),
    (err) => err.status === 404,
  );

  const published = await storeService.publishMyShop("user_1", shop.id);
  assert.equal(published.status, "published");
  assert.ok(published.publishedAt);

  const publicShop = await storeService.getPublicShopBySlug("green-valley-grocers");
  assert.equal(publicShop.slug, "green-valley-grocers");
  assert.equal(publicShop.status, "published");
  assert.equal(publicShop.ownerId, undefined);
});

test("authenticated seller can retrieve dashboard with zero metrics", async () => {
  const storeService = createStoreService({ mongoEnabled: false });
  await storeService.createShop("user_1", validShopPayload);

  const dashboard = await storeService.getSellerDashboard("user_1");
  assert.equal(dashboard.hasShop, true);
  assert.equal(dashboard.shop.name, "Green Valley Grocers");
  assert.equal(dashboard.metrics.totalRevenue, 0);
  assert.equal(dashboard.metrics.totalOrders, 0);
  assert.equal(dashboard.metrics.pendingOrders, 0);
  assert.equal(dashboard.metrics.totalProducts, 0);
  assert.equal(dashboard.metrics.activeProducts, 0);
  assert.equal(dashboard.metrics.lowStockProducts, 0);
  assert.deepEqual(dashboard.recentOrders, []);
  assert.deepEqual(dashboard.topProducts, []);
});

test("user without a shop receives hasShop: false and null shop on dashboard", async () => {
  const storeService = createStoreService({ mongoEnabled: false });
  await storeService.createShop("user_1", validShopPayload);

  const otherDashboard = await storeService.getSellerDashboard("user_2");
  assert.equal(otherDashboard.hasShop, false);
  assert.equal(otherDashboard.shop, null);
  assert.equal(otherDashboard.metrics.totalRevenue, 0);
});

test("seller can update address fields and unpublish shop without deleting data", async () => {
  const storeService = createStoreService({ mongoEnabled: false });
  const shop = await storeService.createShop("user_1", validShopPayload);
  await storeService.publishMyShop("user_1", shop.id);

  const updated = await storeService.updateMyShop("user_1", shop.id, {
    state: "CA",
    country: "USA",
  });
  assert.equal(updated.state, "CA");
  assert.equal(updated.country, "USA");

  const unpublished = await storeService.unpublishMyShop("user_1", shop.id);
  assert.equal(unpublished.status, "draft");

  await assert.rejects(
    () => storeService.getPublicShopBySlug(shop.slug),
    (err) => err.status === 404,
  );
});
