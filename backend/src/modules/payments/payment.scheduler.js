const defaultLogger = require("../../utils/logger");

function startPaymentExpiryScheduler({ paymentService, intervalMs = 60000, logger = defaultLogger }) {
  let isRunning = false;
  let stopped = false;

  async function runOnce() {
    if (stopped || isRunning) return null;
    isRunning = true;
    try {
      const result = await paymentService.expireUnpaidPayments();
      if (result?.processed > 0) {
        logger.info("Payment expiry job completed", { processed: result.processed });
      }
      return result;
    } catch (error) {

      
      logger.error("Payment expiry job failed", { message: error.message });
      return null;
    } finally {
      isRunning = false;
    }
  }

  const timer = setInterval(runOnce, Math.max(100, Number(intervalMs) || 60000));
  if (typeof timer.unref === "function") timer.unref();

  return {
    runOnce,
    stop() {
      stopped = true;
      clearInterval(timer);
    },
  };
}

module.exports = { startPaymentExpiryScheduler };
