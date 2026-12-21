const { QUEUES } = require("../topology");
const { createBaseConsumer } = require("./consumer.base");

const ELIGIBLE_INVOICE_STATUSES = new Set(["confirmed", "processing", "shipped", "delivered"]);

function createInvoiceConsumer({
  consumerChannel,
  publisherChannel,
  idempotencyService,
  invoiceService,
  maxRetries = 3,
  logger,
}) {
  if (!invoiceService || typeof invoiceService.generateForOrder !== "function") {
    throw new Error("invoiceService.generateForOrder is required");
  }

  return createBaseConsumer({
    queue: QUEUES.INVOICES,
    consumerName: "invoice",
    consumerChannel,
    publisherChannel,
    idempotencyService,
    maxRetries,
    logger,
    async processEvent(event) {
      const { order, shop } = event.payload || {};
      if (!order || !shop) {
        const err = new Error("invoice payload requires order and shop");
        err.isPermanent = true;
        throw err;
      }
      if (order.orderStatus && !ELIGIBLE_INVOICE_STATUSES.has(order.orderStatus)) {
        return;
      }

      await invoiceService.generateForOrder(order, shop);
    },
  });
}

module.exports = { createInvoiceConsumer };
