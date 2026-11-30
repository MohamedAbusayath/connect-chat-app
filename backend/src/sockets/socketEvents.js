const socketEvents = Object.freeze({
  conversationJoin: "conversation:join",
  conversationLeave: "conversation:leave",
  messageSend: "message:send",
  messageNew: "message:new",
  messageRead: "message:read",
  typingStart: "typing:start",
  typingStop: "typing:stop",
  typingUpdate: "typing:update",
});

function conversationRoom(conversationId) {
  return `conversation:${conversationId}`;
}

module.exports = { socketEvents, conversationRoom };
