const { QUEUES } = require("../topology");
const { createBaseConsumer } = require("./consumer.base");

function createPaymentReconcileConsumer({
  consumerChannel,
  publisherChannel,
  idempotencyService,
  paymentService,
  maxRetries = 3,
  logger,
}) {
  if (!paymentService || typeof paymentService.verifyPayment !== "function") {
    throw new Error("paymentService.verifyPayment is required");
  }

  return createBaseConsumer({
    queue: QUEUES.PAYMENTS_RECONCILE,
    consumerName: "payment-reconcile",
    consumerChannel,
    publisherChannel,
    idempotencyService,
    maxRetries,
    logger,
    async processEvent(event) {
      const { orderId, customerId } = event.payload || {};
      if (!orderId || !customerId) {
        const err = new Error("payment-reconcile payload requires orderId and customerId");
        err.isPermanent = true;
        throw err;
      }

      // Always verify through trusted Cashfree APIs, never trust message payload alone
      await paymentService.verifyPayment(customerId, orderId);
    },
  });
}

module.exports = { createPaymentReconcileConsumer };
