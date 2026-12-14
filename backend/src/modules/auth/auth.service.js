const bcrypt = require("bcrypt");
const crypto = require("node:crypto");
const jwt = require("jsonwebtoken");
const models = require("../../models");
const ApiError = require("../../utils/ApiError");
const { config } = require("../../config/env");
const { TOKEN_ISSUER, TOKEN_AUDIENCE, generateTokenPair } = require("../../utils/tokens");

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function authenticateAccessToken(token) {
  const decoded = jwt.verify(token, config.jwtAccessSecret, {
    algorithms: ["HS256"],
    issuer: TOKEN_ISSUER,
    audience: TOKEN_AUDIENCE,
  });
  if (decoded.type !== "access" || !decoded.sub) throw new Error("Invalid access token");
  return decoded;
}

function createAuthService({ mongoEnabled, demoStore, userService }) {
  const dummyPasswordHash = bcrypt.hashSync(crypto.randomBytes(32).toString("hex"), 12);

  async function createSession(userId, req) {
    const pair = generateTokenPair(userId);
    const expiresAt = new Date(jwt.decode(pair.refreshToken).exp * 1000);
    if (!mongoEnabled) {
      demoStore.sessions.set(pair.sessionId, {
        userId,
        tokenHash: hashToken(pair.refreshToken),
        sessionId: pair.sessionId,
        expiresAt,
        revokedAt: null,
      });
    } else {
      await models.RefreshSession.create({
        userId,
        tokenHash: hashToken(pair.refreshToken),
        sessionId: pair.sessionId,
        deviceName: req.get("user-agent")?.slice(0, 120) || "Unknown device",
        ipAddress: req.ip,
        expiresAt,
      });
    }
    return pair;
  }

  async function login(credentials, req) {
    const loginId = credentials.email || credentials.userId;
    let user;
    if (mongoEnabled) {
      user = await models.User.findOne({ email: String(loginId).toLowerCase().trim() }).select("+passwordHash");
    } else {
      user = demoStore.findByEmail(loginId);
    }
    const passwordMatches = await bcrypt.compare(credentials.password, user?.passwordHash || dummyPasswordHash);
    if (!user || !passwordMatches) throw new ApiError(401, "Invalid email or password");
    const userId = mongoEnabled ? String(user._id) : user.id;
    return { user: userService.publicUser(user), userId, ...(await createSession(userId, req)) };
  }

  async function register(details, req) {
    let user;
    try {
      if (mongoEnabled) {
        if (await models.User.findOne({ email: details.email })) {
          throw new ApiError(409, "Email is already registered");
        }
        user = await models.User.create({
          name: details.name,
          email: details.email,
          passwordHash: await bcrypt.hash(details.password, 12),
          about: "Available",
        });
      } else {
        if (demoStore.findByEmail(details.email)) throw new ApiError(409, "Email is already registered");
        user = {
          id: crypto.randomUUID(),
          name: details.name,
          email: details.email,
          username: details.email.split("@")[0],
          passwordHash: await bcrypt.hash(details.password, 12),
          about: "Available",
          profilePicture: "",
          lastSeen: new Date(),
        };
        demoStore.users.set(details.email, user);
      }
      const userId = mongoEnabled ? String(user._id) : user.id;
      return { user: userService.publicUser(user), userId, ...(await createSession(userId, req)) };
    } catch (err) {
      if (err?.code === 11000) throw new ApiError(409, "Email is already registered");
      throw err;
    }
  }

  async function getCurrentUser(userId) {
    const user = await userService.findById(userId);
    if (!user) throw new ApiError(404, "User not found");
    return userService.publicUser(user);
  }

  async function refresh(refreshToken) {
    if (!refreshToken) throw new ApiError(401, "Refresh token required");
    let decoded;
    try {
      decoded = jwt.verify(refreshToken, config.jwtRefreshSecret, {
        algorithms: ["HS256"],
        issuer: TOKEN_ISSUER,
        audience: TOKEN_AUDIENCE,
      });
    } catch {
      throw new ApiError(401, "Invalid or expired refresh token");
    }
    if (decoded.type !== "refresh" || !decoded.sub || !decoded.sid || !decoded.jti) {
      throw new ApiError(401, "Invalid or expired refresh token");
    }
    if (!mongoEnabled) {
      const session = demoStore.sessions.get(decoded.sid);
      if (!session || session.revokedAt || session.userId !== decoded.sub || session.expiresAt <= new Date()) {
        throw new ApiError(401, "Refresh token revoked or invalid");
      }
      if (session.tokenHash !== hashToken(refreshToken)) {
        session.revokedAt = new Date();
        throw new ApiError(401, "Refresh token reuse detected");
      }
      const pair = generateTokenPair(decoded.sub, session.sessionId);
      session.tokenHash = hashToken(pair.refreshToken);
      session.expiresAt = new Date(jwt.decode(pair.refreshToken).exp * 1000);
      session.lastUsedAt = new Date();
      return { userId: decoded.sub, ...pair };
    }
    const tokenHash = hashToken(refreshToken);
    const session = await models.RefreshSession.findOne({ sessionId: decoded.sid, userId: decoded.sub });
    if (!session || session.revokedAt || session.expiresAt <= new Date()) {
      throw new ApiError(401, "Refresh token revoked or invalid");
    }
    if (session.tokenHash !== tokenHash) {
      await models.RefreshSession.updateOne(
        { sessionId: decoded.sid, userId: decoded.sub, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
      throw new ApiError(401, "Refresh token reuse detected");
    }
    const pair = generateTokenPair(decoded.sub, session.sessionId);
    const updated = await models.RefreshSession.updateOne(
      { sessionId: decoded.sid, userId: decoded.sub, tokenHash, revokedAt: null, expiresAt: { $gt: new Date() } },
      {
        $set: {
          tokenHash: hashToken(pair.refreshToken),
          expiresAt: new Date(jwt.decode(pair.refreshToken).exp * 1000),
          lastUsedAt: new Date(),
        },
      }
    );
    if (updated.modifiedCount !== 1) {
      await models.RefreshSession.updateOne(
        { sessionId: decoded.sid, userId: decoded.sub, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
      throw new ApiError(401, "Refresh token reuse detected");
    }
    return { userId: decoded.sub, ...pair };
  }

  async function logout(refreshToken) {
    if (refreshToken) {
      let decoded;
      try {
        decoded = jwt.verify(refreshToken, config.jwtRefreshSecret, {
          algorithms: ["HS256"],
          issuer: TOKEN_ISSUER,
          audience: TOKEN_AUDIENCE,
        });
      } catch {
        decoded = null;
      }
      if (decoded?.sid && decoded?.sub) {
        if (!mongoEnabled) {
          demoStore.sessions.delete(decoded.sid);
        } else {
          await models.RefreshSession.updateOne(
            { sessionId: decoded.sid, userId: decoded.sub },
            { $set: { revokedAt: new Date() } }
          );
        }
      }
    }
    return { loggedOut: true };
  }

  async function logoutAll(userId) {
    if (!mongoEnabled) {
      for (const session of demoStore.sessions.values()) {
        if (session.userId === userId) session.revokedAt = new Date();
      }
    } else {
      await models.RefreshSession.updateMany({ userId }, { revokedAt: new Date() });
    }
    return { loggedOutAll: true };
  }

  return { login, register, getCurrentUser, refresh, logout, logoutAll };
}

module.exports = { authenticateAccessToken, createAuthService };
