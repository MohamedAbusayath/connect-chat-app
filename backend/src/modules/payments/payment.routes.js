const express = require("express");
const { requireAuth } = require("../../middleware/auth.middleware");
const { validate } = require("../../middleware/validate.middleware");
const { createSessionSchema, verifyPaymentSchema } = require("./payment.validation");
const { createPaymentController } = require("./payment.controller");

function createPaymentRouter(paymentService) {
  const router = express.Router();
  const controller = createPaymentController(paymentService);

  router.post("/create-session", requireAuth, validate(createSessionSchema), controller.createSession);
  router.post("/verify", requireAuth, validate(verifyPaymentSchema), controller.verify);

  return router;
}

module.exports = { createPaymentRouter };
