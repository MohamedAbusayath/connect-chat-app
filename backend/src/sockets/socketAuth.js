const { authenticateAccessToken } = require("../modules/auth/auth.service");

function authenticateSocket(socket, next) {
  try {
    socket.data.user = authenticateAccessToken(socket.handshake.auth?.token);
    next();
  } catch {
    next(new Error("Invalid or expired access token"));
  }
}

module.exports = { authenticateSocket };
