const ApiResponse = require("../../utils/ApiResponse");

function createPaymentController(paymentService) {
  return {
    async createSession(req, res, next) {
      try {
        const session = await paymentService.createSession(req.user.userId, req.validated.body.orderId);
        return ApiResponse.success(res, session, 201);
      } catch (error) {
        return next(error);
      }
    },

    async verify(req, res, next) {
      try {
        const result = await paymentService.verifyPayment(req.user.userId, req.validated.body.orderId);
        return ApiResponse.success(res, result);
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = { createPaymentController };
