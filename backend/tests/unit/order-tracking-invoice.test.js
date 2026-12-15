const test = require("node:test");
const assert = require("node:assert/strict");
const { createStoreService } = require("../../src/modules/stores/store.service");
const { createOrderService } = require("../../src/modules/orders/order.service");
const { createInvoiceService } = require("../../src/modules/invoices/invoice.service");

test("customer order tracking and finalized invoice PDF enforce ownership and draft exclusion", async () => {
  const storeService = createStoreService({ mongoEnabled: false });
  const invoiceService = createInvoiceService({ mongoEnabled: false, storeService });
  const orderService = createOrderService({ mongoEnabled: false, storeService, invoiceService });

  const shop = await storeService.createShop("seller_1", {
    name: "Track Shop",
    slug: "track-shop",
    category: "groceries",
    description: "Tracking test shop.",
    businessEmail: "track@test.local",
    contactNumber: "+1 555 0100",
  });

  const ord = await orderService.createOrderInternal({
    shopId: shop.id,
    customerId: "cust_1",
    items: [{ productId: "p1", productName: "Tea", sku: "T1", quantity: 1, unitPrice: 10, lineTotal: 10 }],
    subtotal: 10,
    totalAmount: 10,
    paymentMethod: "cod",
  });

  await orderService.updateOrderStatus("seller_1", ord.id, { status: "confirmed" });
  await orderService.updateOrderStatus("seller_1", ord.id, { status: "processing" });
  await orderService.updateOrderStatus("seller_1", ord.id, {
    status: "shipped",
    tracking: { carrier: "FedEx", trackingNumber: "FX123" },
  });

  const tracking = await orderService.getCustomerOrderTracking("cust_1", ord.id);
  assert.equal(tracking.orderStatus, "shipped");
  assert.equal(tracking.tracking.carrier, "FedEx");
  assert.equal(tracking.tracking.trackingNumber, "FX123");

  // Cross-customer tracking rejected
  await assert.rejects(() => orderService.getCustomerOrderTracking("cust_2", ord.id), (e) => e.status === 403);

  const inv = await invoiceService.generateForOrder(ord, shop);

  // Draft invoice rejected for customer
  await assert.rejects(
    () => invoiceService.getCustomerInvoiceByOrder("cust_1", ord.id),
    (e) => e.status === 409 && e.code === "INVOICE_NOT_FINALIZED",
  );

  await invoiceService.finalizeInvoice("seller_1", inv.id);

  // Finalized invoice and PDF accessible to owning customer, rejected for other customer
  const custInv = await invoiceService.getCustomerInvoiceByOrder("cust_1", ord.id);
  assert.equal(custInv.invoiceNumber, inv.invoiceNumber);
  const pdf = await invoiceService.generateCustomerPdfByOrder("cust_1", ord.id);
  assert.ok(pdf.buffer.toString("utf8").startsWith("%PDF-1.4"));

  await assert.rejects(() => invoiceService.generateCustomerPdfByOrder("cust_2", ord.id), (e) => e.status === 403);
});
