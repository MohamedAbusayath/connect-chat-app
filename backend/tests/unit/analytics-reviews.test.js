const test = require("node:test");
const assert = require("node:assert/strict");
const { createStoreService } = require("../../src/modules/stores/store.service");
const { createOrderService } = require("../../src/modules/orders/order.service");
const { createReviewService } = require("../../src/modules/reviews/review.service");
const { createReviewSchema } = require("../../src/modules/reviews/review.validation");

function setup() {
  const storeService = createStoreService({ mongoEnabled: false });
  const orderService = createOrderService({ mongoEnabled: false, storeService });
  const reviewService = createReviewService({ mongoEnabled: false, storeService, orderService });
  return { storeService, orderService, reviewService };
}

const shopPayload = (slug) => ({
  name: `Shop ${slug}`,
  slug,
  category: "groceries",
  description: "Analytics and reviews test shop.",
  businessEmail: `${slug}@test.local`,
  contactNumber: "+1 555 0100",
});

test("empty analytics dataset returns accurate zero metrics", async () => {
  const { storeService } = setup();
  await storeService.createShop("seller_1", shopPayload("ana-empty"));

  const summary = await storeService.getAnalyticsSummary("seller_1");
  assert.equal(summary.totalOrders, 0);
  assert.equal(summary.totalRevenue, 0);
  assert.equal(summary.paidRevenue, 0);
  assert.equal(summary.averageOrderValue, 0);

  const sales = await storeService.getSalesReport("seller_1");
  assert.deepEqual(sales.series, []);
});

test("review eligibility, duplicate prevention, self-review prevention, and seller response", async () => {
  const { storeService, orderService, reviewService } = setup();
  const s1 = await storeService.createShop("seller_1", shopPayload("rev-1"));
  await storeService.createShop("seller_2", shopPayload("rev-2"));

  const ord = await orderService.createOrderInternal({
    shopId: s1.id,
    customerId: "cust_1",
    items: [{ productId: "p1", productName: "Tea", sku: "TEA-1", quantity: 1, unitPrice: 10, lineTotal: 10 }],
    subtotal: 10,
    totalAmount: 10,
    paymentMethod: "cod",
  });

  // Cannot review before delivered
  await assert.rejects(
    () => reviewService.createReview("cust_1", { shopId: s1.id, orderId: ord.id, rating: 5, comment: "Great!" }),
    (err) => err.status === 400 && err.code === "ORDER_NOT_DELIVERED",
  );

  await orderService.updateOrderStatus("seller_1", ord.id, { status: "confirmed" });
  await orderService.updateOrderStatus("seller_1", ord.id, { status: "processing" });
  await orderService.updateOrderStatus("seller_1", ord.id, { status: "shipped" });
  await orderService.updateOrderStatus("seller_1", ord.id, { status: "delivered" });

  // Seller cannot review own shop
  await assert.rejects(
    () => reviewService.createReview("seller_1", { shopId: s1.id, orderId: ord.id, rating: 5, comment: "Self" }),
    (err) => err.status === 403 && err.code === "SELF_REVIEW_FORBIDDEN",
  );

  // Invalid rating rejected
  assert.equal(createReviewSchema.safeParse({ shopId: s1.id, orderId: ord.id, rating: 6, comment: "Too high" }).success, false);

  const rev = await reviewService.createReview("cust_1", { shopId: s1.id, orderId: ord.id, rating: 5, comment: "Excellent tea!" });
  assert.equal(rev.rating, 5);

  // Duplicate review rejected
  await assert.rejects(
    () => reviewService.createReview("cust_1", { shopId: s1.id, orderId: ord.id, rating: 4, comment: "Again" }),
    (err) => err.status === 409 && err.code === "DUPLICATE_REVIEW",
  );

  // Another seller cannot respond
  await assert.rejects(
    () => reviewService.respondToReview("seller_2", rev.id, "Hijack"),
    (err) => err.status === 403,
  );

  const responded = await reviewService.respondToReview("seller_1", rev.id, "Thank you!");
  assert.equal(responded.sellerResponse.text, "Thank you!");
});
