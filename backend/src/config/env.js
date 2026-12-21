const path = require("node:path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(__dirname, "../../.env"), quiet: true });

const corsOriginsValue = process.env.CORS_ORIGINS ?? process.env.CORS_ORIGIN ?? "";

function parseCorsOrigins(value) {
  return [...new Set(
    value.split(",")
      .map((origin) => origin.trim())
      .filter(Boolean)
      .map(normalizeCorsOrigin),
  )];
}

function getProductionCorsOriginIssue(origin) {
  let url;
  try {
    url = new URL(origin);
  } catch {
    return "not a valid URL";
  }
  if (url.protocol !== "https:") return "must use HTTPS";
  if (url.username || url.password) return "must not contain credentials";
  if (!url.hostname || url.hostname.includes("*")) return "must use a specific hostname";
  if (url.pathname !== "/" || url.search || url.hash) {
    return "must not contain a path, query, or fragment";
  }
  return null;
}

function normalizeCorsOrigin(origin) {
  if (getProductionCorsOriginIssue(origin)) return origin;
  return new URL(origin).origin;
}

function safeCorsOriginForLog(origin) {
  try {
    const url = new URL(origin);
    return `${url.protocol}//${url.hostname}${url.port ? `:${url.port}` : ""}`;
  } catch {
    return "<invalid URL value>";
  }
}

const config = Object.freeze({
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI?.trim() || null,
  mongoServerSelectionTimeoutMs: Number(process.env.MONGODB_SERVER_SELECTION_TIMEOUT_MS) || 5000,
  corsOrigins: Object.freeze(parseCorsOrigins(corsOriginsValue)),
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET,
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET,
  accessTokenExpiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN || "15m",
  refreshTokenExpiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || "7d",
  allowDemoMode: process.env.ALLOW_DEMO_MODE !== "false",
  cashfreeClientId: process.env.CASHFREE_CLIENT_ID || "",
  cashfreeClientSecret: process.env.CASHFREE_CLIENT_SECRET || "",
  cashfreeEnv: (process.env.CASHFREE_ENV || "TEST").toUpperCase(),
  cashfreeApiVersion: process.env.CASHFREE_API_VERSION || "2025-01-01",
  paymentExpiryMinutes: Number(process.env.PAYMENT_EXPIRY_MINUTES) || 30,
  paymentExpiryCheckIntervalMs: Number(process.env.PAYMENT_EXPIRY_CHECK_INTERVAL_MS) || 60000,
  rabbitmqEnabled: process.env.RABBITMQ_ENABLED === "true",
  rabbitmqUrl: process.env.RABBITMQ_URL || "",
  rabbitmqPrefetch: Number(process.env.RABBITMQ_PREFETCH) || 10,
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
  if (config.nodeEnv === "production") {
    const invalidOrigins = config.corsOrigins
      .map((origin, index) => ({
        index,
        origin: safeCorsOriginForLog(origin),
        reason: getProductionCorsOriginIssue(origin),
      }))
      .filter((entry) => entry.reason);
    if (!config.corsOrigins.length || invalidOrigins.length) {
      console.error("Production CORS_ORIGINS validation failed", {
        parsedOrigins: config.corsOrigins.map(safeCorsOriginForLog),
        invalidOrigins: config.corsOrigins.length
          ? invalidOrigins
          : [{ index: 0, origin: "<none>", reason: "at least one HTTPS origin is required" }],
      });
      throw new Error("CORS_ORIGINS must contain valid HTTPS origins in production");
    }
  }
}

module.exports = { config, assertEnvironment, getProductionCorsOriginIssue, parseCorsOrigins };
