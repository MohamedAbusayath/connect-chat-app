const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema({
  orderId: { type: String, required: true, index: true },
  shopId: { type: String, required: true, index: true },
  customerId: { type: String, required: true, index: true },
  provider: { type: String, default: "cashfree" },
  providerOrderId: { type: String, required: true, unique: true, index: true },
  paymentSessionId: { type: String, default: "" },
  amount: { type: Number, required: true, min: 0 },
  currency: { type: String, default: "INR" },
  status: { type: String, enum: ["pending", "paid", "failed", "expired"], default: "pending", index: true },
  expiresAt: { type: Date, default: null, index: true },
  processedWebhookEvents: { type: [String], default: [] },
}, { timestamps: true });

paymentSchema.index({ orderId: 1, status: 1 });

module.exports = mongoose.model("Payment", paymentSchema);
