const mongoose = require("mongoose");

const ADDRESS_LABELS = ["Home", "Work", "Other"];

const addressSchema = new mongoose.Schema({
  customerId: { type: String, required: true, index: true },
  fullName: { type: String, required: true, trim: true, maxlength: 120 },
  phone: { type: String, required: true, trim: true, maxlength: 30 },
  addressLine1: { type: String, required: true, trim: true, maxlength: 200 },
  addressLine2: { type: String, default: "", trim: true, maxlength: 200 },
  city: { type: String, required: true, trim: true, maxlength: 80 },
  state: { type: String, required: true, trim: true, maxlength: 80 },
  postalCode: { type: String, required: true, trim: true, maxlength: 20 },
  country: { type: String, required: true, trim: true, maxlength: 80 },
  label: { type: String, enum: ADDRESS_LABELS, default: "Home" },
  isDefault: { type: Boolean, default: false },
}, { timestamps: true });

addressSchema.index({ customerId: 1, createdAt: -1 });

module.exports = mongoose.model("Address", addressSchema);
module.exports.ADDRESS_LABELS = ADDRESS_LABELS;
