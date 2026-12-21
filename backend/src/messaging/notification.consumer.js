const { QUEUES } = require("./topology");

function createNotificationConsumer({ channel }) {
  if (!channel) {
    throw new Error("RabbitMQ channel is required");
  }

  async function start() {
    await channel.consume(
      QUEUES.NOTIFICATIONS,
      async (message) => {
        if (!message) {
          console.log("Consumer cancelled by RabbitMQ");
          return;
        }

        try {
          const event = JSON.parse( message.content.toString() );

          console.log("Notification event received:", {
            routingKey: message.fields.routingKey,
            eventId: event.eventId,
            eventType: event.eventType,
            payload: event.payload,
          });

          channel.ack(message);
        } catch (error) {
          console.error(
            "Notification processing failed:",
            error.message
          );
          
          channel.nack(message, false, false);
        }
      },
      { noAck: false }
    );

    console.log("Notification consumer started");
  }

  return { start };
}

module.exports = { createNotificationConsumer };