const express = require("express");
const { requireAuth } = require("../../middleware/auth.middleware");
const { validate } = require("../../middleware/validate.middleware");
const { createProductSchema, updateProductSchema } = require("./product.validation");
const { createProductController } = require("./product.controller");

function createProductRouter(productService) {
  const router = express.Router();
  const controller = createProductController(productService);

  router.get("/public/:productId", controller.getPublicOne);
  router.get("/", requireAuth, controller.list);
  router.post("/", requireAuth, validate(createProductSchema), controller.create);
  router.get("/:productId", requireAuth, controller.getOne);
  router.patch("/:productId", requireAuth, validate(updateProductSchema), controller.update);
  router.delete("/:productId", requireAuth, controller.remove);

  return router;
}

module.exports = { createProductRouter };
