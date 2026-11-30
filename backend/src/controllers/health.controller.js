const mongoose = require("mongoose");

function createHealthController({ mongoEnabled }) {
  return function health(req, res) {
    const mongoStatus = mongoEnabled && mongoose.connection.readyState === 1
      ? "ok"
      : mongoEnabled ? "down" : "not-configured";
    const status = mongoEnabled && mongoStatus !== "ok" ? "degraded" : "ok";
    const response = { status, data: { status, database: mongoEnabled ? "mongodb" : "demo-memory", mongo: mongoStatus } };
    return res.status(status === "ok" ? 200 : 503).json(response);
  };
}

module.exports = { createHealthController };
