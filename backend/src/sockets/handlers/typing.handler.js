const { socketEvents, conversationRoom } = require("../socketEvents");

function registerTypingHandlers(socket, io, conversationService) {
  const userId = socket.data.user.sub;

  for (const [incomingEvent, typing] of [
    [socketEvents.typingStart, true],
    [socketEvents.typingStop, false],
  ]) {
    socket.on(incomingEvent, async (conversationId) => {
      if (!await conversationService.canAccess(userId, conversationId)) return;
      socket.to(conversationRoom(conversationId)).emit(socketEvents.typingUpdate, {
        conversationId: String(conversationId),
        userId,
        typing,
      });
    });
  }
}

module.exports = { registerTypingHandlers };
