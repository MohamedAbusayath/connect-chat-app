const crypto = require("node:crypto");
const cookieParser = require("cookie-parser");
const express = require("express");
const helmet = require("helmet");
const { createCorsMiddleware } = require("./config/cors");
const { createAuthRouter } = require("./modules/auth/auth.routes");
const { createConversationRouter } = require("./modules/conversations/conversation.routes");
const { createHealthRouter } = require("./modules/health/health.routes");
const { createMessageRouter } = require("./modules/messages/message.routes");
const { createUserRouter } = require("./modules/users/user.routes");
const { errorMiddleware } = require("./middleware/error.middleware");

function createApp({ services, mongoEnabled }) {
  const app = express();
  app.set("trust proxy", 1);
  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use(createCorsMiddleware());
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use((req, res, next) => {
    req.id = crypto.randomUUID();
    res.setHeader("X-Request-ID", req.id);
    next();
  });

  app.use("/api/auth", createAuthRouter(services.auth));
  app.use("/auth", createAuthRouter(services.auth, { includeLogoutAll: false }));
  app.use("/api/users", createUserRouter(services.users));
  app.use("/api/conversations", createConversationRouter(services.conversations));
  app.use("/conversations", createConversationRouter(services.conversations));
  app.use("/api/conversations", createMessageRouter(services.messages));
  app.use("/conversations", createMessageRouter(services.messages, { includeCreate: false }));
  app.use("/health", createHealthRouter({ mongoEnabled }));

  app.use(errorMiddleware);
  return app;
}

module.exports = { createApp };
