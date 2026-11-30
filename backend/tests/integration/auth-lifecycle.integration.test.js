const test = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const net = require("node:net");
const path = require("node:path");

const backendRoot = path.resolve(__dirname, "../..");
const accessSecret = "auth-lifecycle-access-secret-012345";
const refreshSecret = "auth-lifecycle-refresh-secret-012345";
const origin = "http://localhost:5173";

async function unusedPort() {
  const listener = net.createServer();
  await new Promise((resolve) => listener.listen(0, "127.0.0.1", resolve));
  const { port } = listener.address();
  await new Promise((resolve) => listener.close(resolve));
  return port;
}

function startServer(port) {
  const child = spawn(process.execPath, ["src/server.js"], {
    cwd: backendRoot,
    env: {
      ...process.env,
      NODE_ENV: "test",
      PORT: String(port),
      MONGODB_URI: "",
      JWT_ACCESS_SECRET: accessSecret,
      JWT_REFRESH_SECRET: refreshSecret,
      CORS_ORIGIN: origin,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  child.stdout.on("data", (chunk) => { output += chunk.toString(); });
  child.stderr.on("data", (chunk) => { output += chunk.toString(); });
  return { child, getOutput: () => output };
}

async function waitForServer(port, child, getOutput) {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Test server exited: ${getOutput()}`);
    try {
      const response = await fetch(`http://127.0.0.1:${port}/health`);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Test server did not start: ${getOutput()}`);
}

async function stopServer(child) {
  if (child.exitCode !== null) return;
  await new Promise((resolve) => {
    const timer = setTimeout(() => child.kill("SIGKILL"), 5000);
    child.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
    child.kill("SIGTERM");
  });
}

async function api(port, route, { method = "GET", cookie, body } = {}) {
  const headers = { Origin: origin };
  if (cookie) headers.Cookie = cookie;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(`http://127.0.0.1:${port}${route}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {
    response,
    data: await response.json(),
    setCookie: response.headers.get("set-cookie"),
  };
}

function cookieValue(setCookie) {
  return setCookie?.split(";")[0];
}

test("login, refresh rotation, protected access, and logout preserve the cookie session lifecycle", {
  timeout: 30000,
}, async () => {
  const port = await unusedPort();
  const server = startServer(port);

  try {
    await waitForServer(port, server.child, server.getOutput);
    const registration = await api(port, "/api/auth/register", {
      method: "POST",
      body: { name: "Auth Test", email: "auth-lifecycle@example.test", password: "Auth-test-pass-2026" },
    });
    assert.equal(registration.response.status, 201);

    const login = await api(port, "/auth/login", {
      method: "POST",
      body: { email: "auth-lifecycle@example.test", password: "Auth-test-pass-2026" },
    });
    assert.equal(login.response.status, 200);
    assert.equal(login.data.data.refreshToken, undefined);
    assert.match(login.setCookie, /HttpOnly/i);
    assert.match(login.setCookie, /SameSite=Strict/i);

    const authenticated = await fetch(`http://127.0.0.1:${port}/api/auth/me`, {
      headers: { Origin: origin, Authorization: `Bearer ${login.data.data.accessToken}` },
    });
    assert.equal(authenticated.status, 200);

    const refreshed = await api(port, "/auth/refresh", {
      method: "POST",
      cookie: cookieValue(login.setCookie),
    });
    assert.equal(refreshed.response.status, 200);
    assert.notEqual(cookieValue(refreshed.setCookie), cookieValue(login.setCookie));

    const logout = await api(port, "/auth/logout", {
      method: "POST",
      cookie: cookieValue(refreshed.setCookie),
    });
    assert.equal(logout.response.status, 200);
    assert.match(logout.setCookie, /Expires=/i);
    assert.match(logout.setCookie, /Path=\//i);

    const afterLogout = await api(port, "/auth/refresh", {
      method: "POST",
      cookie: cookieValue(refreshed.setCookie),
    });
    assert.equal(afterLogout.response.status, 401);
  } finally {
    await stopServer(server.child);
  }
});
