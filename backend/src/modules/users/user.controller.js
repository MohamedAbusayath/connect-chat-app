const ApiResponse = require("../../utils/ApiResponse");

function createUserController(userService) {
  return {
    async search(req, res) {
      return ApiResponse.success(res, await userService.search(req.query.q, req.user.sub));
    },

    async getById(req, res) {
      return ApiResponse.success(res, await userService.getById(req.params.userId));
    },

    async me(req, res) {
      return ApiResponse.success(res, await userService.getById(req.user.sub));
    },

    async updateMe(req, res) {
      return ApiResponse.success(res, await userService.updateProfile(req.user.sub, req.validated.body));
    },
  };
}

module.exports = { createUserController };
