const ApiResponse = require("../../utils/ApiResponse");

function createProductController(productService) {
  return {
    async list(req, res, next) {
      try {
        const result = await productService.listProducts(req.user.userId, req.query);
        return ApiResponse.success(res, result);
      } catch (error) {
        return next(error);
      }
    },

    async create(req, res, next) {
      try {
        const product = await productService.createProduct(req.user.userId, req.validated.body);
        return ApiResponse.success(res, { product }, 201);
      } catch (error) {
        return next(error);
      }
    },

    async getOne(req, res, next) {
      try {
        const product = await productService.getProduct(req.user.userId, req.params.productId);
        return ApiResponse.success(res, { product });
      } catch (error) {
        return next(error);
      }
    },

    async update(req, res, next) {
      try {
        const product = await productService.updateProduct(req.user.userId, req.params.productId, req.validated.body);
        return ApiResponse.success(res, { product });
      } catch (error) {
        return next(error);
      }
    },

    async remove(req, res, next) {
      try {
        const result = await productService.deleteProduct(req.user.userId, req.params.productId);
        return ApiResponse.success(res, result);
      } catch (error) {
        return next(error);
      }
    },

    async getPublicOne(req, res, next) {
      try {
        const product = await productService.getPublicProduct(req.params.productId);
        return ApiResponse.success(res, { product });
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = { createProductController };
