const { z } = require("zod");
const { ORDER_STATUSES, PAYMENT_METHODS } = require("./Order");

const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES, { error: "Invalid order status" }),
  reason: z.string().trim().max(200).optional().default(""),
  tracking: z.object({
    carrier: z.string().trim().max(80).optional().default(""),
    trackingNumber: z.string().trim().max(80).optional().default(""),
    trackingUrl: z
      .string()
      .trim()
      .refine((v) => v === "" || /^https?:\/\/.+/i.test(v), "Tracking URL must use http:// or https://")
      .optional()
      .default(""),
    estimatedDelivery: z.string().trim().max(80).optional().default(""),
  }).optional(),
});

const checkoutSummarySchema = z.object({
  shopId: z.string().trim().min(1, "Shop ID is required"),
});

const checkoutSchema = z.object({
  shopId: z.string().trim().min(1, "Shop ID is required"),
  addressId: z.string().trim().min(1, "Delivery address is required"),
  paymentMethod: z.enum(PAYMENT_METHODS, { error: "Select COD or online payment" }),
  idempotencyKey: z.string().trim().min(4).max(120).optional().default(""),
});

module.exports = { updateOrderStatusSchema, checkoutSummarySchema, checkoutSchema };
