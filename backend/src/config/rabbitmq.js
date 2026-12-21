const amqplib = require("amqplib");
const { config } = require("./env");

let connection = null;
let publisherChannel = null;
let consumerChannel = null;
let connectingPromise = null;

function resetState() {
  connection = null;
  publisherChannel = null;
  consumerChannel = null;
}

async function safeClose(target) {
  if (!target) return;
  try {
    await target.close();
  } catch {
    // Ignore errors when channel or connection is already closed.
  }
}

async function establishConnection() {
  if (!config.rabbitmqUrl) {
    throw new Error("RABBITMQ_URL is not configured");
  }

  let conn = null;
  let pubCh = null;
  let conCh = null;

  try {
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

    conCh = await conn.createChannel();
    conCh.on("error", (error) => {
      console.error("RabbitMQ consumer channel error:", error.message);
    });
    conCh.on("close", () => {
      if (consumerChannel === conCh) {
        consumerChannel = null;
      }
    });

    await conCh.prefetch(config.rabbitmqPrefetch);

    connection = conn;
    publisherChannel = pubCh;
    consumerChannel = conCh;

    console.log("RabbitMQ connected successfully");

    return {
      connection,
      publisherChannel,
      consumerChannel,
    };
  } catch (error) {
    await safeClose(conCh);
    await safeClose(pubCh);
    await safeClose(conn);
    resetState();
    console.error("RabbitMQ connection failed:", error.message);
    throw error;
  }
}

async function connectRabbitMQ() {
  if (connection && publisherChannel && consumerChannel) {
    return {
      connection,
      publisherChannel,
      consumerChannel,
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
  const pending = connectingPromise;
  if (pending) {
    await pending.catch(() => {});
  }

  const conCh = consumerChannel;
  const pubCh = publisherChannel;
  const conn = connection;
  resetState();

  await safeClose(conCh);
  await safeClose(pubCh);
  await safeClose(conn);

  console.log("RabbitMQ connection closed successfully");
}

module.exports = {
  connectRabbitMQ,
  closeRabbitMQ,
};
