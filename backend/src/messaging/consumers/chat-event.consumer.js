const { QUEUES } = require("../topology");
const { createBaseConsumer } = require("./consumer.base");

function createChatEventConsumer({
  consumerChannel,
  publisherChannel,
  idempotencyService,
  messageService,
  maxRetries = 3,
  logger,
}) {
  if (!messageService || typeof messageService.createOrderEventMessage !== "function") {
    throw new Error("messageService.createOrderEventMessage is required");
  }

  return createBaseConsumer({
    queue: QUEUES.CHAT_EVENTS,
    consumerName: "chat-event",
    consumerChannel,
    publisherChannel,
    idempotencyService,
    maxRetries,
    logger,
    async processEvent(event) {
      const { conversationId, senderId, order } = event.payload || {};
      if (!conversationId || !senderId || !order) {
        const err = new Error("chat-event payload requires conversationId, senderId, and order");
        err.isPermanent = true;
        throw err;
      }

      await messageService.createOrderEventMessage({
        conversationId,
        senderId,
        order,
        eventType: event.eventType,
        eventKey: `rmq:${event.eventId}`,
      });
    },
  });
}

module.exports = { createChatEventConsumer };
