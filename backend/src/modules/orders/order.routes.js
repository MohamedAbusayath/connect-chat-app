const express = require("express");
const { requireAuth } = require("../../middleware/auth.middleware");
const { validate } = require("../../middleware/validate.middleware");
const { updateOrderStatusSchema, checkoutSummarySchema, checkoutSchema } = require("./order.validation");
const { createOrderController } = require("./order.controller");

function createOrderRouter(orderService) {
  const router = express.Router();
  const controller = createOrderController(orderService);

  router.post("/checkout/summary", requireAuth, validate(checkoutSummarySchema), controller.checkoutSummary);
  router.post("/checkout", requireAuth, validate(checkoutSchema), controller.checkout);
  router.get("/mine", requireAuth, controller.listMine);
  router.get("/", requireAuth, controller.list);
  router.get("/:orderId", requireAuth, controller.getOne);
  router.patch("/:orderId/status", requireAuth, validate(updateOrderStatusSchema), controller.updateStatus);
  router.get("/:orderId/tracking", requireAuth, controller.tracking);
  router.get("/:orderId/history", requireAuth, controller.history);

  return router;
}

module.exports = { createOrderRouter };
