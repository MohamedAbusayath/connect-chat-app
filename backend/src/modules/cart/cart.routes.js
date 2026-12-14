const express = require("express");
const { requireAuth } = require("../../middleware/auth.middleware");
const { validate } = require("../../middleware/validate.middleware");
const { addCartItemSchema, updateCartItemSchema } = require("./cart.validation");
const { createCartController } = require("./cart.controller");

function createCartRouter(cartService) {
  const router = express.Router();
  const controller = createCartController(cartService);

  router.get("/:shopId", requireAuth, controller.get);
  router.post("/:shopId/items", requireAuth, validate(addCartItemSchema), controller.addItem);
  router.patch("/:shopId/items/:itemId", requireAuth, validate(updateCartItemSchema), controller.updateItem);
  router.delete("/:shopId/items/:itemId", requireAuth, controller.removeItem);
  router.delete("/:shopId", requireAuth, controller.clear);

  return router;
}

module.exports = { createCartRouter };
