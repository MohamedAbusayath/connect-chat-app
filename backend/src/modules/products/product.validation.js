const { z } = require("zod");
const { PRODUCT_STATUSES } = require("./Product");

const ALLOWED_IMAGE_MIMES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

const safeHttpUrl = z
  .string()
  .trim()
  .refine((val) => /^https?:\/\/.+/i.test(val), "Image URL must use http:// or https://");

const optionalHttpUrl = z
  .string()
  .trim()
  .refine((val) => val === "" || /^https?:\/\/.+/i.test(val), "Image URL must use http:// or https://");

const imageSchema = z.object({
  url: safeHttpUrl,
  alt: z.string().trim().max(120).optional().default(""),
  mimeType: z
    .string()
    .trim()
    .refine((val) => val === "" || ALLOWED_IMAGE_MIMES.includes(val), "Unsupported image MIME type")
    .optional()
    .default(""),
  sizeBytes: z
    .number()
    .min(0)
    .max(MAX_IMAGE_SIZE_BYTES, "Image size must not exceed 5MB")
    .optional()
    .default(0),
});

const variantSchema = z.object({
  name: z.string().trim().min(1, "Variant name is required").max(80),
  sku: z.string().trim().min(2, "Variant SKU is required").max(64),
  priceOverride: z.number().min(0, "Variant price must be 0 or greater").nullable().optional().default(null),
  attributes: z.object({
    size: z.string().trim().max(40).optional().default(""),
    colour: z.string().trim().max(40).optional().default(""),
    weight: z.string().trim().max(40).optional().default(""),
  }).optional().default({ size: "", colour: "", weight: "" }),
  imageUrl: optionalHttpUrl.optional().default(""),
});

const createProductSchema = z.object({
  name: z.string().trim().min(2, "Product name must be at least 2 characters").max(120),
  description: z.string().trim().min(5, "Description must be at least 5 characters").max(2000),
  category: z.string().trim().min(2, "Category is required").max(60),
  brand: z.string().trim().max(80).optional().default(""),
  sku: z.string().trim().min(2, "SKU must be at least 2 characters").max(64),
  basePrice: z.number().min(0, "Base price must be 0 or greater"),
  compareAtPrice: z.number().min(0, "Compare-at price must be 0 or greater").nullable().optional().default(null),
  images: z.array(imageSchema).max(10, "Maximum 10 images allowed").optional().default([]),
  variants: z.array(variantSchema).max(50, "Maximum 50 variants allowed").optional().default([]),
  status: z.enum(PRODUCT_STATUSES, { error: "Invalid product status" }).optional().default("draft"),
});

const updateProductSchema = createProductSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  "Provide at least one field to update",
);

module.exports = {
  createProductSchema,
  updateProductSchema,
  ALLOWED_IMAGE_MIMES,
  MAX_IMAGE_SIZE_BYTES,
};
