const express = require("express");
const { requireAuth } = require("../../middleware/auth.middleware");
const { validate } = require("../../middleware/validate.middleware");
const { updateInvoiceSchema } = require("./invoice.validation");
const { createInvoiceController } = require("./invoice.controller");

function createInvoiceRouter(invoiceService) {
  const router = express.Router();
  const controller = createInvoiceController(invoiceService);

  router.get("/order/:orderId", requireAuth, controller.getCustomerByOrder);
  router.get("/order/:orderId/pdf", requireAuth, controller.downloadCustomerPdfByOrder);
  router.get("/", requireAuth, controller.list);
  router.get("/:invoiceId", requireAuth, controller.getOne);
  router.patch("/:invoiceId", requireAuth, validate(updateInvoiceSchema), controller.update);
  router.post("/:invoiceId/finalize", requireAuth, controller.finalize);
  router.get("/:invoiceId/pdf", requireAuth, controller.downloadPdf);

  return router;
}

module.exports = { createInvoiceRouter };
