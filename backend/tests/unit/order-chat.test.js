const test = require("node:test");
const assert = require("node:assert/strict");
const { createMessageService } = require("../../src/modules/messages/message.service");

test("createOrderEventMessage persists, deduplicates by eventKey, and broadcasts to room", async () => {
  const emitted = [];
  const mockIo = {
    to(room) {
      return {
        emit(event, payload) {
          emitted.push({ room, event, payload });
        },
      };
    },
  };

  const messagesMap = new Map();
  const mockDemoStore = {
    messages: messagesMap,
    addMessage(convId, senderId, content, clientMessageId) {
      const msg = { id: `m_${Date.now()}`, conversationId: convId, senderId, content, clientMessageId, createdAt: new Date().toISOString() };
      const arr = messagesMap.get(String(convId)) || [];
      arr.push(msg);
      messagesMap.set(String(convId), arr);
      return msg;
    },
  };

  const messageService = createMessageService({
    mongoEnabled: false,
    demoStore: mockDemoStore,
    conversationService: {},
  });
  messageService.setSocketServer(mockIo);

  const order = {
    id: "ord_99",
    orderNumber: "ORD-99",
    totalAmount: 42,
    paymentMethod: "online",
    paymentStatus: "paid",
    orderStatus: "confirmed",
    items: [{ productName: "Tea", quantity: 2 }],
  };

  const r1 = await messageService.createOrderEventMessage({
    conversationId: "conv_1",
    senderId: "cust_1",
    order,
    eventType: "payment_verified",
    eventKey: "order:ord_99:payment_verified",
  });
  assert.equal(r1.duplicate, false);
  assert.equal(r1.message.messageType, "order_event");
  assert.equal(emitted.length, 1);
  assert.equal(emitted[0].room, "conversation:conv_1");
  assert.equal(emitted[0].event, "new_message");

  // Duplicate eventKey is deduplicated and not broadcast again
  const r2 = await messageService.createOrderEventMessage({
    conversationId: "conv_1",
    senderId: "cust_1",
    order,
    eventType: "payment_verified",
    eventKey: "order:ord_99:payment_verified",
  });
  assert.equal(r2.duplicate, true);
  assert.equal(emitted.length, 1);
});
