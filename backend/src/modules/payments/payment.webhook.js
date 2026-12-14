function createPaymentWebhookHandler(paymentService) {
  return async (req, res, next) => {
    try {
      const rawBody = Buffer.isBuffer(req.body) ? req.body.toString("utf8") : JSON.stringify(req.body || {});
      const result = await paymentService.handleWebhook(rawBody, req.headers);
      return res.status(200).json({ status: "success", data: result });
    } catch (error) {
      return next(error);
    }
  };
}

module.exports = { createPaymentWebhookHandler };
