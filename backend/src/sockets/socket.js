const { Server } = require("socket.io");
const { getAllowedOrigins } = require("../config/cors");
const { authenticateSocket } = require("./socketAuth");
const { registerConversationHandlers } = require("./handlers/conversation.handler");
const { registerMessageHandlers } = require("./handlers/message.handler");
const { registerPresenceHandlers } = require("./handlers/presence.handler");
const { registerTypingHandlers } = require("./handlers/typing.handler");

function createSocketServer(httpServer, services) {
  const io = new Server(httpServer, {
    cors: { origin: [...getAllowedOrigins()], credentials: true },
  });
  if (services?.messages?.setSocketServer) {
    services.messages.setSocketServer(io);
  }
  const userSockets = new Map();
  io.use(authenticateSocket);
  io.on("connection", (socket) => {
    registerPresenceHandlers(socket, userSockets, services.users);
    registerConversationHandlers(socket, services.conversations);
    registerMessageHandlers(socket, io, services);
    registerTypingHandlers(socket, io, services.conversations);
  });
  return io;
}

module.exports = { createSocketServer };
