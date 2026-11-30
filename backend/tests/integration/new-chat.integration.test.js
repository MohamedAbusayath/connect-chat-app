const test = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const net = require("node:net");
const bcrypt = require("bcrypt");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const { io } = require("socket.io-client");

const backendRoot = require("node:path").resolve(__dirname, "../..");
const testMongoUri = process.env.MONGODB_TEST_URI;
const accessSecret = "integration-access-secret-0123456789";
const refreshSecret = "integration-refresh-secret-9876543210";

function isolatedMongoUri(baseUri) {
  const uri = new URL(baseUri);
  uri.pathname = `/connect_test_${process.pid}_${Date.now()}`;
  return uri.toString();
}

async function unusedPort() {
  const listener = net.createServer();
  await new Promise((resolve) => listener.listen(0, "127.0.0.1", resolve));
  const { port } = listener.address();
  await new Promise((resolve) => listener.close(resolve));
  return port;
}

function startServer(port, mongoUri) {
  const child = spawn(process.execPath, ["src/server.js"], {
    cwd: backendRoot,
    env: {
      ...process.env,
      NODE_ENV: "test",
      PORT: String(port),
      MONGODB_URI: mongoUri,
      JWT_ACCESS_SECRET: accessSecret,
      JWT_REFRESH_SECRET: refreshSecret,
      CORS_ORIGIN: "http://localhost:5173",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  child.stdout.on("data", (chunk) => { output += chunk.toString(); });
  child.stderr.on("data", (chunk) => { output += chunk.toString(); });
  return { child, getOutput: () => output };
}

async function stopServer(child) {
  if (child.exitCode !== null) return;
  await new Promise((resolve) => {
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
    }, 5000);
    child.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
    child.kill("SIGTERM");
  });
}

async function waitForServer(port, child, getOutput) {
  const url = `http://127.0.0.1:${port}/health`;
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Test server exited: ${getOutput()}`);
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Test server did not start: ${getOutput()}`);
}

async function api(port, path, { method = "GET", token, cookie, body } = {}) {
  const headers = { Origin: "http://localhost:5173" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (cookie) headers.Cookie = cookie;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(`http://127.0.0.1:${port}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json();
  return { response, data, setCookie: response.headers.get("set-cookie") };
}

async function socketConnect(url, token) {
  const socket = io(url, { auth: { token }, reconnection: false, timeout: 5000 });
  await new Promise((resolve, reject) => {
    socket.once("connect", resolve);
    socket.once("connect_error", reject);
  });
  return socket;
}

function emitAck(socket, event, payload) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${event} acknowledgement timed out`)), 5000);
    socket.emit(event, payload, (response) => {
      clearTimeout(timer);
      resolve(response);
    });
  });
}

function nextMessage(socket) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off("message:new", handler);
      reject(new Error("Timed out waiting for message:new"));
    }, 5000);
    const handler = (message) => {
      clearTimeout(timer);
      socket.off("message:new", handler);
      resolve(message);
    };
    socket.on("message:new", handler);
  });
}

function cookieValue(setCookie) {
  return setCookie?.split(";")[0];
}

