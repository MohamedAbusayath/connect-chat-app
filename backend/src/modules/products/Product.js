const mongoose = require("mongoose");

const PRODUCT_STATUSES = ["draft", "active", "archived"];

const productImageSchema = new mongoose.Schema({
  url: { type: String, required: true, trim: true },
  alt: { type: String, default: "", trim: true, maxlength: 120 },
  mimeType: { type: String, default: "", trim: true },
  sizeBytes: { type: Number, default: 0, min: 0 },
}, { _id: false });

const productVariantSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  sku: { type: String, required: true, trim: true, uppercase: true, maxlength: 64 },
  priceOverride: { type: Number, min: 0, default: null },
  attributes: {
    size: { type: String, default: "", trim: true, maxlength: 40 },
    colour: { type: String, default: "", trim: true, maxlength: 40 },
    weight: { type: String, default: "", trim: true, maxlength: 40 },
  },
  imageUrl: { type: String, default: "", trim: true },
}, { _id: true });

const productSchema = new mongoose.Schema({
  shopId: { type: String, required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, required: true, trim: true, maxlength: 2000 },
  category: { type: String, required: true, trim: true, maxlength: 60, index: true },
  brand: { type: String, default: "", trim: true, maxlength: 80 },
  sku: { type: String, required: true, trim: true, uppercase: true, maxlength: 64 },
  basePrice: { type: Number, required: true, min: 0 },
  compareAtPrice: { type: Number, min: 0, default: null },
  images: { type: [productImageSchema], default: [] },
  variants: { type: [productVariantSchema], default: [] },
  status: { type: String, enum: PRODUCT_STATUSES, default: "draft", index: true },
}, { timestamps: true });

productSchema.index({ shopId: 1, sku: 1 }, { unique: true });
productSchema.index({ shopId: 1, status: 1, createdAt: -1 });
productSchema.index({ name: "text", description: "text", brand: "text" });

module.exports = mongoose.model("Product", productSchema);
module.exports.PRODUCT_STATUSES = PRODUCT_STATUSES;
