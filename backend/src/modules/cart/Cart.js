const mongoose = require("mongoose");

const cartItemSchema = new mongoose.Schema({
  productId: { type: String, required: true },
  variantId: { type: String, default: null },
  quantity: { type: Number, required: true, min: 1 },
}, { _id: true });

const cartSchema = new mongoose.Schema({
  customerId: { type: String, required: true, index: true },
  shopId: { type: String, required: true, index: true },
  items: { type: [cartItemSchema], default: [] },
}, { timestamps: true });

cartSchema.index({ customerId: 1, shopId: 1 }, { unique: true });

module.exports = mongoose.model("Cart", cartSchema);
