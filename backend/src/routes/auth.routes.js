const express = require("express");
const rateLimit = require("express-rate-limit");
const { requireAuth } = require("../middleware/auth.middleware");
const { validate } = require("../middleware/validate.middleware");
const { requireSameOrigin } = require("../config/cors");
const schemas = require("../validators/schemas");
const { createAuthController } = require("../controllers/auth.controller");

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});
const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});

function createAuthRouter(authService, { includeLogoutAll = true } = {}) {
  const router = express.Router();
  const controller = createAuthController(authService);
  router.post("/login", authLimiter, requireSameOrigin, validate(schemas.login, "body", "Invalid email or password"), controller.login);
  router.post("/register", authLimiter, requireSameOrigin, validate(schemas.register), controller.register);
  router.get("/me", requireAuth, controller.me);
  router.post("/refresh", refreshLimiter, requireSameOrigin, controller.refresh);
  router.post("/logout", requireSameOrigin, controller.logout);
  if (includeLogoutAll) router.post("/logout-all", requireAuth, controller.logoutAll);
  return router;
}

module.exports = { createAuthRouter };
