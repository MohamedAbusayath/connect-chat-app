const mongoose = require("mongoose");

const SHOP_CATEGORIES = ["groceries", "textiles", "restaurants", "electronics", "other"];

const shopSchema = new mongoose.Schema({
  ownerId: { type: String, required: true, unique: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  category: { type: String, required: true, enum: SHOP_CATEGORIES },
  description: { type: String, required: true, trim: true, maxlength: 500 },
  businessEmail: { type: String, required: true, lowercase: true, trim: true },
  contactNumber: { type: String, required: true, trim: true, maxlength: 30 },
  logoUrl: { type: String, default: "", trim: true },
  bannerUrl: { type: String, default: "", trim: true },
  address: { type: String, default: "", trim: true, maxlength: 200 },
  city: { type: String, default: "", trim: true, maxlength: 80 },
  state: { type: String, default: "", trim: true, maxlength: 80 },
  postalCode: { type: String, default: "", trim: true, maxlength: 20 },
  country: { type: String, default: "", trim: true, maxlength: 80 },
  status: { type: String, enum: ["draft", "published"], default: "draft", index: true },
  publishedAt: { type: Date, default: null },
}, { timestamps: true });

module.exports = mongoose.model("Shop", shopSchema);
module.exports.SHOP_CATEGORIES = SHOP_CATEGORIES;
