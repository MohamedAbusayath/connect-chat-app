const mongoose = require("mongoose");
const ApiError = require("../utils/ApiError");
const ApiResponse = require("../utils/ApiResponse");
const logger = require("../utils/logger");

function errorMiddleware(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof ApiError) {
    return ApiResponse.error(res, err.status, err.message, err.code);
  }
  if (err instanceof mongoose.Error.CastError) {
    return ApiResponse.error(res, 400, "Invalid identifier");
  }
  logger.error("Request failed", { requestId: req.id, method: req.method, path: req.path });
  return ApiResponse.error(res, 500, "Internal server error");
}

module.exports = { errorMiddleware };
