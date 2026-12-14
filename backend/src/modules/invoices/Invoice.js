const mongoose = require("mongoose");

const INVOICE_STATUSES = ["draft", "finalized", "void"];

const invoiceSchema = new mongoose.Schema({
  shopId: { type: String, required: true, index: true },
  orderId: { type: String, required: true, index: true },
  invoiceNumber: { type: String, required: true, trim: true },
  status: { type: String, enum: INVOICE_STATUSES, default: "draft", index: true },
  sellerSnapshot: {
    name: { type: String, default: "" },
    businessEmail: { type: String, default: "" },
    contactNumber: { type: String, default: "" },
    address: { type: String, default: "" },
    city: { type: String, default: "" },
    postalCode: { type: String, default: "" },
  },
  customerSnapshot: {
    customerId: { type: String, default: "" },
    fullName: { type: String, default: "" },
    phone: { type: String, default: "" },
    addressLine: { type: String, default: "" },
    city: { type: String, default: "" },
    postalCode: { type: String, default: "" },
  },
  itemSnapshots: [{
    productId: { type: String, default: "" },
    sku: { type: String, default: "" },
    description: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  }],
  subtotal: { type: Number, required: true, min: 0 },
  discount: { type: Number, default: 0, min: 0 },
  taxableAmount: { type: Number, required: true, min: 0 },
  taxBreakdown: [{
    label: { type: String, required: true },
    ratePercent: { type: Number, required: true, min: 0, max: 100 },
    amount: { type: Number, required: true, min: 0 },
  }],
  shippingFee: { type: Number, default: 0, min: 0 },
  totalAmount: { type: Number, required: true, min: 0 },
  issueDate: { type: Date, default: Date.now },
  finalizedAt: { type: Date, default: null },
  pdfReference: { type: String, default: "" },
}, { timestamps: true });

invoiceSchema.index({ shopId: 1, invoiceNumber: 1 }, { unique: true });
invoiceSchema.index({ shopId: 1, orderId: 1 }, { unique: true });

module.exports = mongoose.model("Invoice", invoiceSchema);
module.exports.INVOICE_STATUSES = INVOICE_STATUSES;
