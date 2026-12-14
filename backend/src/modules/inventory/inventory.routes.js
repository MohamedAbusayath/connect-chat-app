const express = require("express");
const { requireAuth } = require("../../middleware/auth.middleware");
const { validate } = require("../../middleware/validate.middleware");
const { adjustInventorySchema } = require("./inventory.validation");
const { createInventoryController } = require("./inventory.controller");

function createInventoryRouter(inventoryService) {
  const router = express.Router();
  const controller = createInventoryController(inventoryService);

  router.get("/", requireAuth, controller.list);
  router.get("/summary", requireAuth, controller.summary);
  router.get("/:productId", requireAuth, controller.getProduct);
  router.patch("/:productId/adjust", requireAuth, validate(adjustInventorySchema), controller.adjust);
  router.get("/:productId/history", requireAuth, controller.history);

  return router;
}

module.exports = { createInventoryRouter };
