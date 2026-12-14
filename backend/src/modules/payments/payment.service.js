const crypto = require("node:crypto");
const ApiError = require("../../utils/ApiError");
const { config } = require("../../config/env");
const models = require("../../models");

function verifyCashfreeSignature(rawBody, signature, timestamp, secret) {
  if (!rawBody || !signature || !timestamp || !secret) return false;
  const payload = `${timestamp}${rawBody}`;
  const expected = crypto.createHmac("sha256", secret).update(payload).digest("base64");
  const sigBuf = Buffer.from(String(signature));
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

function createPaymentService({ mongoEnabled, orderService, httpClient = fetch, cashfreeConfig = config }) {
  const memoryPayments = new Map();

  function getBaseUrl() {
    return cashfreeConfig.cashfreeEnv === "PRODUCTION"
      ? "https://api.cashfree.com/pg"
      : "https://sandbox.cashfree.com/pg";
  }

  function getHeaders(idempotencyKey = "") {
    if (!cashfreeConfig.cashfreeClientId || !cashfreeConfig.cashfreeClientSecret) {
      throw new ApiError(503, "Cashfree test credentials are not configured", "PAYMENT_GATEWAY_UNCONFIGURED");
    }
    const headers = {
      "Content-Type": "application/json",
      "x-api-version": cashfreeConfig.cashfreeApiVersion,
      "x-client-id": cashfreeConfig.cashfreeClientId,
      "x-client-secret": cashfreeConfig.cashfreeClientSecret,
    };
    if (idempotencyKey) headers["x-idempotency-key"] = idempotencyKey;
    return headers;
  }

  async function findOrderById(orderId) {
    if (mongoEnabled) {
      if (!models.Order.db?.base?.Types?.ObjectId?.isValid(orderId)) return null;
      return models.Order.findById(orderId);
    }
    return orderService?._getMemoryOrder ? orderService._getMemoryOrder(orderId) : null;
  }

  async function findPaymentByOrderId(orderId) {
    if (mongoEnabled) return models.Payment.findOne({ orderId: String(orderId) });
    for (const p of memoryPayments.values()) {
      if (p.orderId === String(orderId)) return p;
    }
    return null;
  }

  async function findPaymentByProviderOrderId(providerOrderId) {
    if (mongoEnabled) return models.Payment.findOne({ providerOrderId: String(providerOrderId) });
    return memoryPayments.get(String(providerOrderId)) || null;
  }

  async function markOrderPaid(order, payment) {
    if (payment.status === "paid" && order.paymentStatus === "paid") return;
    if (mongoEnabled) {
      await models.Payment.updateOne({ _id: payment._id, status: { $ne: "paid" } }, { $set: { status: "paid" } });
      await models.Order.updateOne({ _id: order._id, paymentStatus: { $ne: "paid" } }, { $set: { paymentStatus: "paid" } });
      payment.status = "paid";
      order.paymentStatus = "paid";
      return;
    }
    payment.status = "paid";
    order.paymentStatus = "paid";
  }

  return {
    verifyCashfreeSignature,

    async createSession(customerId, orderId) {
      const order = await findOrderById(orderId);
      if (!order) throw new ApiError(404, "Order not found", "ORDER_NOT_FOUND");
      if (String(order.customerId) !== String(customerId)) {
        throw new ApiError(403, "You are not authorized to pay for this order", "FORBIDDEN");
      }
      if (order.paymentMethod !== "online") {
        throw new ApiError(400, "COD orders do not use online payment sessions", "INVALID_PAYMENT_METHOD");
      }
      if (order.paymentStatus === "paid") {
        throw new ApiError(409, "Order is already paid", "ALREADY_PAID");
      }
      if (["cancelled", "returned"].includes(order.orderStatus)) {
        throw new ApiError(400, "Order is not eligible for payment", "ORDER_NOT_ELIGIBLE");
      }

      const existing = await findPaymentByOrderId(orderId);
      if (existing && existing.status === "pending" && existing.paymentSessionId) {
        return {
          providerOrderId: existing.providerOrderId,
          paymentSessionId: existing.paymentSessionId,
          amount: existing.amount,
          currency: existing.currency,
          env: config.cashfreeEnv,
        };
      }

      const providerOrderId = `cf_${String(order._id || order.id)}_${Date.now()}`;
      const amount = Number(order.totalAmount);
      const currency = "INR";

      const response = await httpClient(`${getBaseUrl()}/orders`, {
        method: "POST",
        headers: getHeaders(providerOrderId),
        body: JSON.stringify({
          order_id: providerOrderId,
          order_amount: amount,
          order_currency: currency,
          customer_details: {
            customer_id: String(customerId),
            customer_phone: order.shippingAddress?.phone || "9999999999",
          },
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.payment_session_id) {
        throw new ApiError(502, data.message || "Failed to create Cashfree payment session", "CASHFREE_ERROR");
      }

      const paymentRecord = {
        orderId: String(order._id || order.id),
        shopId: String(order.shopId),
        customerId: String(customerId),
        provider: "cashfree",
        providerOrderId,
        paymentSessionId: data.payment_session_id,
        amount,
        currency,
        status: "pending",
        processedWebhookEvents: [],
      };

      if (mongoEnabled) {
        await models.Payment.create(paymentRecord);
      } else {
        memoryPayments.set(providerOrderId, paymentRecord);
      }

      return {
        providerOrderId,
        paymentSessionId: data.payment_session_id,
        amount,
        currency,
        env: config.cashfreeEnv,
      };
    },

    async verifyPayment(customerId, orderId) {
      const order = await findOrderById(orderId);
      if (!order) throw new ApiError(404, "Order not found", "ORDER_NOT_FOUND");
      if (String(order.customerId) !== String(customerId)) {
        throw new ApiError(403, "You are not authorized to verify this payment", "FORBIDDEN");
      }

      const payment = await findPaymentByOrderId(orderId);
      if (!payment) throw new ApiError(404, "Payment session not found", "PAYMENT_NOT_FOUND");
      if (payment.status === "paid") {
        return { paymentStatus: "paid", orderId: payment.orderId, providerOrderId: payment.providerOrderId };
      }

      const response = await httpClient(`${getBaseUrl()}/orders/${encodeURIComponent(payment.providerOrderId)}`, {
        method: "GET",
        headers: getHeaders(),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new ApiError(502, data.message || "Unable to verify payment with Cashfree", "CASHFREE_ERROR");
      }

      const providerStatus = String(data.order_status || "").toUpperCase();
      const amountMatches = Number(data.order_amount) === Number(payment.amount);
      const currencyMatches = String(data.order_currency || "") === payment.currency;

      if (providerStatus === "PAID" && amountMatches && currencyMatches) {
        await markOrderPaid(order, payment);
        return { paymentStatus: "paid", orderId: payment.orderId, providerOrderId: payment.providerOrderId };
      }

      if (["EXPIRED", "TERMINATED", "FAILED"].includes(providerStatus)) {
        if (mongoEnabled) {
          await models.Payment.updateOne({ _id: payment._id, status: "pending" }, { $set: { status: "failed" } });
        } else if (payment.status === "pending") {
          payment.status = "failed";
        }
        return { paymentStatus: "failed", orderId: payment.orderId, providerOrderId: payment.providerOrderId };
      }

      return { paymentStatus: "pending", orderId: payment.orderId, providerOrderId: payment.providerOrderId };
    },

    async handleWebhook(rawBody, headers = {}) {
      const signature = headers["x-webhook-signature"];
      const timestamp = headers["x-webhook-timestamp"];
      if (!verifyCashfreeSignature(rawBody, signature, timestamp, cashfreeConfig.cashfreeClientSecret)) {
        throw new ApiError(401, "Invalid webhook signature", "INVALID_SIGNATURE");
      }

      const event = JSON.parse(rawBody);
      const eventId = String(event.event_time || "") + ":" + String(event.type || "") + ":" + String(event.data?.order?.order_id || "");
      const providerOrderId = event.data?.order?.order_id;
      if (!providerOrderId) return { received: true };

      const payment = await findPaymentByProviderOrderId(providerOrderId);
      if (!payment) return { received: true };
      if ((payment.processedWebhookEvents || []).includes(eventId)) {
        return { received: true, duplicate: true };
      }

      const order = await findOrderById(payment.orderId);
      const paymentStatus = String(event.data?.payment?.payment_status || "").toUpperCase();

      if (paymentStatus === "SUCCESS" && order) {
        await markOrderPaid(order, payment);
      } else if (["FAILED", "USER_DROPPED"].includes(paymentStatus) && payment.status !== "paid") {
        if (mongoEnabled) {
          await models.Payment.updateOne({ _id: payment._id, status: "pending" }, { $set: { status: "failed" } });
        } else if (payment.status === "pending") {
          payment.status = "failed";
        }
      }

      if (mongoEnabled) {
        await models.Payment.updateOne({ _id: payment._id }, { $addToSet: { processedWebhookEvents: eventId } });
      } else {
        payment.processedWebhookEvents.push(eventId);
      }
      return { received: true };
    },
  };
}

module.exports = { createPaymentService, verifyCashfreeSignature };
