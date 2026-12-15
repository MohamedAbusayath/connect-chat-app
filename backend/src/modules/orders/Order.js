const mongoose = require("mongoose");

const ORDER_STATUSES = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled", "returned"];
const PAYMENT_METHODS = ["cod", "online"];
const PAYMENT_STATUSES = ["pending", "paid", "failed", "refunded"];
const STOCK_STATES = ["reserved", "deducted", "released", "restocked"];

const orderItemSchema = new mongoose.Schema({
  productId: { type: String, required: true },
  variantId: { type: String, default: null },
  productName: { type: String, required: true, trim: true },
  sku: { type: String, required: true, trim: true },
  selectedAttributes: {
    size: { type: String, default: "" },
    colour: { type: String, default: "" },
    weight: { type: String, default: "" },
  },
  quantity: { type: Number, required: true, min: 1 },
  unitPrice: { type: Number, required: true, min: 0 },
  lineTotal: { type: Number, required: true, min: 0 },
  imageUrl: { type: String, default: "" },
}, { _id: false });

const statusHistorySchema = new mongoose.Schema({
  previousStatus: { type: String, default: null },
  newStatus: { type: String, required: true, enum: ORDER_STATUSES },
  actorId: { type: String, required: true },
  reason: { type: String, default: "", trim: true, maxlength: 200 },
  createdAt: { type: Date, default: Date.now },
}, { _id: false });

const orderSchema = new mongoose.Schema({
  shopId: { type: String, required: true, index: true },
  customerId: { type: String, required: true, index: true },
  conversationId: { type: String, default: null, index: true },
  orderNumber: { type: String, required: true, unique: true, trim: true },
  idempotencyKey: { type: String, trim: true },
  items: { type: [orderItemSchema], required: true },
  subtotal: { type: Number, required: true, min: 0 },
  discount: { type: Number, default: 0, min: 0 },
  tax: { type: Number, default: 0, min: 0 },
  shippingFee: { type: Number, default: 0, min: 0 },
  totalAmount: { type: Number, required: true, min: 0 },
  paymentMethod: { type: String, required: true, enum: PAYMENT_METHODS },
  paymentStatus: { type: String, required: true, enum: PAYMENT_STATUSES, default: "pending" },
  orderStatus: { type: String, required: true, enum: ORDER_STATUSES, default: "pending", index: true },
  stockState: { type: String, required: true, enum: STOCK_STATES, default: "reserved" },
  shippingAddress: {
    fullName: { type: String, default: "" },
    phone: { type: String, default: "" },
    addressLine: { type: String, default: "" },
    city: { type: String, default: "" },
    postalCode: { type: String, default: "" },
  },
  tracking: {
    carrier: { type: String, default: "", trim: true },
    trackingNumber: { type: String, default: "", trim: true },
    trackingUrl: { type: String, default: "", trim: true },
    estimatedDelivery: { type: String, default: "", trim: true },
  },
  statusHistory: { type: [statusHistorySchema], default: [] },
}, { timestamps: true });

orderSchema.index({ shopId: 1, createdAt: -1 });
orderSchema.index({ customerId: 1, createdAt: -1 });
orderSchema.index({ shopId: 1, orderStatus: 1 });
orderSchema.index(
  { idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: "string" } } },
);

module.exports = mongoose.model("Order", orderSchema);
module.exports.ORDER_STATUSES = ORDER_STATUSES;
module.exports.PAYMENT_METHODS = PAYMENT_METHODS;
module.exports.PAYMENT_STATUSES = PAYMENT_STATUSES;