test("registered users can start, reuse, and exchange a persistent direct chat", {
  skip: !testMongoUri && "Set MONGODB_TEST_URI to run isolated MongoDB integration coverage",
  timeout: 60000,
}, async () => {
  const mongoUri = isolatedMongoUri(testMongoUri);
  const port = await unusedPort();
  let server = startServer(port, mongoUri);
  let abuSocket;
  let mohamedSocket;
  let dbForCleanup;

  try {
    await waitForServer(port, server.child, server.getOutput);
    const health = await api(port, "/health");
    assert.equal(health.data.data.database, "mongodb");
    assert.equal(health.data.data.mongo, "ok");

    const abuRegistration = await api(port, "/api/auth/register", {
      method: "POST",
      body: { name: "Abu", email: "abu@example.test", password: "Abu-test-pass-2026" },
    });
    const mohamedRegistration = await api(port, "/api/auth/register", {
      method: "POST",
      body: { name: "Mohamed", email: "mohamed@example.test", password: "Mohamed-test-pass-2026" },
    });
    assert.equal(abuRegistration.response.status, 201);
    assert.equal(mohamedRegistration.response.status, 201);
    assert.equal(abuRegistration.data.data.refreshToken, undefined);
    assert.equal(abuRegistration.data.data.user.passwordHash, undefined);
    assert.match(abuRegistration.setCookie, /HttpOnly/i);
    assert.match(abuRegistration.setCookie, /SameSite=Strict/i);

    const abuId = abuRegistration.data.data.userId;
    const mohamedId = mohamedRegistration.data.data.userId;
    const abuToken = abuRegistration.data.data.accessToken;
    const mohamedToken = mohamedRegistration.data.data.accessToken;

    const authenticatedMe = await api(port, "/api/auth/me", { token: abuToken });
    assert.equal(authenticatedMe.data.data.passwordHash, undefined);
    assert.equal((await api(port, "/api/auth/me", { token: "invalid-token" })).response.status, 401);
    const expiredToken = jwt.sign(
      { sub: abuId, type: "access" },
      accessSecret,
      { algorithm: "HS256", expiresIn: "-1s", issuer: "connect-api", audience: "connect-client" }
    );
    assert.equal((await api(port, "/api/auth/me", { token: expiredToken })).response.status, 401);

    const badPassword = await api(port, "/api/auth/login", {
      method: "POST",
      body: { email: "abu@example.test", password: "wrong-password" },
    });
    const missingUser = await api(port, "/api/auth/login", {
      method: "POST",
      body: { email: "missing@example.test", password: "wrong-password" },
    });
    assert.equal(badPassword.response.status, 401);
    assert.equal(missingUser.response.status, 401);
    assert.equal(badPassword.data.message, missingUser.data.message);
    assert.equal((await api(port, "/api/auth/login", {
      method: "POST", body: { email: "not-an-email", password: "test-password" },
    })).response.status, 400);
    assert.equal((await api(port, "/api/auth/login", { method: "POST", body: {} })).response.status, 400);
    const expiredRefreshToken = jwt.sign(
      { sub: abuId, type: "refresh", sid: "expired-session" },
      refreshSecret,
      { algorithm: "HS256", expiresIn: "-1s", issuer: "connect-api", audience: "connect-client", jwtid: "expired-token" }
    );
    assert.equal((await api(port, "/api/auth/refresh", {
      method: "POST", cookie: `refreshToken=${expiredRefreshToken}`,
    })).response.status, 401);

    const duplicateAttempts = await Promise.all([
      api(port, "/api/auth/register", { method: "POST", body: { name: "Nadia", email: "nadia@example.test", password: "Nadia-test-pass-2026" } }),
      api(port, "/api/auth/register", { method: "POST", body: { name: "Nadia", email: "NADIA@example.test", password: "Nadia-test-pass-2026" } }),
    ]);
    assert.deepEqual(duplicateAttempts.map((attempt) => attempt.response.status).sort(), [201, 409]);
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 3000 });
    const storedAbu = await mongoose.connection.db.collection("users").findOne({ email: "abu@example.test" });
    assert.notEqual(storedAbu.passwordHash, "Abu-test-pass-2026");
    assert.equal(await bcrypt.compare("Abu-test-pass-2026", storedAbu.passwordHash), true);
    await mongoose.disconnect();

    const originalCookie = cookieValue(abuRegistration.setCookie);
    const firstRefresh = await api(port, "/api/auth/refresh", { method: "POST", cookie: originalCookie });
    assert.equal(firstRefresh.response.status, 200);
    const rotatedCookie = cookieValue(firstRefresh.setCookie);
    const nextRefresh = await api(port, "/api/auth/refresh", { method: "POST", cookie: rotatedCookie });
    assert.equal(nextRefresh.response.status, 200);
    const staleRefresh = await api(port, "/api/auth/refresh", { method: "POST", cookie: originalCookie });
    assert.equal(staleRefresh.response.status, 401);
    assert.equal((await api(port, "/api/auth/refresh", {
      method: "POST", cookie: cookieValue(nextRefresh.setCookie),
    })).response.status, 401);

    const logoutOne = await api(port, "/api/auth/login", {
      method: "POST", body: { email: "abu@example.test", password: "Abu-test-pass-2026" },
    });
    const independentSession = await api(port, "/api/auth/login", {
      method: "POST", body: { email: "abu@example.test", password: "Abu-test-pass-2026" },
    });
    await api(port, "/api/auth/logout", { method: "POST", cookie: cookieValue(logoutOne.setCookie) });
    assert.equal((await api(port, "/api/auth/refresh", {
      method: "POST", cookie: cookieValue(logoutOne.setCookie),
    })).response.status, 401);
    const independentRefresh = await api(port, "/api/auth/refresh", {
      method: "POST", cookie: cookieValue(independentSession.setCookie),
    });
    assert.equal(independentRefresh.response.status, 200);
    await api(port, "/api/auth/logout-all", { method: "POST", token: independentSession.data.data.accessToken });
    assert.equal((await api(port, "/api/auth/refresh", {
      method: "POST", cookie: cookieValue(independentRefresh.setCookie),
    })).response.status, 401);

    const concurrentLogin = await api(port, "/api/auth/login", {
      method: "POST", body: { email: "abu@example.test", password: "Abu-test-pass-2026" },
    });
    const concurrentCookie = cookieValue(concurrentLogin.setCookie);
    const concurrentRefreshes = await Promise.all([
      api(port, "/api/auth/refresh", { method: "POST", cookie: concurrentCookie }),
      api(port, "/api/auth/refresh", { method: "POST", cookie: concurrentCookie }),
    ]);
    assert.deepEqual(concurrentRefreshes.map((item) => item.response.status).sort(), [200, 401]);
    const winningRotation = concurrentRefreshes.find((item) => item.response.status === 200);
    assert.equal((await api(port, "/api/auth/refresh", {
      method: "POST", cookie: cookieValue(winningRotation.setCookie),
    })).response.status, 401);

    const search = await api(port, "/api/users/search?q=Mohamed", { token: abuToken });
    assert.equal(search.response.status, 200);
    assert.deepEqual(search.data.data.map((user) => user.name), ["Mohamed"]);
    assert.equal(search.data.data.some((user) => user.id === abuId), false);
    const emailSearch = await api(port, "/api/users/search?q=mohamed%40", { token: abuToken });
    assert.deepEqual(emailSearch.data.data.map((user) => user.email), ["mohamed@example.test"]);
    const selfSearch = await api(port, "/api/users/search?q=abu", { token: abuToken });
    assert.deepEqual(selfSearch.data.data, []);

    const [first, repeated] = await Promise.all([
      api(port, "/api/conversations", {
        method: "POST", token: abuToken, body: { type: "direct", userId: mohamedId },
      }),
      api(port, "/api/conversations", {
        method: "POST", token: abuToken, body: { type: "direct", userId: mohamedId },
      }),
    ]);
    assert.equal(first.response.status, 201);
    assert.equal(String(first.data.data._id), String(repeated.data.data._id));
    const conversationId = String(first.data.data._id);
    const thirdRegistration = await api(port, "/api/auth/register", {
      method: "POST",
      body: { name: "Nadine", email: "nadine@example.test", password: "Nadine-test-pass-2026" },
    });
    const privateConversation = await api(port, "/api/conversations", {
      method: "POST",
      token: mohamedToken,
      body: { type: "direct", userId: thirdRegistration.data.data.userId },
    });
    const unauthorizedHistory = await api(port, `/api/conversations/${privateConversation.data.data._id}/messages`, {
      token: abuToken,
    });
    assert.equal(unauthorizedHistory.response.status, 403);

    const abuList = await api(port, "/api/conversations", { token: abuToken });
    const mohamedList = await api(port, "/api/conversations", { token: mohamedToken });
    assert.equal(abuList.data.data.filter((conversation) => String(conversation._id) === conversationId).length, 1);
    assert.equal(mohamedList.data.data.some((conversation) => String(conversation._id) === conversationId), true);

    const unauthorized = await api(port, `/api/conversations/${conversationId}/messages`, {
      token: "invalid-token",
    });
    assert.equal(unauthorized.response.status, 401);

    const abuInitial = await api(port, `/api/conversations/${conversationId}/messages`, { token: abuToken });
    assert.deepEqual(abuInitial.data.data, []);

    const duplicatePosts = await Promise.all([
      api(port, `/api/conversations/${conversationId}/messages`, {
        method: "POST", token: abuToken, body: { content: "Hello Mohamed", clientMessageId: "abu-message-1" },
      }),
      api(port, `/api/conversations/${conversationId}/messages`, {
        method: "POST", token: abuToken, body: { content: "Hello Mohamed", clientMessageId: "abu-message-1" },
      }),
    ]);
    assert.ok(duplicatePosts.every((message) => [200, 201].includes(message.response.status)));
    const firstMessage = duplicatePosts[0];
    const duplicateMessage = duplicatePosts[1];
    assert.equal(String(firstMessage.data.data.id), String(duplicateMessage.data.data.id));

    const abuLogin = await api(port, "/api/auth/login", {
      method: "POST",
      body: { email: "abu@example.test", password: "Abu-test-pass-2026" },
    });
    const mohamedLogin = await api(port, "/api/auth/login", {
      method: "POST",
      body: { email: "mohamed@example.test", password: "Mohamed-test-pass-2026" },
    });
    abuSocket = await socketConnect(`http://127.0.0.1:${port}`, abuLogin.data.data.accessToken);
    mohamedSocket = await socketConnect(`http://127.0.0.1:${port}`, mohamedLogin.data.data.accessToken);
    await assert.rejects(socketConnect(`http://127.0.0.1:${port}`, "invalid-socket-token"));
    assert.equal((await emitAck(abuSocket, "conversation:join", conversationId)).status, "success");
    assert.equal((await emitAck(mohamedSocket, "conversation:join", conversationId)).status, "success");
    const unauthorizedSocket = await emitAck(abuSocket, "conversation:join", String(privateConversation.data.data._id));
    assert.equal(unauthorizedSocket.status, "error");
    const unauthorizedSend = await emitAck(abuSocket, "message:send", {
      conversationId: String(privateConversation.data.data._id),
      message: "Must not be delivered",
    });
    assert.equal(unauthorizedSend.status, "error");

    const realtimeAtMohamed = nextMessage(mohamedSocket);
    const sent = await emitAck(abuSocket, "message:send", {
      conversationId, message: "Realtime hello", clientMessageId: "abu-socket-1",
    });
    assert.equal(sent.status, "success");
    assert.equal((await realtimeAtMohamed).message, "Realtime hello");
    const idempotentSocketRetry = await emitAck(abuSocket, "message:send", {
      conversationId, message: "Realtime hello", clientMessageId: "abu-socket-1",
    });
    assert.equal(idempotentSocketRetry.status, "success");
    assert.equal(idempotentSocketRetry.data.id, sent.data.id);

    mohamedSocket.disconnect();
    for (const [index, message] of ["Offline gap one", "Offline gap two"].entries()) {
      const offlineMessage = await emitAck(abuSocket, "message:send", {
        conversationId,
        message,
        clientMessageId: `abu-offline-${index}`,
      });
      assert.equal(offlineMessage.status, "success");
    }
    mohamedSocket = await socketConnect(`http://127.0.0.1:${port}`, mohamedLogin.data.data.accessToken);
    assert.equal((await emitAck(mohamedSocket, "conversation:join", conversationId)).status, "success");
    const missedAtMohamed = await api(port, `/api/conversations/${conversationId}/messages?after=${firstMessage.data.data.id}`, {
      token: mohamedToken,
    });
    assert.deepEqual(missedAtMohamed.data.data.map((message) => message.message), [
      "Realtime hello", "Offline gap one", "Offline gap two",
    ]);

    const realtimeAtAbu = nextMessage(abuSocket);
    const reply = await emitAck(mohamedSocket, "message:send", {
      conversationId, message: "Hello Abu", clientMessageId: "mohamed-socket-1",
    });
    assert.equal(reply.status, "success");
    assert.equal((await realtimeAtAbu).message, "Hello Abu");

    const ordered = await api(port, `/api/conversations/${conversationId}/messages?limit=10`, { token: abuToken });
    assert.deepEqual(ordered.data.data.map((message) => message.message), [
      "Hello Mohamed", "Realtime hello", "Offline gap one", "Offline gap two", "Hello Abu",
    ]);
    assert.equal(ordered.data.data[0].id, firstMessage.data.data.id);
    const recovered = await api(port, `/api/conversations/${conversationId}/messages?after=${firstMessage.data.data.id}`, { token: abuToken });
    assert.deepEqual(recovered.data.data.map((message) => message.message), [
      "Realtime hello", "Offline gap one", "Offline gap two", "Hello Abu",
    ]);
    assert.equal((await api(port, "/api/users/search?q=Mohamed", { token: abuToken })).data.data.some((user) => user.name === "Mohamed"), true);
    assert.equal((await api(port, `/api/conversations/${conversationId}/messages`, {
      token: mohamedToken,
    })).response.status, 200);

    abuSocket.disconnect();
    mohamedSocket.disconnect();
    abuSocket = null;
    mohamedSocket = null;
    await stopServer(server.child);

    server = startServer(port, mongoUri);
    await waitForServer(port, server.child, server.getOutput);
    const loginAfterRestart = await api(port, "/api/auth/login", {
      method: "POST",
      body: { email: "abu@example.test", password: "Abu-test-pass-2026" },
    });
    assert.equal(loginAfterRestart.response.status, 200);
    const afterRestartList = await api(port, "/api/conversations", { token: loginAfterRestart.data.data.accessToken });
    assert.equal(afterRestartList.data.data.filter((conversation) => String(conversation._id) === conversationId).length, 1);
    const afterRestartMessages = await api(port, `/api/conversations/${conversationId}/messages`, {
      token: loginAfterRestart.data.data.accessToken,
    });
    assert.deepEqual(afterRestartMessages.data.data.map((message) => message.message), [
      "Hello Mohamed", "Realtime hello", "Offline gap one", "Offline gap two", "Hello Abu",
    ]);
    assert.equal(afterRestartMessages.data.data[0].senderId, abuId);
    assert.equal(afterRestartMessages.data.data[4].senderId, mohamedId);
  } finally {
    abuSocket?.disconnect();
    mohamedSocket?.disconnect();
    await stopServer(server.child);
    try {
      await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 3000 });
      dbForCleanup = mongoose.connection.db;
      await dbForCleanup.dropDatabase();
      await mongoose.disconnect();
    } catch {
      await mongoose.disconnect().catch(() => {});
    }
  }
});
