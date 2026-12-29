const amqplib = require("amqplib");
const { config } = require("./env");

const CONSUMER_CHANNEL_NAMES = ["notification", "chat-event", "invoice", "payment-reconcile"];

let connection = null;
let publisherChannel = null;
let consumerChannels = {};
let connectingPromise = null;
let recoveryPromises = {};
let isShuttingDown = false;
const channelRecoveryCallbacks = {};

function resetState() {
  connection = null;
  publisherChannel = null;
  consumerChannels = {};
  recoveryPromises = {};
}

function hasAllConsumerChannels() {
  return CONSUMER_CHANNEL_NAMES.every((name) => Boolean(consumerChannels[name]));
}

async function safeClose(target) {
  if (!target) return;
  try {
    await target.close();
  } catch {
    // Ignore errors when channel or connection is already closed.
  }
}

async function createSupervisedConsumerChannel(conn, name, prefetch) {
  const ch = await conn.createChannel();
  try {
    ch.on("error", (error) => {
      console.error(`RabbitMQ consumer channel (${name}) error:`, error.message);
    });
    ch.on("close", () => {
      if (consumerChannels[name] === ch) {
        delete consumerChannels[name];
        if (!isShuttingDown && connection === conn && channelRecoveryCallbacks[name]) {
          recoverConsumerChannel(name).catch((err) => {
            console.error(`RabbitMQ consumer channel (${name}) recovery failed:`, err.message);
          });
        }
      }
    });
    await ch.prefetch(prefetch);
    consumerChannels[name] = ch;
    return ch;
  } catch (error) {
    if (consumerChannels[name] === ch) {
      delete consumerChannels[name];
    }
    await safeClose(ch);
    throw error;
  }
}

async function recoverConsumerChannel(name, { backoffMs = 2000, maxRecoveryAttempts = 3 } = {}) {
  if (!CONSUMER_CHANNEL_NAMES.includes(name)) {
    throw new Error(`Unknown consumer channel: ${name}`);
  }
  if (isShuttingDown || !connection) {
    return null;
  }
  if (consumerChannels[name]) {
    return consumerChannels[name];
  }
  const targetConn = connection;
  if (!recoveryPromises[name]) {
    const currentPromise = (async () => {
      let lastError = null;
      for (let attempt = 1; attempt <= maxRecoveryAttempts; attempt += 1) {
        if (backoffMs > 0) {
          await new Promise((r) => setTimeout(r, backoffMs * attempt));
        }
        if (isShuttingDown || connection !== targetConn) return null;

        let ch = null;
        try {
          ch = await createSupervisedConsumerChannel(targetConn, name, config.rabbitmqPrefetch);
          if (isShuttingDown || connection !== targetConn) {
            if (consumerChannels[name] === ch) delete consumerChannels[name];
            await safeClose(ch);
            return null;
          }
          if (typeof channelRecoveryCallbacks[name] === "function") {
            await channelRecoveryCallbacks[name](ch);
          }
          if (isShuttingDown || connection !== targetConn) {
            if (consumerChannels[name] === ch) delete consumerChannels[name];
            await safeClose(ch);
            return null;
          }
          return ch;
        } catch (err) {
          lastError = err;
          if (consumerChannels[name] === ch) {
            delete consumerChannels[name];
          }
          await safeClose(ch);
        }
      }
      throw lastError || new Error(`Failed to recover consumer channel ${name}`);
    })().finally(() => {
      if (recoveryPromises[name] === currentPromise) {
        delete recoveryPromises[name];
      }
    });
    recoveryPromises[name] = currentPromise;
  }
  return recoveryPromises[name];
}

function registerConsumerRecovery(name, callback) {
  channelRecoveryCallbacks[name] = callback;
}

async function establishConnection() {
  if (!config.rabbitmqUrl) {
    throw new Error("RABBITMQ_URL is not configured");
  }

  let conn = null;
  let pubCh = null;

  try {
    isShuttingDown = false;
    conn = await amqplib.connect(config.rabbitmqUrl);

    conn.on("close", () => {
      console.warn("RabbitMQ connection closed");
      if (connection === conn) {
        resetState();
      }
    });

    conn.on("error", (error) => {
      console.error("RabbitMQ connection error:", error.message);
    });

    pubCh = await conn.createConfirmChannel();
    pubCh.on("error", (error) => {
      console.error("RabbitMQ publisher channel error:", error.message);
    });
    pubCh.on("close", () => {
      if (publisherChannel === pubCh) {
        publisherChannel = null;
      }
    });

    connection = conn;
    publisherChannel = pubCh;
    consumerChannels = {};

    for (const name of CONSUMER_CHANNEL_NAMES) {
      await createSupervisedConsumerChannel(conn, name, config.rabbitmqPrefetch);
    }

    console.log("RabbitMQ connected successfully");

    return {
      connection,
      publisherChannel,
      consumerChannels,
    };
  } catch (error) {
    for (const ch of Object.values(consumerChannels)) {
      await safeClose(ch);
    }
    await safeClose(pubCh);
    await safeClose(conn);
    resetState();
    console.error("RabbitMQ connection failed:", error.message);
    throw error;
  }
}

async function connectRabbitMQ() {
  if (connection && publisherChannel && hasAllConsumerChannels()) {
    return {
      connection,
      publisherChannel,
      consumerChannels,
    };
  }

  if (!connectingPromise) {
    connectingPromise = establishConnection().finally(() => {
      connectingPromise = null;
    });
  }

  return connectingPromise;
}

async function closeRabbitMQ() {
  isShuttingDown = true;
  const pending = connectingPromise;
  if (pending) {
    await pending.catch(() => {});
  }
  await Promise.allSettled(Object.values(recoveryPromises));

  const isolated = Object.values(consumerChannels);
  const pubCh = publisherChannel;
  const conn = connection;
  resetState();

  for (const ch of isolated) {
    await safeClose(ch);
  }
  await safeClose(pubCh);
  await safeClose(conn);

  console.log("RabbitMQ connection closed successfully");
}

function isRabbitMQShuttingDown() {
  return isShuttingDown;
}

module.exports = {
  connectRabbitMQ,
  closeRabbitMQ,
  recoverConsumerChannel,
  registerConsumerRecovery,
  isRabbitMQShuttingDown,
  CONSUMER_CHANNEL_NAMES,
};
