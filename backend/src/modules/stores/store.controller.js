const ApiResponse = require("../../utils/ApiResponse");

function createStoreController(storeService, productService) {
  return {
    async getMine(req, res, next) {
      try {
        const result = await storeService.getMyShop(req.user.userId);
        return ApiResponse.success(res, result);
      } catch (error) {
        return next(error);
      }
    },

    async getDashboard(req, res, next) {
      try {
        const result = await storeService.getSellerDashboard(req.user.userId);
        return ApiResponse.success(res, result);
      } catch (error) {
        return next(error);
      }
    },

    async create(req, res, next) {
      try {
        const shop = await storeService.createShop(req.user.userId, req.validated.body);
        return ApiResponse.success(res, { shop }, 201);
      } catch (error) {
        return next(error);
      }
    },

    async update(req, res, next) {
      try {
        const shop = await storeService.updateMyShop(req.user.userId, req.params.shopId, req.validated.body);
        return ApiResponse.success(res, { shop });
      } catch (error) {
        return next(error);
      }
    },

    async publish(req, res, next) {
      try {
        const shop = await storeService.publishMyShop(req.user.userId, req.params.shopId);
        return ApiResponse.success(res, { shop });
      } catch (error) {
        return next(error);
      }
    },

    async unpublish(req, res, next) {
      try {
        const shop = await storeService.unpublishMyShop(req.user.userId, req.params.shopId);
        return ApiResponse.success(res, { shop });
      } catch (error) {
        return next(error);
      }
    },

    async getPublicBySlug(req, res, next) {
      try {
        const shop = await storeService.getPublicShopBySlug(req.params.slug);
        return ApiResponse.success(res, { shop });
      } catch (error) {
        return next(error);
      }
    },

    async listPublic(req, res, next) {
      try {
        const result = await storeService.listPublicShops(req.query);
        return ApiResponse.success(res, result);
      } catch (error) {
        return next(error);
      }
    },

    async listPublicProducts(req, res, next) {
      try {
        const shop = await storeService.getPublicShopBySlug(req.params.slug);
        const result = await productService.listPublicProductsByShop(shop.id, req.query);
        return ApiResponse.success(res, result);
      } catch (error) {
        return next(error);
      }
    },

    async analyticsSummary(req, res, next) {
      try {
        const data = await storeService.getAnalyticsSummary(req.user.userId, req.query);
        return ApiResponse.success(res, data);
      } catch (error) {
        return next(error);
      }
    },

    async analyticsSales(req, res, next) {
      try {
        const data = await storeService.getSalesReport(req.user.userId, req.query);
        return ApiResponse.success(res, data);
      } catch (error) {
        return next(error);
      }
    },

    async analyticsTopProducts(req, res, next) {
      try {
        const data = await storeService.getTopProducts(req.user.userId);
        return ApiResponse.success(res, data);
      } catch (error) {
        return next(error);
      }
    },

    async analyticsOrderBreakdown(req, res, next) {
      try {
        const data = await storeService.getOrderBreakdown(req.user.userId);
        return ApiResponse.success(res, data);
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = { createStoreController };
