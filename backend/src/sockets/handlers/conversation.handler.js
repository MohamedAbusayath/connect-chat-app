const { socketEvents, conversationRoom } = require("../socketEvents");

function registerConversationHandlers(socket, conversationService) {
  const userId = socket.data.user.sub;

  socket.on(socketEvents.conversationJoin, async (conversationId, ack) => {
    if (!await conversationService.canAccess(userId, conversationId)) {
      return ack?.({
        status: "error",
        error: { code: "FORBIDDEN", message: "Not allowed to join this conversation" },
      });
    }
    await socket.join(conversationRoom(conversationId));
    ack?.({ status: "success", data: { roomName: conversationRoom(conversationId) }, error: null });
  });

  socket.on(socketEvents.conversationLeave, async (conversationId, ack) => {
    await socket.leave(conversationRoom(conversationId));
    ack?.({ status: "success", data: { roomName: conversationRoom(conversationId) }, error: null });
  });
}

module.exports = { registerConversationHandlers };
