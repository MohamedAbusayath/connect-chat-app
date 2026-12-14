function escapePdfText(text = "") {
  return String(text)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)")
    .replace(/[^\x20-\x7E]/g, " ");
}

function generateInvoicePdfBuffer(invoice) {
  const lines = [
    `INVOICE: ${invoice.invoiceNumber} (${String(invoice.status).toUpperCase()})`,
    `Issue Date: ${new Date(invoice.issueDate).toISOString().slice(0, 10)}`,
    `Order Ref: ${invoice.orderId}`,
    `Seller: ${invoice.sellerSnapshot?.name || ""} | ${invoice.sellerSnapshot?.businessEmail || ""}`,
    `Customer: ${invoice.customerSnapshot?.fullName || invoice.customerSnapshot?.customerId || ""}`,
    "------------------------------------------------------------",
    ...(invoice.itemSnapshots || []).map(
      (item) => `${item.description} (${item.sku}) x${item.quantity} @ $${Number(item.unitPrice).toFixed(2)} = $${Number(item.lineTotal).toFixed(2)}`,
    ),
    "------------------------------------------------------------",
    `Subtotal: $${Number(invoice.subtotal).toFixed(2)}`,
    `Discount: -$${Number(invoice.discount || 0).toFixed(2)}`,
    `Taxable Amount: $${Number(invoice.taxableAmount).toFixed(2)}`,
    ...(invoice.taxBreakdown || []).map(
      (t) => `Tax (${t.label} ${t.ratePercent}%): $${Number(t.amount).toFixed(2)}`,
    ),
    `Shipping: $${Number(invoice.shippingFee || 0).toFixed(2)}`,
    `TOTAL: $${Number(invoice.totalAmount).toFixed(2)}`,
  ];

  const textOps = lines
    .map((line, idx) => `BT /F1 10 Tf 50 ${760 - idx * 16} Td (${escapePdfText(line)}) Tj ET`)
    .join("\n");

  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n",
    `4 0 obj << /Length ${Buffer.byteLength(textOps, "utf8")} >> stream\n${textOps}\nendstream endobj\n`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }
  const xrefPos = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, "utf8");
}

module.exports = { generateInvoicePdfBuffer };
