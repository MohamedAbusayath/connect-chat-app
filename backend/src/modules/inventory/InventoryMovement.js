const mongoose = require("mongoose");

const MOVEMENT_TYPES = [
  "initial_stock",
  "manual_addition",
  "manual_reduction",
  "reservation",
  "reservation_release",
  "order_deduction",
  "return_restock",
];

const inventoryMovementSchema = new mongoose.Schema({
  shopId: { type: String, required: true, index: true },
  productId: { type: String, required: true, index: true },
  variantId: { type: String, default: null },
  movementType: { type: String, required: true, enum: MOVEMENT_TYPES },
  quantityChange: { type: Number, required: true },
  previousQuantity: { type: Number, required: true, min: 0 },
  newQuantity: { type: Number, required: true, min: 0 },
  reason: { type: String, default: "", trim: true, maxlength: 200 },
  referenceType: { type: String, default: "manual", trim: true, maxlength: 40 },
  referenceId: { type: String, default: "", trim: true, maxlength: 80 },
  performedBy: { type: String, required: true },
}, { timestamps: true });

inventoryMovementSchema.index({ shopId: 1, productId: 1, createdAt: -1 });

module.exports = mongoose.model("InventoryMovement", inventoryMovementSchema);
module.exports.MOVEMENT_TYPES = MOVEMENT_TYPES;
