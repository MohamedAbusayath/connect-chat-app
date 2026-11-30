const path = require("node:path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(__dirname, "../../.env"), quiet: true });

const config = Object.freeze({
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI?.trim() || null,
  mongoServerSelectionTimeoutMs: Number(process.env.MONGODB_SERVER_SELECTION_TIMEOUT_MS) || 5000,
  corsOrigin: process.env.CORS_ORIGIN || null,
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET,
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET,
  accessTokenExpiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN || "15m",
  refreshTokenExpiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || "7d",
  allowDemoMode: process.env.ALLOW_DEMO_MODE !== "false",
});

function assertEnvironment() {
  for (const [name, secret] of [
    ["JWT_ACCESS_SECRET", config.jwtAccessSecret],
    ["JWT_REFRESH_SECRET", config.jwtRefreshSecret],
  ]) {
    if (!secret || secret.length < 32 || /replace-with|change-me|your-secret/i.test(secret)) {
      throw new Error(`${name} must be configured with at least 32 non-placeholder characters`);
    }
  }
  if (config.jwtAccessSecret === config.jwtRefreshSecret) {
    throw new Error("JWT access and refresh secrets must be different");
  }
  if (config.nodeEnv === "production" && !config.mongoUri) {
    throw new Error("MONGODB_URI is required in production");
  }
  if (!config.mongoUri && !["development", "test"].includes(config.nodeEnv)) {
    throw new Error("Demo-memory mode is only permitted in development or test");
  }
  if (!config.mongoUri && !config.allowDemoMode) {
    throw new Error("Demo-memory mode is disabled; configure MONGODB_URI");
  }
  if (config.nodeEnv === "production" && !String(config.corsOrigin || "").startsWith("https://")) {
    throw new Error("CORS_ORIGIN must use HTTPS in production");
  }
}

module.exports = { config, assertEnvironment };
