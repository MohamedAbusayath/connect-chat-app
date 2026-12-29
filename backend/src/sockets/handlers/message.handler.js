const { socketMessage } = require("../../validators/schemas");
const { socketEvents, conversationRoom } = require("../socketEvents");
const logger = require("../../utils/logger");

function registerMessageHandlers(socket, io, services) {
  const userId = socket.data.user.sub;

  socket.on(socketEvents.messageSend, async (payload, ack) => {
    try {
      const parsed = socketMessage.safeParse(payload);
      if (!parsed.success) {
        return ack?.({
          status: "error",
          error: { code: "INVALID_PAYLOAD", message: parsed.error.issues[0].message },
        });
      }
      const conversationId = String(parsed.data.conversationId);
      if (!await services.conversations.canAccess(userId, conversationId)) {
        return ack?.({
          status: "error",
          error: { code: "FORBIDDEN", message: "Not allowed to send messages" },
        });
      }
      if (!socket.rooms.has(conversationRoom(conversationId))) {
        return ack?.({
          status: "error",
          error: { code: "NOT_IN_ROOM", message: "Join the conversation first" },
        });
      }
      const result = await services.messages.createFromSocket(
        userId,
        conversationId,
        parsed.data.message,
        parsed.data.clientMessageId
      );
      if (!result.duplicate) {
        io.to(conversationRoom(conversationId)).emit(socketEvents.messageNew, result.message);
      }
      ack?.({ status: "success", data: result.message, error: null });
    } catch (error) {
      console.error("Socket message send failed", error);
      ack?.({ status: "error", error: { code: "INTERNAL_ERROR", message: "Failed to send message" } });
    }
  });

  socket.on(socketEvents.messageRead, async ({ conversationId } = {}) => {
    if (await services.conversations.canAccess(userId, conversationId)) {
      io.to(conversationRoom(conversationId)).emit(socketEvents.messageRead, {
        conversationId: String(conversationId),
        userId,
      });
    }
  });
}

module.exports = { registerMessageHandlers };
