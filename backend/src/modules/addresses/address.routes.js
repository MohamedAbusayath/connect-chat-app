const express = require("express");
const { requireAuth } = require("../../middleware/auth.middleware");
const { validate } = require("../../middleware/validate.middleware");
const { createAddressSchema, updateAddressSchema } = require("./address.validation");
const { createAddressController } = require("./address.controller");

function createAddressRouter(addressService) {
  const router = express.Router();
  const controller = createAddressController(addressService);

  router.get("/", requireAuth, controller.list);
  router.post("/", requireAuth, validate(createAddressSchema), controller.create);
  router.patch("/:addressId", requireAuth, validate(updateAddressSchema), controller.update);
  router.delete("/:addressId", requireAuth, controller.remove);
  router.patch("/:addressId/default", requireAuth, controller.setDefault);

  return router;
}

module.exports = { createAddressRouter };
