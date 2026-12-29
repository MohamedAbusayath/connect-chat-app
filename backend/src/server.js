const http = require("node:http");
const { createApp } = require("./app");
const { assertEnvironment, config } = require("./config/env");
const { connectDatabase, mongoose } = require("./config/database");
const { createServices } = require("./services");
const { createSocketServer } = require("./sockets/socket");
const { startPaymentExpiryScheduler } = require("./modules/payments/payment.scheduler");
const logger = require("./utils/logger");
const {
  connectRabbitMQ,
  closeRabbitMQ,
  registerConsumerRecovery,
  isRabbitMQShuttingDown,
} = require("./config/rabbitmq");
const { setupRabbitMQTopology } = require("./messaging/topology");
const { ProcessedEvent } = require("./models/ProcessedEvent");
const { createIdempotencyService } = require("./messaging/idempotency.service");
const { createNotificationConsumer } = require("./messaging/consumers/notification.consumer");
const { createChatEventConsumer } = require("./messaging/consumers/chat-event.consumer");
const { createInvoiceConsumer } = require("./messaging/consumers/invoice.consumer");
const { createPaymentReconcileConsumer } = require("./messaging/consumers/payment-reconcile.consumer");

async function start() {
  assertEnvironment();

  let mongoEnabled = false;

  if (!config.mongoUri) {

  } else {
    try {
      await connectDatabase();
      mongoEnabled = true;
      logger.info("Storage mode: MongoDB persistent");
      mongoose.connection.on("disconnected", () => {
        logger.error("MongoDB connection lost", { readyState: mongoose.connection.readyState });
      });
      mongoose.connection.on("reconnected", () => {
        logger.info("MongoDB reconnected", { readyState: mongoose.connection.readyState });
      });
      mongoose.connection.on("error", (err) => {
        logger.error("MongoDB connection error", {
          name: err?.name || "MongoError",
          message: err?.message || "Unknown connection error",
          code: err?.code || "UNKNOWN",
          readyState: mongoose.connection.readyState,
        });
      });
    } catch (error) {
      logger.error("MongoDB connection failed; refusing to start persistent application", {
        error: error.name || "ConnectionError",
        code: error.code || "UNKNOWN",
      });
      await mongoose.disconnect().catch(() => { });
      process.exitCode = 1;
      return null;
    }
  }

  let rabbitmq = null;

  if (config.rabbitmqEnabled) {
    rabbitmq = await connectRabbitMQ();

    await setupRabbitMQTopology(rabbitmq.publisherChannel);
  }

  const services = createServices({ mongoEnabled, rabbitmq });
  const app = createApp({ services, mongoEnabled });
  const server = http.createServer(app);
  const io = createSocketServer(server, services);

  const activeConsumers = new Map();
  if (rabbitmq) {
    const idempotencyService = createIdempotencyService({ ProcessedEvent });
    const consumerSpecs = [
      {
        name: "notification",
        build: (ch) =>
          createNotificationConsumer({
            consumerChannel: ch,
            publisherChannel: rabbitmq.publisherChannel,
            idempotencyService,
            maxRetries: config.rabbitmqMaxRetries,
            logger,
            io,
          }),
      },
      {
        name: "chat-event",
        build: (ch) =>
          createChatEventConsumer({
            consumerChannel: ch,
            publisherChannel: rabbitmq.publisherChannel,
            idempotencyService,
            maxRetries: config.rabbitmqMaxRetries,
            logger,
            messageService: services.messages,
          }),
      },
      {
        name: "invoice",
        build: (ch) =>
          createInvoiceConsumer({
            consumerChannel: ch,
            publisherChannel: rabbitmq.publisherChannel,
            idempotencyService,
            maxRetries: config.rabbitmqMaxRetries,
            logger,
            invoiceService: services.invoices,
          }),
      },
      {
        name: "payment-reconcile",
        build: (ch) =>
          createPaymentReconcileConsumer({
            consumerChannel: ch,
            publisherChannel: rabbitmq.publisherChannel,
            idempotencyService,
            maxRetries: config.rabbitmqMaxRetries,
            logger,
            paymentService: services.payments,
          }),
      },
    ];

    try {
      for (const spec of consumerSpecs) {
        const consumer = spec.build(rabbitmq.consumerChannels[spec.name]);
        await consumer.start();
        activeConsumers.set(spec.name, consumer);
        registerConsumerRecovery(spec.name, async (newChannel) => {
          logger.info("RabbitMQ consumer recovery started", { consumerName: spec.name });
          const restarted = spec.build(newChannel);
          await restarted.start();
          if (isRabbitMQShuttingDown()) {
            await restarted.stop().catch(() => {});
            return;
          }
          activeConsumers.set(spec.name, restarted);
          logger.info("RabbitMQ consumer recovery completed", { consumerName: spec.name });
        });
      }
    } catch (startupError) {
      for (const started of activeConsumers.values()) {
        await started.stop().catch(() => {});
      }
      activeConsumers.clear();
      await closeRabbitMQ().catch(() => {});
      throw startupError;
    }
  }

  try {
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(config.port, resolve);
    });
    logger.info(`Server running on port ${config.port}`);
  } catch (listenError) {
    for (const started of activeConsumers.values()) {
      await started.stop().catch(() => {});
    }
    activeConsumers.clear();
    await new Promise((resolve) => io.close(resolve));
    if (mongoose.connection.readyState) await mongoose.disconnect();
    if (rabbitmq) await closeRabbitMQ().catch(() => {});
    throw listenError;
  }

  const paymentExpiryScheduler = startPaymentExpiryScheduler({
    paymentService: services.payments,
    intervalMs: config.paymentExpiryCheckIntervalMs,
    logger,
  });

  async function shutdown() {
    paymentExpiryScheduler.stop();
    for (const consumer of activeConsumers.values()) {
      await consumer.stop().catch(() => {});
    }
    activeConsumers.clear();
    await new Promise((resolve) => io.close(resolve));
    if (mongoose.connection.readyState) await mongoose.disconnect();
    if (rabbitmq) await closeRabbitMQ();
    process.exit(0);
  }
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
  return { app, server, io, services, mongoEnabled };
}

if (require.main === module) {
  start().catch((error) => {
    logger.error("Application startup failed", {
      error: error.name || "Error",
      code: error.code || "UNKNOWN",
      message: error.message,
    });
    process.exitCode = 1;
  });
}

module.exports = { start };
