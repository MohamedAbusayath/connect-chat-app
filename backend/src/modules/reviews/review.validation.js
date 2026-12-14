const { z } = require("zod");

const createReviewSchema = z.object({
  shopId: z.string().trim().min(1),
  orderId: z.string().trim().min(1),
  productId: z.string().trim().nullable().optional().default(null),
  rating: z.number().int().min(1, "Rating must be between 1 and 5").max(5, "Rating must be between 1 and 5"),
  comment: z.string().trim().min(3, "Review text must be at least 3 characters").max(1000),
});

const sellerResponseSchema = z.object({
  text: z.string().trim().min(2, "Response text is required").max(1000),
});

module.exports = { createReviewSchema, sellerResponseSchema };
