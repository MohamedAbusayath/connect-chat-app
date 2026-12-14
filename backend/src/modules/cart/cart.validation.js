const { z } = require("zod");

const addCartItemSchema = z.object({
  productId: z.string().trim().min(1, "Product ID is required"),
  variantId: z.string().trim().nullable().optional().default(null),
  quantity: z.number().int("Quantity must be an integer").min(1, "Quantity must be at least 1"),
});

const updateCartItemSchema = z.object({
  quantity: z.number().int("Quantity must be an integer").min(1, "Quantity must be at least 1"),
});

module.exports = { addCartItemSchema, updateCartItemSchema };
