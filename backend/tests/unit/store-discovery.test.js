const test = require("node:test");
const assert = require("node:assert/strict");
const { createStoreService } = require("../../src/modules/stores/store.service");

const makeShop = (slug, category = "groceries") => ({
  name: `Store ${slug}`,
  slug,
  category,
  description: "Published store for discovery tests.",
  businessEmail: `${slug}@test.local`,
  contactNumber: "+1 555 0100",
});

test("public store discovery returns only published stores and excludes private fields", async () => {
  const storeService = createStoreService({ mongoEnabled: false });
  const s1 = await storeService.createShop("owner_1", makeShop("alpha-mart", "groceries"));
  await storeService.createShop("owner_2", makeShop("draft-mart", "electronics"));
  await storeService.publishMyShop("owner_1", s1.id);

  const res = await storeService.listPublicShops();
  assert.equal(res.items.length, 1);
  assert.equal(res.items[0].slug, "alpha-mart");
  assert.equal(res.items[0].ownerId, undefined);
});

test("public store discovery supports search, category filter, and pagination", async () => {
  const storeService = createStoreService({ mongoEnabled: false });
  const s1 = await storeService.createShop("o1", makeShop("fresh-grocer", "groceries"));
  const s2 = await storeService.createShop("o2", makeShop("tech-hub", "electronics"));
  await storeService.publishMyShop("o1", s1.id);
  await storeService.publishMyShop("o2", s2.id);

  const byCat = await storeService.listPublicShops({ category: "electronics" });
  assert.equal(byCat.items.length, 1);
  assert.equal(byCat.items[0].slug, "tech-hub");

  const bySearch = await storeService.listPublicShops({ search: "fresh" });
  assert.equal(bySearch.items.length, 1);
  assert.equal(bySearch.items[0].slug, "fresh-grocer");

  const paged = await storeService.listPublicShops({ page: 1, limit: 1 });
  assert.equal(paged.items.length, 1);
  assert.equal(paged.pagination.total, 2);
  assert.equal(paged.pagination.totalPages, 2);
});
