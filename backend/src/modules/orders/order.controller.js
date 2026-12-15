const ApiResponse = require("../../utils/ApiResponse");

function createOrderController(orderService) {
  return {
    async listMine(req, res, next) {
      try {
        const result = await orderService.listCustomerOrders(req.user.userId, req.query);
        return ApiResponse.success(res, result);
      } catch (error) {
        return next(error);
      }
    },

    async list(req, res, next) {
      try {
        const result = await orderService.listSellerOrders(req.user.userId, req.query);
        return ApiResponse.success(res, result);
      } catch (error) {
        return next(error);
      }
    },

    async getOne(req, res, next) {
      try {
        const order = await orderService.getSellerOrder(req.user.userId, req.params.orderId);
        return ApiResponse.success(res, { order });
      } catch (error) {
        return next(error);
      }
    },

    async updateStatus(req, res, next) {
      try {
        const order = await orderService.updateOrderStatus(req.user.userId, req.params.orderId, req.validated.body);
        return ApiResponse.success(res, { order });
      } catch (error) {
        return next(error);
      }
    },

    async history(req, res, next) {
      try {
        const result = await orderService.getOrderHistory(req.user.userId, req.params.orderId);
        return ApiResponse.success(res, result);
      } catch (error) {
        return next(error);
      }
    },

    async tracking(req, res, next) {
      try {
        const tracking = await orderService.getCustomerOrderTracking(req.user.userId, req.params.orderId);
        return ApiResponse.success(res, { tracking });
      } catch (error) {
        return next(error);
      }
    },

    async checkoutSummary(req, res, next) {
      try {
        const summary = await orderService.getCheckoutSummary(req.user.userId, req.validated.body.shopId);
        return ApiResponse.success(res, summary);
      } catch (error) {
        return next(error);
      }
    },

    async checkout(req, res, next) {
      try {
        const order = await orderService.checkoutOrder(req.user.userId, req.validated.body);
        return ApiResponse.success(res, { order }, 201);
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = { createOrderController };
