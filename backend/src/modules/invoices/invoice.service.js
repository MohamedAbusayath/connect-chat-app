const ApiError = require("../../utils/ApiError");
const models = require("../../models");
const { generateInvoicePdfBuffer } = require("./pdfGenerator");

function calculateTaxSummary(subtotal, discount, shippingFee, taxRates = []) {
  const taxableAmount = Math.max(0, Number((subtotal - discount).toFixed(2)));
  const taxBreakdown = (taxRates || []).map((t) => ({
    label: t.label,
    ratePercent: t.ratePercent,
    amount: Number(((taxableAmount * t.ratePercent) / 100).toFixed(2)),
  }));
  const totalTax = taxBreakdown.reduce((sum, t) => sum + t.amount, 0);
  const totalAmount = Number((taxableAmount + totalTax + shippingFee).toFixed(2));
  return { taxableAmount, taxBreakdown, totalAmount };
}

function toInvoiceDto(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === "function" ? doc.toObject() : doc;
  return {
    id: String(plain._id || plain.id),
    shopId: String(plain.shopId),
    orderId: String(plain.orderId),
    invoiceNumber: plain.invoiceNumber,
    status: plain.status,
    sellerSnapshot: plain.sellerSnapshot || {},
    customerSnapshot: plain.customerSnapshot || {},
    itemSnapshots: plain.itemSnapshots || [],
    subtotal: plain.subtotal,
    discount: plain.discount || 0,
    taxableAmount: plain.taxableAmount,
    taxBreakdown: plain.taxBreakdown || [],
    shippingFee: plain.shippingFee || 0,
    totalAmount: plain.totalAmount,
    issueDate: plain.issueDate,
    finalizedAt: plain.finalizedAt || null,
    pdfReference: plain.pdfReference || `/api/invoices/${String(plain._id || plain.id)}/pdf`,
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  };
}

