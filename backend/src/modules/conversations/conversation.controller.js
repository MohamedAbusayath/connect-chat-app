const ApiResponse = require("../../utils/ApiResponse");

function createConversationController(conversationService) {
  return {
    async list(req, res) {
      return ApiResponse.success(res, await conversationService.listForUser(req.user.sub));
    },

    async create(req, res) {
      const conversation = await conversationService.createForUser(req.user.sub, req.validated.body);
      return ApiResponse.success(res, conversation, 201);
    },
  };
}

module.exports = { createConversationController };
