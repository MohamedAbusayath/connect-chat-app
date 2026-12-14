const express = require("express");
const { requireAuth } = require("../../middleware/auth.middleware");
const { validate } = require("../../middleware/validate.middleware");
const { createShopSchema, updateShopSchema } = require("./store.validation");
const { createStoreController } = require("./store.controller");

function createStoreRouter(storeService, productService) {
  const router = express.Router();
  const controller = createStoreController(storeService, productService);

  router.get("/mine", requireAuth, controller.getMine);
  router.get("/dashboard", requireAuth, controller.getDashboard);
  router.get("/analytics/summary", requireAuth, controller.analyticsSummary);
  router.get("/analytics/sales", requireAuth, controller.analyticsSales);
  router.get("/analytics/top-products", requireAuth, controller.analyticsTopProducts);
  router.get("/analytics/order-breakdown", requireAuth, controller.analyticsOrderBreakdown);
  router.post("/", requireAuth, validate(createShopSchema), controller.create);
  router.patch("/:shopId", requireAuth, validate(updateShopSchema), controller.update);
  router.post("/:shopId/publish", requireAuth, controller.publish);
  router.post("/:shopId/unpublish", requireAuth, controller.unpublish);
  router.get("/public", controller.listPublic);
  router.get("/public/:slug", controller.getPublicBySlug);
  router.get("/public/:slug/products", controller.listPublicProducts);

  return router;
}

module.exports = { createStoreRouter };
