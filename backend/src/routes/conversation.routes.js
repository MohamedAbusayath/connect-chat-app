const express = require("express");
const { requireAuth } = require("../middleware/auth.middleware");
const { validate } = require("../middleware/validate.middleware");
const schemas = require("../validators/schemas");
const { createConversationController } = require("../controllers/conversation.controller");

function createConversationRouter(conversationService) {
  const router = express.Router();
  const controller = createConversationController(conversationService);
  router.get("/", requireAuth, controller.list);
  router.post("/", requireAuth, validate(schemas.createConversation), controller.create);
  return router;
}

module.exports = { createConversationRouter };
