const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const amqplib = require("amqplib");
const { config } = require("../../src/config/env");
const {
  connectRabbitMQ,
  closeRabbitMQ,
  recoverConsumerChannel,
  registerConsumerRecovery,
  CONSUMER_CHANNEL_NAMES,
} = require("../../src/config/rabbitmq");

function createMockAmqpConnection() {
  const conn = new EventEmitter();
  conn.channels = [];
  conn.closed = false;

  conn.createConfirmChannel = async () => {
    const ch = new EventEmitter();
    ch.isConfirm = true;
    ch.close = async () => {};
    return ch;
  };

  conn.createChannel = async () => {
    const ch = new EventEmitter();
    ch.prefetchValue = null;
    ch.prefetch = async (n) => {
      ch.prefetchValue = n;
    };
    ch.close = async () => {
      ch.emit("close");
    };
    conn.channels.push(ch);
    return ch;
  };

  conn.close = async () => {
    conn.closed = true;
    conn.emit("close");
  };

  return conn;
}

test("creates 4 independent consumer channels with prefetch and recovers only closed channel", async () => {
  const origUrl = config.rabbitmqUrl;
  const origConnect = amqplib.connect;

  const mockConn = createMockAmqpConnection();
  config.rabbitmqUrl = "amqp://localhost:5672";
  amqplib.connect = async () => mockConn;

  try {
    const rmq = await connectRabbitMQ();
    assert.equal(Object.keys(rmq.consumerChannels).length, 4);
    for (const name of CONSUMER_CHANNEL_NAMES) {
      assert.equal(rmq.consumerChannels[name].prefetchValue, config.rabbitmqPrefetch);
    }

    let invoiceRestarts = 0;
    registerConsumerRecovery("invoice", async () => {
      invoiceRestarts += 1;
    });

    // Simulate closing only the invoice channel
    const oldInvoice = rmq.consumerChannels.invoice;
    oldInvoice.emit("close");

    // Concurrent recovery calls share one promise and restart only once
    await Promise.all([
      recoverConsumerChannel("invoice", { backoffMs: 5 }),
      recoverConsumerChannel("invoice", { backoffMs: 5 }),
    ]);

    assert.equal(invoiceRestarts, 1);
    assert.ok(rmq.consumerChannels.invoice);
    assert.notEqual(rmq.consumerChannels.invoice, oldInvoice);
    assert.equal(rmq.consumerChannels.invoice.prefetchValue, config.rabbitmqPrefetch);

    // Failed restart cleans up channel and retries until success
    let attempts = 0;
    registerConsumerRecovery("notification", async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("Consumer start failed");
    });
    rmq.consumerChannels.notification.emit("close");
    await recoverConsumerChannel("notification", { backoffMs: 5, maxRecoveryAttempts: 2 });
    assert.equal(attempts, 2);
    assert.ok(rmq.consumerChannels.notification);

    // Shutdown while recovery is waiting for backoff aborts cleanly without starting consumer
    let postShutdownRestarts = 0;
    registerConsumerRecovery("chat-event", async () => {
      postShutdownRestarts += 1;
    });
    rmq.consumerChannels["chat-event"].emit("close");
    const pendingRecovery = recoverConsumerChannel("chat-event", { backoffMs: 50 });
    await closeRabbitMQ();
    const res = await pendingRecovery;
    assert.equal(res, null);
    assert.equal(postShutdownRestarts, 0);

    // Shutdown prevents new recovery attempts
    const afterShutdown = await recoverConsumerChannel("invoice", { backoffMs: 5 });
    assert.equal(afterShutdown, null);

    // Prefetch failure closes the created channel and leaves consumerChannels clean
    let closedOnPrefetchFail = false;
    const failConn = createMockAmqpConnection();
    failConn.createChannel = async () => {
      const ch = new EventEmitter();
      ch.prefetch = async () => {
        throw new Error("Prefetch failed");
      };
      ch.close = async () => {
        closedOnPrefetchFail = true;
      };
      return ch;
    };
    amqplib.connect = async () => failConn;
    await assert.rejects(() => connectRabbitMQ(), { message: "Prefetch failed" });
    assert.equal(closedOnPrefetchFail, true);
  } finally {
    config.rabbitmqUrl = origUrl;
    amqplib.connect = origConnect;
  }
});
