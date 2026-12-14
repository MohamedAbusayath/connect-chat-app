const ApiResponse = require("../../utils/ApiResponse");

function createReviewController(reviewService) {
  return {
    async listShop(req, res, next) {
      try {
        const result = await reviewService.listShopReviews(req.user.userId, req.query);
        return ApiResponse.success(res, result);
      } catch (error) {
        return next(error);
      }
    },

    async create(req, res, next) {
      try {
        const review = await reviewService.createReview(req.user.userId, req.validated.body);
        return ApiResponse.success(res, { review }, 201);
      } catch (error) {
        return next(error);
      }
    },

    async respond(req, res, next) {
      try {
        const review = await reviewService.respondToReview(req.user.userId, req.params.reviewId, req.validated.body.text);
        return ApiResponse.success(res, { review });
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = { createReviewController };
