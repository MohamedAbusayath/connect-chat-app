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
const { createStoreRouter } = require("./modules/stores/store.routes");
const { createProductRouter } = require("./modules/products/product.routes");
const { createInventoryRouter } = require("./modules/inventory/inventory.routes");
const { createOrderRouter } = require("./modules/orders/order.routes");
const { createInvoiceRouter } = require("./modules/invoices/invoice.routes");
const { createReviewRouter } = require("./modules/reviews/review.routes");
const { createCartRouter } = require("./modules/cart/cart.routes");
const { createAddressRouter } = require("./modules/addresses/address.routes");
const { createPaymentRouter } = require("./modules/payments/payment.routes");
const { createPaymentWebhookHandler } = require("./modules/payments/payment.webhook");
const { errorMiddleware } = require("./middleware/error.middleware");

function createApp({ services, mongoEnabled }) {
  const app = express();
  app.set("trust proxy", 1);
  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use(createCorsMiddleware());
  app.post("/api/payments/webhook", express.raw({ type: "application/json" }), createPaymentWebhookHandler(services.payments));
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
  app.use("/api/stores", createStoreRouter(services.stores, services.products));
  app.use("/api/products", createProductRouter(services.products));
  app.use("/api/inventory", createInventoryRouter(services.inventory));
  app.use("/api/orders", createOrderRouter(services.orders));
  app.use("/api/invoices", createInvoiceRouter(services.invoices));
  app.use("/api/reviews", createReviewRouter(services.reviews));
  app.use("/api/cart", createCartRouter(services.cart));
  app.use("/api/addresses", createAddressRouter(services.addresses));
  app.use("/api/payments", createPaymentRouter(services.payments));
  app.use("/api/conversations", createConversationRouter(services.conversations));
  app.use("/conversations", createConversationRouter(services.conversations));
  app.use("/api/conversations", createMessageRouter(services.messages));
  app.use("/conversations", createMessageRouter(services.messages, { includeCreate: false }));
  app.use("/health", createHealthRouter({ mongoEnabled }));

  app.use(errorMiddleware);
  return app;
}

module.exports = { createApp };
