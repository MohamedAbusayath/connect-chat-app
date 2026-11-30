const express = require("express");
const { requireAuth } = require("../middleware/auth.middleware");
const { validate } = require("../middleware/validate.middleware");
const schemas = require("../validators/schemas");
const { createMessageController } = require("../controllers/message.controller");

function createMessageRouter(messageService, { includeCreate = true } = {}) {
  const router = express.Router();
  const controller = createMessageController(messageService);
  router.get("/:conversationId/messages", requireAuth, controller.list);
  if (includeCreate) {
    router.post("/:conversationId/messages", requireAuth, validate(schemas.createMessage), controller.create);
  }
  return router;
}

module.exports = { createMessageRouter };
