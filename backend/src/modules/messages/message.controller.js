const ApiResponse = require("../../utils/ApiResponse");

function createMessageController(messageService) {
  return {
    async list(req, res) {
      const messages = await messageService.list(req.user.sub, req.params.conversationId, req.query);
      return ApiResponse.success(res, messages);
    },

    async create(req, res) {
      const result = await messageService.createRest(
        req.user.sub,
        req.params.conversationId,
        req.validated.body
      );
      return ApiResponse.success(res, result.message, result.status);
    },
  };
}

module.exports = { createMessageController };
