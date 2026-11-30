const jwt = require("jsonwebtoken");
const crypto = require("node:crypto");
const { config } = require("../config/env");

const TOKEN_ISSUER = "connect-api";
const TOKEN_AUDIENCE = "connect-client";

function generateAccessToken(userId) {
  return jwt.sign(
    { sub: userId, type: "access" },
    config.jwtAccessSecret,
    {
      algorithm: "HS256",
      expiresIn: config.accessTokenExpiresIn,
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
    }
  );
}

function generateRefreshToken(userId, sessionId) {
  const token = jwt.sign(
    { sub: userId, type: "refresh", sid: sessionId },
    config.jwtRefreshSecret,
    {
      algorithm: "HS256",
      expiresIn: config.refreshTokenExpiresIn,
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
      jwtid: crypto.randomUUID(),
    }
  );
  return { token, jti: jwt.decode(token).jti };
}

function generateTokenPair(userId, sessionId = crypto.randomUUID()) {
  const refresh = generateRefreshToken(userId, sessionId);
  return {
    accessToken: generateAccessToken(userId),
    refreshToken: refresh.token,
    refreshTokenId: refresh.jti,
    sessionId,
  };
}

module.exports = {
  TOKEN_ISSUER,
  TOKEN_AUDIENCE,
  generateAccessToken,
  generateRefreshToken,
  generateTokenPair,
};
