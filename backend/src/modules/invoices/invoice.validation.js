const { z } = require("zod");

const updateInvoiceSchema = z.object({
  discount: z.number().min(0).optional(),
  shippingFee: z.number().min(0).optional(),
  taxBreakdown: z.array(z.object({
    label: z.string().trim().min(1).max(60),
    ratePercent: z.number().min(0).max(100),
  })).optional(),
  customerSnapshot: z.object({
    fullName: z.string().trim().max(120).optional(),
    phone: z.string().trim().max(30).optional(),
    addressLine: z.string().trim().max(200).optional(),
    city: z.string().trim().max(80).optional(),
    postalCode: z.string().trim().max(20).optional(),
  }).optional(),
}).refine((d) => Object.keys(d).length > 0, "Provide at least one field to update");

module.exports = { updateInvoiceSchema };