function createInvoiceService({ mongoEnabled, storeService }) {
  const memoryInvoices = new Map();
  const memoryCounters = new Map();

  async function requireSellerShop(ownerId) {
    const { hasShop, shop } = await storeService.getMyShop(ownerId);
    if (!hasShop || !shop) {
      throw new ApiError(403, "You must create a shop before managing invoices", "SHOP_REQUIRED");
    }
    return shop;
  }

  async function nextInvoiceNumber(shopId) {
    if (mongoEnabled) {
      const counter = await models.InvoiceCounter.findOneAndUpdate(
        { shopId },
        { $inc: { seq: 1 } },
        { upsert: true, new: true },
      );
      return `INV-${String(counter.seq).padStart(6, "0")}`;
    }
    const nextSeq = (memoryCounters.get(shopId) || 0) + 1;
    memoryCounters.set(shopId, nextSeq);
    return `INV-${String(nextSeq).padStart(6, "0")}`;
  }

  async function findById(invoiceId) {
    if (mongoEnabled) {
      if (!models.Invoice.db?.base?.Types?.ObjectId?.isValid(invoiceId)) return null;
      return models.Invoice.findById(invoiceId);
    }
    return memoryInvoices.get(String(invoiceId)) || null;
  }

  return {
    // Idempotent invoice generation boundary (safe for future async worker/RabbitMQ)
    async generateForOrder(order, shop) {
      const shopId = String(order.shopId);
      const orderId = String(order.id || order._id);

      if (mongoEnabled) {
        const existing = await models.Invoice.findOne({ shopId, orderId });
        if (existing) return toInvoiceDto(existing);
      } else {
        for (const inv of memoryInvoices.values()) {
          if (inv.shopId === shopId && inv.orderId === orderId) return toInvoiceDto(inv);
        }
      }

      const invoiceNumber = await nextInvoiceNumber(shopId);
      const itemSnapshots = (order.items || []).map((i) => ({
        productId: String(i.productId || ""),
        sku: i.sku || "",
        description: i.productName,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        lineTotal: i.lineTotal,
      }));
      const subtotal = Number(order.subtotal || 0);
      const discount = Number(order.discount || 0);
      const shippingFee = Number(order.shippingFee || 0);
      const { taxableAmount, taxBreakdown, totalAmount } = calculateTaxSummary(subtotal, discount, shippingFee, []);

      const payload = {
        shopId,
        orderId,
        invoiceNumber,
        status: "draft",
        sellerSnapshot: {
          name: shop?.name || "",
          businessEmail: shop?.businessEmail || "",
          contactNumber: shop?.contactNumber || "",
          address: shop?.address || "",
          city: shop?.city || "",
          postalCode: shop?.postalCode || "",
        },
        customerSnapshot: {
          customerId: String(order.customerId || ""),
          fullName: order.shippingAddress?.fullName || "",
          phone: order.shippingAddress?.phone || "",
          addressLine: order.shippingAddress?.addressLine || "",
          city: order.shippingAddress?.city || "",
          postalCode: order.shippingAddress?.postalCode || "",
        },
        itemSnapshots,
        subtotal,
        discount,
        taxableAmount,
        taxBreakdown,
        shippingFee,
        totalAmount,
        issueDate: new Date(),
        finalizedAt: null,
      };

      if (mongoEnabled) {
        try {
          const created = await models.Invoice.create(payload);
          return toInvoiceDto(created);
        } catch (error) {
          if (error?.code === 11000) {
            const existing = await models.Invoice.findOne({ shopId, orderId });
            if (existing) return toInvoiceDto(existing);
          }
          throw error;
        }
      }

      const id = `inv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const now = new Date().toISOString();
      const created = { id, ...payload, createdAt: now, updatedAt: now };
      memoryInvoices.set(id, created);
      return toInvoiceDto(created);
    },

    async listInvoices(ownerId, query = {}) {
      const shop = await requireSellerShop(ownerId);
      const search = String(query.search || "").trim().toLowerCase();
      const status = String(query.status || "").trim();

      if (mongoEnabled) {
        const filter = { shopId: shop.id };
        if (status) filter.status = status;
        if (search) {
          filter.$or = [
            { invoiceNumber: { $regex: search, $options: "i" } },
            { orderId: { $regex: search, $options: "i" } },
          ];
        }
        const items = await models.Invoice.find(filter).sort({ createdAt: -1 }).limit(100);
        return { items: items.map(toInvoiceDto) };
      }

      let items = [...memoryInvoices.values()].filter((i) => i.shopId === shop.id);
      if (status) items = items.filter((i) => i.status === status);
      if (search) {
        items = items.filter((i) =>
          i.invoiceNumber.toLowerCase().includes(search) ||
          i.orderId.toLowerCase().includes(search),
        );
      }
      return { items: items.map(toInvoiceDto) };
    },

    async getInvoice(ownerId, invoiceId) {
      const shop = await requireSellerShop(ownerId);
      const invoice = await findById(invoiceId);
      if (!invoice) throw new ApiError(404, "Invoice not found", "INVOICE_NOT_FOUND");
      if (String(invoice.shopId) !== String(shop.id)) {
        throw new ApiError(403, "You are not authorized to access this invoice", "FORBIDDEN");
      }
      return toInvoiceDto(invoice);
    },

    async updateDraftInvoice(ownerId, invoiceId, payload) {
      const shop = await requireSellerShop(ownerId);
      const invoice = await findById(invoiceId);
      if (!invoice) throw new ApiError(404, "Invoice not found", "INVOICE_NOT_FOUND");
      if (String(invoice.shopId) !== String(shop.id)) {
        throw new ApiError(403, "You are not authorized to modify this invoice", "FORBIDDEN");
      }
      if (invoice.status !== "draft") {
        throw new ApiError(409, "Finalized or void invoices cannot be modified", "INVOICE_IMMUTABLE");
      }

      const discount = payload.discount !== undefined ? payload.discount : invoice.discount;
      const shippingFee = payload.shippingFee !== undefined ? payload.shippingFee : invoice.shippingFee;
      const taxRates = payload.taxBreakdown !== undefined ? payload.taxBreakdown : invoice.taxBreakdown;
      const { taxableAmount, taxBreakdown, totalAmount } = calculateTaxSummary(
        invoice.subtotal,
        discount,
        shippingFee,
        taxRates,
      );

      if (mongoEnabled) {
        invoice.discount = discount;
        invoice.shippingFee = shippingFee;
        invoice.taxableAmount = taxableAmount;
        invoice.taxBreakdown = taxBreakdown;
        invoice.totalAmount = totalAmount;
        if (payload.customerSnapshot) {
          invoice.customerSnapshot = { ...invoice.customerSnapshot, ...payload.customerSnapshot };
        }
        await invoice.save();
        return toInvoiceDto(invoice);
      }

      Object.assign(invoice, {
        discount,
        shippingFee,
        taxableAmount,
        taxBreakdown,
        totalAmount,
        customerSnapshot: payload.customerSnapshot
          ? { ...invoice.customerSnapshot, ...payload.customerSnapshot }
          : invoice.customerSnapshot,
        updatedAt: new Date().toISOString(),
      });
      return toInvoiceDto(invoice);
    },

    async finalizeInvoice(ownerId, invoiceId) {
      const shop = await requireSellerShop(ownerId);
      const invoice = await findById(invoiceId);
      if (!invoice) throw new ApiError(404, "Invoice not found", "INVOICE_NOT_FOUND");
      if (String(invoice.shopId) !== String(shop.id)) {
        throw new ApiError(403, "You are not authorized to finalize this invoice", "FORBIDDEN");
      }
      if (invoice.status === "finalized") {
        return toInvoiceDto(invoice); // Idempotent
      }

      const finalizedAt = new Date();
      if (mongoEnabled) {
        invoice.status = "finalized";
        invoice.finalizedAt = finalizedAt;
        await invoice.save();
        return toInvoiceDto(invoice);
      }

      invoice.status = "finalized";
      invoice.finalizedAt = finalizedAt.toISOString();
      invoice.updatedAt = new Date().toISOString();
      return toInvoiceDto(invoice);
    },

    async generatePdf(ownerId, invoiceId) {
      const invoice = await this.getInvoice(ownerId, invoiceId);
      return {
        filename: `${invoice.invoiceNumber}.pdf`,
        buffer: generateInvoicePdfBuffer(invoice),
      };
    },

    async getCustomerInvoiceByOrder(customerId, orderId) {
      let invoice = null;
      if (mongoEnabled) {
        invoice = await models.Invoice.findOne({ orderId: String(orderId) });
      } else {
        for (const inv of memoryInvoices.values()) {
          if (inv.orderId === String(orderId)) {
            invoice = inv;
            break;
          }
        }
      }
      if (!invoice) throw new ApiError(404, "Invoice not available yet", "INVOICE_NOT_FOUND");
      if (String(invoice.customerSnapshot?.customerId) !== String(customerId)) {
        throw new ApiError(403, "You are not authorized to access this invoice", "FORBIDDEN");
      }
      if (invoice.status !== "finalized") {
        throw new ApiError(409, "Invoice is not finalized yet", "INVOICE_NOT_FINALIZED");
      }
      return toInvoiceDto(invoice);
    },

    async generateCustomerPdfByOrder(customerId, orderId) {
      const invoice = await this.getCustomerInvoiceByOrder(customerId, orderId);
      return {
        filename: `${invoice.invoiceNumber}.pdf`,
        buffer: generateInvoicePdfBuffer(invoice),
      };
    },
  };
}

module.exports = { createInvoiceService, calculateTaxSummary };
