const { z } = require("zod");
const { SHOP_CATEGORIES } = require("./Shop");

const safeHttpUrl = z
  .string()
  .trim()
  .refine(
    (val) => val === "" || /^https?:\/\/.+/i.test(val),
    "Must be a valid http:// or https:// URL",
  );

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Shop slug must be at least 3 characters")
  .max(60, "Shop slug must be at most 60 characters")
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Shop slug may only contain lowercase letters, numbers, and hyphens");

const createShopSchema = z.object({
  name: z.string().trim().min(2, "Shop name must be at least 2 characters").max(100),
  slug: slugSchema,
  category: z.enum(SHOP_CATEGORIES, { error: "Select a valid shop category" }),
  description: z.string().trim().min(10, "Description must be at least 10 characters").max(500),
  businessEmail: z.string().trim().email("Enter a valid business email"),
  contactNumber: z.string().trim().min(5, "Enter a valid contact number").max(30),
  logoUrl: safeHttpUrl.optional().default(""),
  bannerUrl: safeHttpUrl.optional().default(""),
  address: z.string().trim().max(200).optional().default(""),
  city: z.string().trim().max(80).optional().default(""),
  state: z.string().trim().max(80).optional().default(""),
  postalCode: z.string().trim().max(20).optional().default(""),
  country: z.string().trim().max(80).optional().default(""),
});

const updateShopSchema = createShopSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  "Provide at least one field to update",
);

module.exports = {
  createShopSchema,
  updateShopSchema,
};
