const logger = require("../../utils/logger");

function registerPresenceHandlers(socket, userSockets, userService) {
  const userId = socket.data.user.sub;
  const sockets = userSockets.get(userId) || new Set();
  sockets.add(socket.id);
  userSockets.set(userId, sockets);

  socket.on("disconnect", () => {
    const activeSockets = userSockets.get(userId);
    activeSockets?.delete(socket.id);
    if (!activeSockets?.size) {
      userSockets.delete(userId);
      userService.markLastSeen(userId).catch(() => logger.error("Could not update last-seen timestamp"));
    }
  });
}

module.exports = { registerPresenceHandlers };
