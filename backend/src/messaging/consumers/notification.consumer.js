const { QUEUES } = require("../topology");
const { createBaseConsumer } = require("./consumer.base");

function createNotificationConsumer({
  consumerChannel,
  publisherChannel,
  idempotencyService,
  io = null,
  maxRetries = 3,
  logger,
}) {
  return createBaseConsumer({
    queue: QUEUES.NOTIFICATIONS,
    consumerName: "notification",
    consumerChannel,
    publisherChannel,
    idempotencyService,
    maxRetries,
    logger,
    async processEvent(event) {
      const { customerId, sellerId, orderId, orderNumber } = event.payload || {};
      const recipients = [customerId, sellerId].filter(Boolean).map(String);

      if (io && recipients.length > 0) {
        for (const recipientId of recipients) {
          io.to(`user:${recipientId}`).emit("notification:order", {
            eventId: event.eventId,
            eventType: event.eventType,
            orderId: orderId || null,
            orderNumber: orderNumber || null,
            occurredAt: event.occurredAt || new Date().toISOString(),
          });
        }
      }
    },
  });
}

module.exports = { createNotificationConsumer };
