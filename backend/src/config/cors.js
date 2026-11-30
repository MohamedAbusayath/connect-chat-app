const cors = require("cors");
const { config } = require("./env");

function getAllowedOrigins() {
  const origins = new Set(config.corsOrigins);
  if (config.nodeEnv !== "production") {
    origins.add("http://localhost:5173");
    origins.add("http://127.0.0.1:5173");
    origins.add("http://localhost:5174");
    origins.add("http://127.0.0.1:5174");
  }
  return origins;
}

function createCorsMiddleware() {
  const allowedOrigins = getAllowedOrigins();
  return cors({
    origin(origin, callback) {
      callback(null, !origin || allowedOrigins.has(origin));
    },
    credentials: true,
  });
}

function requireSameOrigin(req, res, next) {
  const origin = req.get("origin");
  if (origin && !getAllowedOrigins().has(origin)) {
    return res.status(403).json({ status: "error", message: "Request origin is not allowed" });
  }
  next();
}

module.exports = { createCorsMiddleware, getAllowedOrigins, requireSameOrigin };
