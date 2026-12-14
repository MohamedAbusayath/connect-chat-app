const express = require("express");
const { requireAuth } = require("../../middleware/auth.middleware");
const { validate } = require("../../middleware/validate.middleware");
const { createReviewSchema, sellerResponseSchema } = require("./review.validation");
const { createReviewController } = require("./review.controller");

function createReviewRouter(reviewService) {
  const router = express.Router();
  const controller = createReviewController(reviewService);

  router.get("/shop", requireAuth, controller.listShop);
  router.post("/", requireAuth, validate(createReviewSchema), controller.create);
  router.patch("/:reviewId/response", requireAuth, validate(sellerResponseSchema), controller.respond);

  return router;
}

module.exports = { createReviewRouter };
