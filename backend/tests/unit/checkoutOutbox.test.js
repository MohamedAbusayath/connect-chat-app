const test = require("node:test");
const assert = require("node:assert/strict");
const { config } = require("../../src/config/env");
const { OutboxEvent } = require("../../src/models/OutboxEvent");
const { createOrderService } = require("../../src/modules/orders/order.service");

function makeDeps({ outboxCreateImpl, chatSpy } = {}) {
  const origCreate = OutboxEvent.create;
  if (outboxCreateImpl) {
    OutboxEvent.create = outboxCreateImpl;
  }

  const orderService = createOrderService({
    mongoEnabled: true,
    storeService: { _getMemoryShopById: () => ({ _id: "S1", ownerId: "SELLER-1" }) },
    inventoryService: {
      async reserveStock() {},
      async deductReservedStock() {},
      async releaseReservedStock() {},
      async restockReturnedOrderItems() {},
    },
    cartService: {
      async getCart() {
        return {
          shopId: "S1",
          items: [{ productId: "P1", productName: "Item", sku: "SKU1", quantity: 1, unitPrice: 100, lineTotal: 100 }],
          subtotal: 100,
          hasUnavailableItems: false,
        };
      },
      async clearCart() {},
    },
    addressService: {
      async getAddressForCustomer() {
        return { fullName: "A", phone: "999", addressLine1: "Street", city: "City", postalCode: "12345" };
      },
    },
    conversationService: {
      async createOrFindDirect() {
        return { id: "CONV-1" };
      },
    },
    messageService: {
      async createOrderEventMessage(args) {
        if (chatSpy) chatSpy(args);
      },
    },
  });

  // Stub Shop.findById and createOrderInternal for isolated unit testing
  const models = require("../../src/models");
  const origShopFindById = models.Shop.findById;
  models.Shop.findById = () => ({ lean: async () => ({ _id: "S1", ownerId: "SELLER-1" }) });

  return {
    orderService,
    restore() {
      OutboxEvent.create = origCreate;
      models.Shop.findById = origShopFindById;
    },
  };
}

test("checkoutOrder records order.placed outbox event when RabbitMQ is enabled and skips direct chat emit", async () => {
  const origEnabled = config.rabbitmqEnabled;
  config.rabbitmqEnabled = true;
  const recorded = [];
  let chatCalled = 0;

  const { orderService, restore } = makeDeps({
    outboxCreateImpl: async (docs) => {
      recorded.push(docs[0]);
      return docs;
    },
    chatSpy: () => {
      chatCalled += 1;
    },
  });

  orderService.createOrderInternal = async () => ({
    id: "ORD-1",
    orderNumber: "ORD-001",
    shopId: "S1",
    customerId: "C1",
  });

  try {
    const order = await orderService.checkoutOrder("C1", {
      shopId: "S1",
      addressId: "ADDR-1",
      paymentMethod: "cod",
      idempotencyKey: "idem-1",
    });
    assert.equal(order.id, "ORD-1");
    assert.equal(recorded.length, 1);
    assert.equal(recorded[0].eventId, "order:ORD-1:order.placed");
    assert.equal(recorded[0].eventType, "order.placed");
    assert.equal(chatCalled, 0);
  } finally {
    config.rabbitmqEnabled = origEnabled;
    restore();
  }
});

test("checkoutOrder ignores duplicate outbox E11000 on idempotent retry but propagates other outbox errors", async () => {
  const origEnabled = config.rabbitmqEnabled;
  config.rabbitmqEnabled = true;

  const { orderService, restore } = makeDeps({
    outboxCreateImpl: async () => {
      const err = new Error("E11000 duplicate key");
      err.code = 11000;
      throw err;
    },
  });
  orderService.createOrderInternal = async () => ({
    id: "ORD-1",
    orderNumber: "ORD-001",
    shopId: "S1",
    customerId: "C1",
  });

  try {
    const order = await orderService.checkoutOrder("C1", {
      shopId: "S1",
      addressId: "ADDR-1",
      paymentMethod: "cod",
      idempotencyKey: "idem-1",
    });
    assert.equal(order.id, "ORD-1");

    OutboxEvent.create = async () => {
      throw new Error("MongoDB write timeout");
    };
    await assert.rejects(
      () =>
        orderService.checkoutOrder("C1", {
          shopId: "S1",
          addressId: "ADDR-1",
          paymentMethod: "cod",
          idempotencyKey: "idem-1",
        }),
      { message: "MongoDB write timeout" }
    );
  } finally {
    config.rabbitmqEnabled = origEnabled;
    restore();
  }
});
