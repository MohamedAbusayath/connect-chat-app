const test = require("node:test");
const assert = require("node:assert/strict");
const { createAuthController, getRefreshCookieOptions } = require("../../src/modules/auth/auth.controller");

test("refresh cookies use cross-site-safe production options", () => {
  assert.deepEqual(getRefreshCookieOptions("production"), {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    path: "/",
  });
  assert.deepEqual(getRefreshCookieOptions("development"), {
    httpOnly: true,
    secure: false,
    sameSite: "strict",
    path: "/",
  });
});

test("refresh cookie removal uses the same path and security attributes as setting it", async () => {
  const cookies = [];
  const authService = {
    login: async () => ({ refreshToken: "opaque", user: {}, userId: "user-1", accessToken: "access" }),
    logout: async () => ({ loggedOut: true }),
  };
  const controller = createAuthController(authService);
  const response = {
    cookie: (name, value, options) => cookies.push({ action: "set", name, value, options }),
    clearCookie: (name, options) => cookies.push({ action: "clear", name, options }),
    status() { return this; },
    json() { return this; },
  };

  await controller.login({ validated: { body: {} } }, response);
  await controller.logout({ cookies: { refreshToken: "opaque" } }, response);

  assert.equal(cookies[0].action, "set");
  assert.equal(cookies[1].action, "clear");
  assert.equal(cookies[0].name, cookies[1].name);
  const { maxAge, ...setOptions } = cookies[0].options;
  assert.equal(maxAge, 7 * 24 * 60 * 60 * 1000);
  assert.deepEqual(setOptions, cookies[1].options);
});
