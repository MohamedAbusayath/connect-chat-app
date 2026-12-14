const { z } = require("zod");

const adjustInventorySchema = z.object({
  variantId: z.string().trim().nullable().optional().default(null),
  quantityChange: z.number().int("Quantity change must be an integer").refine((v) => v !== 0, "Quantity change cannot be 0"),
  reason: z.string().trim().min(2, "Reason is required").max(200),
  lowStockThreshold: z.number().int().min(0).optional(),
});

module.exports = { adjustInventorySchema };
