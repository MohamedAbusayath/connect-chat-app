const ApiResponse = require("../../utils/ApiResponse");

function createInventoryController(inventoryService) {
  return {
    async list(req, res, next) {
      try {
        const result = await inventoryService.listInventory(req.user.userId, req.query);
        return ApiResponse.success(res, result);
      } catch (error) {
        return next(error);
      }
    },

    async summary(req, res, next) {
      try {
        const result = await inventoryService.getSummary(req.user.userId);
        return ApiResponse.success(res, result);
      } catch (error) {
        return next(error);
      }
    },

    async getProduct(req, res, next) {
      try {
        const items = await inventoryService.getProductInventory(req.user.userId, req.params.productId);
        return ApiResponse.success(res, { items });
      } catch (error) {
        return next(error);
      }
    },

    async adjust(req, res, next) {
      try {
        const item = await inventoryService.adjustInventory(req.user.userId, req.params.productId, req.validated.body);
        return ApiResponse.success(res, { item });
      } catch (error) {
        return next(error);
      }
    },

    async history(req, res, next) {
      try {
        const result = await inventoryService.getHistory(req.user.userId, req.params.productId);
        return ApiResponse.success(res, result);
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = { createInventoryController };
