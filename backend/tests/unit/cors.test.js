const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");

const frontendOrigins = [
  "https://chat-real-app.netlify.app",
  "https://connect-chat-app-pied.vercel.app",
];
process.env.NODE_ENV = "production";
process.env.CORS_ORIGINS = frontendOrigins.join(",");

const { createCorsMiddleware, getAllowedOrigins, requireSameOrigin } = require("../../src/config/cors");

const app = express();
app.use(createCorsMiddleware());
app.post("/auth/login", requireSameOrigin, (req, res) => res.sendStatus(204));

test("production CORS allows only configured origins with credentials and preflight", async (t) => {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));

  assert.deepEqual([...getAllowedOrigins()], frontendOrigins);
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  for (const origin of frontendOrigins) {
    const preflight = await fetch(`${baseUrl}/auth/login`, {
      method: "OPTIONS",
      headers: {
        Origin: origin,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type",
      },
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get("access-control-allow-origin"), origin);
    assert.equal(preflight.headers.get("access-control-allow-credentials"), "true");
    assert.notEqual(preflight.headers.get("access-control-allow-origin"), "*");
  }

  const rejected = await fetch(`${baseUrl}/auth/login`, {
    method: "POST",
    headers: { Origin: "https://untrusted.example" },
  });
  assert.equal(rejected.status, 403);
  assert.equal(rejected.headers.get("access-control-allow-origin"), null);
});
