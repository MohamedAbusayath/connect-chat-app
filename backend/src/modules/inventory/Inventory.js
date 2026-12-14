const mongoose = require("mongoose");

const inventorySchema = new mongoose.Schema({
  shopId: { type: String, required: true, index: true },
  productId: { type: String, required: true, index: true },
  variantId: { type: String, default: null },
  availableQuantity: { type: Number, required: true, min: 0, default: 0 },
  reservedQuantity: { type: Number, required: true, min: 0, default: 0 },
  lowStockThreshold: { type: Number, required: true, min: 0, default: 5 },
}, { timestamps: true });

inventorySchema.index({ shopId: 1, productId: 1, variantId: 1 }, { unique: true });

module.exports = mongoose.model("Inventory", inventorySchema);
