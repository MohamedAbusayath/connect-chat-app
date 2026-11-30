const express = require("express");
const { createHealthController } = require("../controllers/health.controller");

function createHealthRouter(dependencies) {
  const router = express.Router();
  router.get("/", createHealthController(dependencies));
  return router;
}

module.exports = { createHealthRouter };
