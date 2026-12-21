const { DLX_EXCHANGE_NAME, RETRY_EXCHANGE_NAME, QUEUES } = require("./topology");

const RETRY_SUFFIXES = ["retry.5s", "retry.30s", "retry.2m"];

const CONSUMER_QUEUE_MAP = {
  notification: QUEUES.NOTIFICATIONS,
  [QUEUES.NOTIFICATIONS]: QUEUES.NOTIFICATIONS,
  "chat-event": QUEUES.CHAT_EVENTS,
  [QUEUES.CHAT_EVENTS]: QUEUES.CHAT_EVENTS,
  invoice: QUEUES.INVOICES,
  [QUEUES.INVOICES]: QUEUES.INVOICES,
  "payment-reconcile": QUEUES.PAYMENTS_RECONCILE,
  [QUEUES.PAYMENTS_RECONCILE]: QUEUES.PAYMENTS_RECONCILE,
};

function getRetryCount(message) {
  const raw = message?.properties?.headers?.["x-retry-count"];
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

function resolveRetryRoutingKey(consumerName, retryIndex) {
  const targetQueue = CONSUMER_QUEUE_MAP[consumerName];
  if (!targetQueue) {
    throw new Error(`Unsupported consumerName for retry routing: ${consumerName}`);
  }
  const suffix = RETRY_SUFFIXES[Math.min(retryIndex, RETRY_SUFFIXES.length - 1)];
  if (targetQueue === QUEUES.NOTIFICATIONS) {
    return suffix;
  }
  return `${targetQueue}.${suffix}`;
}

async function waitForDrainOrClose(channel, timeoutMs = 10000) {
  await new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error("RabbitMQ publisher backpressure drain timed out"));
    }, Math.max(1, Number(timeoutMs) || 10000));
    if (typeof timer.unref === "function") timer.unref();

    function cleanup() {
      clearTimeout(timer);
      channel.removeListener("drain", onDrain);
      channel.removeListener("close", onClose);
      channel.removeListener("error", onError);
    }
    function onDrain() {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    }
    function onClose() {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error("RabbitMQ publisher channel closed during backpressure"));
    }
    function onError(err) {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    }
    channel.once("drain", onDrain);
    channel.once("close", onClose);
    channel.once("error", onError);
  });
}

async function handleMessageFailure({
  message,
  consumerChannel,
  publisherChannel,
  error,
  consumerName,
  maxRetries = 3,
  isPermanent = false,
  drainTimeoutMs = 10000,
}) {
  if (!message) throw new Error("RabbitMQ message is required");
  if (!consumerChannel) throw new Error("Consumer channel is required");
  if (!publisherChannel) throw new Error("Publisher channel is required");
  if (!CONSUMER_QUEUE_MAP[consumerName]) {
    throw new Error(`Unsupported consumerName for retry routing: ${consumerName}`);
  }

  const existingHeaders = { ...(message.properties?.headers || {}) };
  const originalRoutingKey =
    existingHeaders["x-original-routing-key"] || message.fields?.routingKey || "unknown";
  const currentRetry = getRetryCount(message);
  const permanent = Boolean(isPermanent || error?.isPermanent || error instanceof SyntaxError);
  const sendToDlq = permanent || currentRetry >= maxRetries;

  const nextHeaders = {
    ...existingHeaders,
    "x-original-routing-key": originalRoutingKey,
    "x-consumer-name": consumerName,
    "x-retry-count": sendToDlq ? currentRetry : currentRetry + 1,
    "x-last-error": error?.message || "Unknown processing error",
  };

  if (sendToDlq) {
    nextHeaders["x-failure-reason"] = permanent ? "permanent_failure" : "max_retries_exhausted";
    nextHeaders["x-failed-at"] = new Date().toISOString();
  }

  const targetExchange = sendToDlq ? DLX_EXCHANGE_NAME : RETRY_EXCHANGE_NAME;
  const targetRoutingKey = sendToDlq
    ? originalRoutingKey
    : resolveRetryRoutingKey(consumerName, currentRetry);

  const publishOptions = {
    persistent: true,
    contentType: message.properties?.contentType || "application/json",
    messageId: message.properties?.messageId,
    correlationId: message.properties?.correlationId,
    timestamp: message.properties?.timestamp || Math.floor(Date.now() / 1000),
    headers: nextHeaders,
  };

  const canContinue = publisherChannel.publish(
    targetExchange,
    targetRoutingKey,
    message.content,
    publishOptions
  );
  if (!canContinue) {
    await waitForDrainOrClose(publisherChannel, drainTimeoutMs);
  }

  await publisherChannel.waitForConfirms();

  // ACK original message only after replacement is confirmed by broker
  consumerChannel.ack(message);

  return {
    action: sendToDlq ? "dlq" : "retry",
    exchange: targetExchange,
    routingKey: targetRoutingKey,
    retryCount: nextHeaders["x-retry-count"],
  };
}

module.exports = {
  handleMessageFailure,
  getRetryCount,
  resolveRetryRoutingKey,
  RETRY_SUFFIXES,
};
