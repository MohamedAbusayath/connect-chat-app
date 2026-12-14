const ApiResponse = require("../../utils/ApiResponse");

function createCartController(cartService) {
  return {
    async get(req, res, next) {
      try {
        const cart = await cartService.getCart(req.user.userId, req.params.shopId);
        return ApiResponse.success(res, { cart });
      } catch (error) {
        return next(error);
      }
    },

    async addItem(req, res, next) {
      try {
        const cart = await cartService.addItem(req.user.userId, req.params.shopId, req.validated.body);
        return ApiResponse.success(res, { cart }, 201);
      } catch (error) {
        return next(error);
      }
    },

    async updateItem(req, res, next) {
      try {
        const cart = await cartService.updateItem(req.user.userId, req.params.shopId, req.params.itemId, req.validated.body);
        return ApiResponse.success(res, { cart });
      } catch (error) {
        return next(error);
      }
    },

    async removeItem(req, res, next) {
      try {
        const cart = await cartService.removeItem(req.user.userId, req.params.shopId, req.params.itemId);
        return ApiResponse.success(res, { cart });
      } catch (error) {
        return next(error);
      }
    },

    async clear(req, res, next) {
      try {
        const cart = await cartService.clearCart(req.user.userId, req.params.shopId);
        return ApiResponse.success(res, { cart });
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = { createCartController };
