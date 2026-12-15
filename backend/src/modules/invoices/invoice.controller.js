const ApiResponse = require("../../utils/ApiResponse");

function createInvoiceController(invoiceService) {
  return {
    async list(req, res, next) {
      try {
        const result = await invoiceService.listInvoices(req.user.userId, req.query);
        return ApiResponse.success(res, result);
      } catch (error) {
        return next(error);
      }
    },

    async getOne(req, res, next) {
      try {
        const invoice = await invoiceService.getInvoice(req.user.userId, req.params.invoiceId);
        return ApiResponse.success(res, { invoice });
      } catch (error) {
        return next(error);
      }
    },

    async update(req, res, next) {
      try {
        const invoice = await invoiceService.updateDraftInvoice(req.user.userId, req.params.invoiceId, req.validated.body);
        return ApiResponse.success(res, { invoice });
      } catch (error) {
        return next(error);
      }
    },

    async finalize(req, res, next) {
      try {
        const invoice = await invoiceService.finalizeInvoice(req.user.userId, req.params.invoiceId);
        return ApiResponse.success(res, { invoice });
      } catch (error) {
        return next(error);
      }
    },

    async downloadPdf(req, res, next) {
      try {
        const { filename, buffer } = await invoiceService.generatePdf(req.user.userId, req.params.invoiceId);
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
        return res.status(200).send(buffer);
      } catch (error) {
        return next(error);
      }
    },

    async getCustomerByOrder(req, res, next) {
      try {
        const invoice = await invoiceService.getCustomerInvoiceByOrder(req.user.userId, req.params.orderId);
        return ApiResponse.success(res, { invoice });
      } catch (error) {
        return next(error);
      }
    },

    async downloadCustomerPdfByOrder(req, res, next) {
      try {
        const { filename, buffer } = await invoiceService.generateCustomerPdfByOrder(req.user.userId, req.params.orderId);
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
        return res.status(200).send(buffer);
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = { createInvoiceController };
