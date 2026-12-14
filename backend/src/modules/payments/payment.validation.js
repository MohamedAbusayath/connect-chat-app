const { z } = require("zod");

const createSessionSchema = z.object({
  orderId: z.string().trim().min(1, "Order ID is required"),
});

const verifyPaymentSchema = z.object({
  orderId: z.string().trim().min(1, "Order ID is required"),
});

module.exports = { createSessionSchema, verifyPaymentSchema };
