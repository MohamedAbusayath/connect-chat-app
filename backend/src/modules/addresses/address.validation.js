const { z } = require("zod");
const { ADDRESS_LABELS } = require("./Address");

const createAddressSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(120),
  phone: z.string().trim().min(5, "Phone number is required").max(30),
  addressLine1: z.string().trim().min(3, "Address line 1 is required").max(200),
  addressLine2: z.string().trim().max(200).optional().default(""),
  city: z.string().trim().min(2, "City is required").max(80),
  state: z.string().trim().min(2, "State is required").max(80),
  postalCode: z.string().trim().min(2, "Postal code is required").max(20),
  country: z.string().trim().min(2, "Country is required").max(80),
  label: z.enum(ADDRESS_LABELS).optional().default("Home"),
  isDefault: z.boolean().optional().default(false),
});

const updateAddressSchema = createAddressSchema.partial().refine(
  (d) => Object.keys(d).length > 0,
  "Provide at least one field to update",
);

module.exports = { createAddressSchema, updateAddressSchema };
