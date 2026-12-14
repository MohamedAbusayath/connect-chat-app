const test = require("node:test");
const assert = require("node:assert/strict");
const { createStoreService } = require("../../src/modules/stores/store.service");
const { createInvoiceService } = require("../../src/modules/invoices/invoice.service");

function setup() {
  const storeService = createStoreService({ mongoEnabled: false });
  const invoiceService = createInvoiceService({ mongoEnabled: false, storeService });
  return { storeService, invoiceService };
}

const shopPayload = (slug) => ({
  name: `Shop ${slug}`,
  slug,
  category: "groceries",
  description: "Invoice test shop.",
  businessEmail: `${slug}@test.local`,
  contactNumber: "+1 555 0100",
});

test("eligible order generates one idempotent invoice with unique numbering", async () => {
  const { storeService, invoiceService } = setup();
  const s1 = await storeService.createShop("seller_1", shopPayload("inv-gen"));

  const order = {
    id: "ord_1",
    shopId: s1.id,
    customerId: "cust_1",
    items: [{ productId: "p1", sku: "TEA-1", productName: "Green Tea", quantity: 2, unitPrice: 10, lineTotal: 20 }],
    subtotal: 20,
    discount: 0,
    shippingFee: 5,
  };

  const inv1 = await invoiceService.generateForOrder(order, s1);
  const inv2 = await invoiceService.generateForOrder(order, s1);
  assert.equal(inv1.id, inv2.id);
  assert.equal(inv1.invoiceNumber, "INV-000001");

  const order2 = { ...order, id: "ord_2" };
  const inv3 = await invoiceService.generateForOrder(order2, s1);
  assert.equal(inv3.invoiceNumber, "INV-000002");
});

test("draft invoice can be edited, finalized invoice is immutable, and PDF generates", async () => {
  const { storeService, invoiceService } = setup();
  const s1 = await storeService.createShop("seller_1", shopPayload("inv-edit"));
  await storeService.createShop("seller_2", shopPayload("inv-other"));

  const inv = await invoiceService.generateForOrder({
    id: "ord_10",
    shopId: s1.id,
    customerId: "cust_1",
    items: [{ productId: "p1", sku: "COF-1", productName: "Coffee", quantity: 1, unitPrice: 20, lineTotal: 20 }],
    subtotal: 20,
    discount: 0,
    shippingFee: 0,
  }, s1);

  const updated = await invoiceService.updateDraftInvoice("seller_1", inv.id, {
    discount: 2,
    shippingFee: 3,
    taxBreakdown: [{ label: "Sales Tax", ratePercent: 10 }],
  });
  assert.equal(updated.taxableAmount, 18);
  assert.equal(updated.totalAmount, 22.8);

  const finalized = await invoiceService.finalizeInvoice("seller_1", inv.id);
  assert.equal(finalized.status, "finalized");
  const finalizedAgain = await invoiceService.finalizeInvoice("seller_1", inv.id);
  assert.equal(finalizedAgain.status, "finalized");

  await assert.rejects(
    () => invoiceService.updateDraftInvoice("seller_1", inv.id, { discount: 5 }),
    (err) => err.status === 409 && err.code === "INVOICE_IMMUTABLE",
  );

  await assert.rejects(
    () => invoiceService.getInvoice("seller_2", inv.id),
    (err) => err.status === 403,
  );

  const pdf = await invoiceService.generatePdf("seller_1", inv.id);
  assert.ok(pdf.buffer.toString("utf8").startsWith("%PDF-1.4"));
});
