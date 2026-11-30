const test = require("node:test");
const assert = require("node:assert/strict");
const { DemoStore } = require("../../src/services/demoStore");

test("demo store creates direct conversations and deduplicates messages", async () => {
  const store = new DemoStore();
  await store.seed();
  const users = [...store.users.values()];
  const conversation = store.createDirectConversation(users[0].id, users[1].id);

  const first = store.addMessage(conversation.id, users[0].id, "Hello", "client-1");
  const duplicate = store.addMessage(conversation.id, users[0].id, "Hello", "client-1");

  assert.equal(first.id, duplicate.id);
  assert.equal(store.getMessages(conversation.id, 0, 50).length, 1);
  assert.equal(store.getConversation(conversation.id, users[2].id), null);
});
