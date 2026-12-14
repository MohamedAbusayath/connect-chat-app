const ApiResponse = require("../utils/ApiResponse");
const { authenticateAccessToken } = require("../modules/auth/auth.service");

function getBearer(req) {
  return req.headers.authorization?.replace(/^Bearer\s+/i, "") || null;
}

function requireAuth(req, res, next) {
  try {
    const decoded = authenticateAccessToken(getBearer(req));
    req.user = { ...decoded, userId: decoded.userId || decoded.sub };
    next();
  } catch {
    ApiResponse.error(res, 401, "Invalid or expired access token");
  }
}

module.exports = { requireAuth };
