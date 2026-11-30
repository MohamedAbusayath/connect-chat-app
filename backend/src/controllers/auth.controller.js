const ApiResponse = require("../utils/ApiResponse");
const { config } = require("../config/env");

function setRefreshCookie(res, token) {
  res.cookie("refreshToken", token, {
    httpOnly: true,
    secure: config.nodeEnv === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function clearRefreshCookie(res) {
  res.clearCookie("refreshToken", { path: "/" });
}

function createAuthController(authService) {
  return {
    async login(req, res) {
      const result = await authService.login(req.validated.body, req);
      setRefreshCookie(res, result.refreshToken);
      return ApiResponse.success(res, {
        user: result.user,
        userId: result.userId,
        accessToken: result.accessToken,
      });
    },

    async register(req, res) {
      const result = await authService.register(req.validated.body, req);
      setRefreshCookie(res, result.refreshToken);
      return ApiResponse.success(res, {
        user: result.user,
        userId: result.userId,
        accessToken: result.accessToken,
      }, 201);
    },

    async me(req, res) {
      return ApiResponse.success(res, await authService.getCurrentUser(req.user.sub));
    },

    async refresh(req, res) {
      const result = await authService.refresh(req.cookies?.refreshToken);
      setRefreshCookie(res, result.refreshToken);
      return ApiResponse.success(res, { userId: result.userId, accessToken: result.accessToken });
    },

    async logout(req, res) {
      const result = await authService.logout(req.cookies?.refreshToken);
      clearRefreshCookie(res);
      return ApiResponse.success(res, result);
    },

    async logoutAll(req, res) {
      return ApiResponse.success(res, await authService.logoutAll(req.user.sub));
    },
  };
}

module.exports = { createAuthController };
