const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema({
  shopId: { type: String, required: true, index: true },
  productId: { type: String, default: null },
  customerId: { type: String, required: true, index: true },
  orderId: { type: String, required: true, index: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, required: true, trim: true, maxlength: 1000 },
  status: { type: String, enum: ["published", "hidden"], default: "published" },
  sellerResponse: {
    text: { type: String, default: "", trim: true, maxlength: 1000 },
    respondedAt: { type: Date, default: null },
  },
}, { timestamps: true });

reviewSchema.index({ orderId: 1, customerId: 1, productId: 1 }, { unique: true });
reviewSchema.index({ shopId: 1, createdAt: -1 });

module.exports = mongoose.model("Review", reviewSchema);
