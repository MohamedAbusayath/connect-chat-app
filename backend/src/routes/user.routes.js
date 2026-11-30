const express = require("express");
const { requireAuth } = require("../middleware/auth.middleware");
const { validate } = require("../middleware/validate.middleware");
const schemas = require("../validators/schemas");
const { createUserController } = require("../controllers/user.controller");

function createUserRouter(userService) {
  const router = express.Router();
  const controller = createUserController(userService);
  router.get("/search", requireAuth, controller.search);
  router.get("/me", requireAuth, controller.me);
  router.patch("/me", requireAuth, validate(schemas.updateProfile), controller.updateMe);
  router.get("/:userId", requireAuth, controller.getById);
  return router;
}

module.exports = { createUserRouter };
