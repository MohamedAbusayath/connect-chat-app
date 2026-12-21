const EXCHANGE_NAME = "connect.events";
const DLX_EXCHANGE_NAME = "connect.dlx";
const RETRY_EXCHANGE_NAME = "connect.notifications.retry";

const RETRY_QUEUES = {
  FIVE_SECONDS: "connect.notifications.retry.5s",
  THIRTY_SECONDS: "connect.notifications.retry.30s",
  TWO_MINUTES: "connect.notifications.retry.2m",
};

const QUEUES = {
  NOTIFICATIONS: "connect.notifications",
  CHAT_EVENTS: "connect.chat.events",
  INVOICES: "connect.invoices",
  PAYMENTS_RECONCILE: "connect.payments.reconcile",
  DEAD_LETTER: "connect.dlq",
};

const RETRY_DELAYS = [
  { suffix: "retry.5s", ttlMs: 5000 },
  { suffix: "retry.30s", ttlMs: 30000 },
  { suffix: "retry.2m", ttlMs: 120000 },
];

const CONSUMER_RETRY_TARGETS = [
  { queue: QUEUES.NOTIFICATIONS, prefix: "retry", legacyPrefix: true },
  { queue: QUEUES.CHAT_EVENTS, prefix: `${QUEUES.CHAT_EVENTS}.retry` },
  { queue: QUEUES.INVOICES, prefix: `${QUEUES.INVOICES}.retry` },
  { queue: QUEUES.PAYMENTS_RECONCILE, prefix: `${QUEUES.PAYMENTS_RECONCILE}.retry` },
];

async function setupRabbitMQTopology(channel) {
  if (!channel) {
    throw new Error("RabbitMQ channel is required");
  }

  await channel.assertExchange(EXCHANGE_NAME, "topic", { durable: true });
  await channel.assertExchange(DLX_EXCHANGE_NAME, "topic", { durable: true });
  await channel.assertExchange(RETRY_EXCHANGE_NAME, "direct", { durable: true });

  // Primary consumer queues
  await channel.assertQueue(QUEUES.NOTIFICATIONS, { durable: true });
  await channel.bindQueue(QUEUES.NOTIFICATIONS, EXCHANGE_NAME, "order.*");
  await channel.bindQueue(QUEUES.NOTIFICATIONS, EXCHANGE_NAME, "payment.*");

  await channel.assertQueue(QUEUES.CHAT_EVENTS, { durable: true });
  for (const key of ["order.placed", "order.shipped", "order.delivered", "order.cancelled", "payment.succeeded"]) {
    await channel.bindQueue(QUEUES.CHAT_EVENTS, EXCHANGE_NAME, key);
  }

  await channel.assertQueue(QUEUES.INVOICES, { durable: true });
  for (const key of ["order.confirmed", "order.delivered"]) {
    await channel.bindQueue(QUEUES.INVOICES, EXCHANGE_NAME, key);
  }

  await channel.assertQueue(QUEUES.PAYMENTS_RECONCILE, { durable: true });
  await channel.bindQueue(QUEUES.PAYMENTS_RECONCILE, EXCHANGE_NAME, "payment.reconcile");

  // Dead-letter queue
  await channel.assertQueue(QUEUES.DEAD_LETTER, { durable: true });
  await channel.bindQueue(QUEUES.DEAD_LETTER, DLX_EXCHANGE_NAME, "#");

  // Retry queues: TTL expires back to default exchange -> original consumer queue directly
  const configuredRetryQueues = {};
  for (const { queue, legacyPrefix } of CONSUMER_RETRY_TARGETS) {
    configuredRetryQueues[queue] = [];
    for (const { suffix, ttlMs } of RETRY_DELAYS) {
      const retryQueueName = legacyPrefix
        ? `connect.notifications.${suffix}`
        : `${queue}.${suffix}`;
      const routingKey = legacyPrefix ? suffix : `${queue}.${suffix}`;

      await channel.assertQueue(retryQueueName, {
        durable: true,
        arguments: {
          "x-message-ttl": ttlMs,
          "x-dead-letter-exchange": "",
          "x-dead-letter-routing-key": queue,
        },
      });
      await channel.bindQueue(retryQueueName, RETRY_EXCHANGE_NAME, routingKey);
      configuredRetryQueues[queue].push(retryQueueName);
    }
  }

  console.log("RabbitMQ topology configured successfully");

  return {
    exchanges: {
      events: EXCHANGE_NAME,
      deadLetter: DLX_EXCHANGE_NAME,
      retry: RETRY_EXCHANGE_NAME,
    },
    queues: QUEUES,
    retryQueues: configuredRetryQueues,
  };
}

module.exports = {
  setupRabbitMQTopology,
  EXCHANGE_NAME,
  DLX_EXCHANGE_NAME,
  RETRY_EXCHANGE_NAME,
  RETRY_QUEUES,
  QUEUES,
};
