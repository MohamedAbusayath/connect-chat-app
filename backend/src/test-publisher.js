
const { connectRabbitMQ, closeRabbitMQ } = require("./config/rabbitmq");
const { setupRabbitMQTopology } = require("./messaging/topology");
const { createEventPublisher } = require("./messaging/event.publisher");

async function main() {
  let rabbitmq;

  try {
    rabbitmq = await connectRabbitMQ();

    await setupRabbitMQTopology(rabbitmq.publisherChannel);

    const publisher = createEventPublisher({
      channel: rabbitmq.publisherChannel,
    });

    const event = {
      eventId: require("node:crypto").randomUUID(),
      eventType: "order.placed",
      occurredAt: new Date().toISOString(),
      correlationId: "rabbitmq-test-001",
      payload: {
        orderId: "ORDER-101",
        customerId: "CUSTOMER-101",
        shopId: "SHOP-101",
      },
    };

    const result = await publisher.publishEvent(event);

    console.log("Event published:", result);
  } catch (error) {
    console.error("Test failed:", error.message);
    process.exitCode = 1;
  } finally {
    if (rabbitmq) {
      await closeRabbitMQ();
    }
  }
}

main();
