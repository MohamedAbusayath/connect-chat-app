const ApiError = require("../../utils/ApiError");
const { config } = require("../../config/env");
const { recordOutboxEvent } = require("../../messaging/outbox.helper");
const models = require("../../models");

const ALLOWED_TRANSITIONS = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: ["returned"],
  cancelled: [],
  returned: [],
};

function toOrderDto(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === "function" ? doc.toObject() : doc;
  return {
    id: String(plain._id || plain.id),
    shopId: String(plain.shopId),
    customerId: String(plain.customerId),
    conversationId: plain.conversationId ? String(plain.conversationId) : null,
    orderNumber: plain.orderNumber,
    items: plain.items || [],
    subtotal: plain.subtotal,
    discount: plain.discount || 0,
    tax: plain.tax || 0,
    shippingFee: plain.shippingFee || 0,
    totalAmount: plain.totalAmount,
    paymentMethod: plain.paymentMethod,
    paymentStatus: plain.paymentStatus,
    orderStatus: plain.orderStatus,
    stockState: plain.stockState,
    shippingAddress: plain.shippingAddress || {},
    tracking: plain.tracking || {},
    statusHistory: plain.statusHistory || [],
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  };
}

function createOrderService({ mongoEnabled, storeService, invoiceService, inventoryService, cartService, addressService, conversationService, messageService }) {
  const memoryOrders = new Map();

  async function requireSellerShop(ownerId) {
    const { hasShop, shop } = await storeService.getMyShop(ownerId);
    if (!hasShop || !shop) {
      throw new ApiError(403, "You must create a shop before managing orders", "SHOP_REQUIRED");
    }
    return shop;
  }

  async function findById(orderId) {
    if (mongoEnabled) {
      if (!models.Order.db?.base?.Types?.ObjectId?.isValid(orderId)) return null;
      return models.Order.findById(orderId);
    }
    return memoryOrders.get(String(orderId)) || null;
  }

  return {
    ALLOWED_TRANSITIONS,
    _getMemoryOrder: (id) => memoryOrders.get(String(id)) || null,

    // Internal/Module 3 boundary for creating an order with snapshots
    async createOrderInternal(payload) {
      if (payload.idempotencyKey) {
        if (mongoEnabled) {
          const existing = await models.Order.findOne({ idempotencyKey: payload.idempotencyKey });
          if (existing) return toOrderDto(existing);
        } else {
          for (const o of memoryOrders.values()) {
            if (o.idempotencyKey === payload.idempotencyKey) return toOrderDto(o);
          }
        }
      }

      const orderNumber = payload.orderNumber || `ORD-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      if (inventoryService && Array.isArray(payload.items) && payload.items.length > 0) {
        await inventoryService.reserveOrderItems(String(payload.shopId), payload.items, payload.customerId, orderNumber);
      }
      const historyEntry = {
        previousStatus: null,
        newStatus: "pending",
        actorId: payload.customerId,
        reason: "Order placed",
        createdAt: new Date(),
      };

      if (mongoEnabled) {
        const created = await models.Order.create({
          ...payload,
          orderNumber,
          orderStatus: "pending",
          paymentStatus: "pending",
          stockState: "reserved",
          statusHistory: [historyEntry],
        });
        return toOrderDto(created);
      }

      const id = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const now = new Date().toISOString();
      const created = {
        id,
        ...payload,
        orderNumber,
        orderStatus: "pending",
        paymentStatus: "pending",
        stockState: "reserved",
        tracking: payload.tracking || {},
        statusHistory: [historyEntry],
        createdAt: now,
        updatedAt: now,
      };
      memoryOrders.set(id, created);
      return toOrderDto(created);
    },

    async listCustomerOrders(customerId, query = {}) {
      const page = Math.max(1, Number(query.page) || 1);
      const limit = Math.min(50, Math.max(1, Number(query.limit) || 20));
      const cid = String(customerId);

      if (mongoEnabled) {
        const filter = { customerId: cid };
        const [items, total] = await Promise.all([
          models.Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
          models.Order.countDocuments(filter),
        ]);
        const shopIds = [...new Set(items.map((o) => String(o.shopId)))];
        const shops = shopIds.length > 0 ? await models.Shop.find({ _id: { $in: shopIds } }).lean() : [];
        const shopMap = new Map(shops.map((s) => [String(s._id), s.name]));
        return {
          items: items.map((o) => ({ ...toOrderDto(o), shopName: shopMap.get(String(o.shopId)) || "Store" })),
          pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
        };
      }

      const items = [...memoryOrders.values()]
        .filter((o) => String(o.customerId) === cid)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      const total = items.length;
      const paged = items.slice((page - 1) * limit, page * limit);
      return {
        items: paged.map((o) => {
          const shop = storeService?._getMemoryShopById?.(o.shopId);
          return { ...toOrderDto(o), shopName: shop?.name || "Store" };
        }),
        pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
      };
    },

    async listSellerOrders(ownerId, query = {}) {
      const shop = await requireSellerShop(ownerId);
      const page = Math.max(1, Number(query.page) || 1);
      const limit = Math.min(50, Math.max(1, Number(query.limit) || 12));
      const search = String(query.search || "").trim().toLowerCase();
      const status = String(query.status || "").trim();
      const paymentStatus = String(query.paymentStatus || "").trim();

      if (mongoEnabled) {
        const filter = { shopId: shop.id };
        if (status) filter.orderStatus = status;
        if (paymentStatus) filter.paymentStatus = paymentStatus;
        if (search) {
          filter.$or = [
            { orderNumber: { $regex: search, $options: "i" } },
            { customerId: { $regex: search, $options: "i" } },
          ];
        }
        const [items, total] = await Promise.all([
          models.Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
          models.Order.countDocuments(filter),
        ]);
        return {
          items: items.map(toOrderDto),
          pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
        };
      }

      let items = [...memoryOrders.values()].filter((o) => o.shopId === shop.id);
      if (status) items = items.filter((o) => o.orderStatus === status);
      if (paymentStatus) items = items.filter((o) => o.paymentStatus === paymentStatus);
      if (search) {
        items = items.filter((o) =>
          o.orderNumber.toLowerCase().includes(search) ||
          o.customerId.toLowerCase().includes(search),
        );
      }
      const total = items.length;
      const paged = items.slice((page - 1) * limit, page * limit);
      return {
        items: paged.map(toOrderDto),
        pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
      };
    },

    async getSellerOrder(ownerId, orderId) {
      const shop = await requireSellerShop(ownerId);
      const order = await findById(orderId);
      if (!order) throw new ApiError(404, "Order not found", "ORDER_NOT_FOUND");
      if (String(order.shopId) !== String(shop.id)) {
        throw new ApiError(403, "You are not authorized to access this order", "FORBIDDEN");
      }
      return toOrderDto(order);
    },

    async updateOrderStatus(ownerId, orderId, payload) {
      const shop = await requireSellerShop(ownerId);
      const order = await findById(orderId);
      if (!order) throw new ApiError(404, "Order not found", "ORDER_NOT_FOUND");
      if (String(order.shopId) !== String(shop.id)) {
        throw new ApiError(403, "You are not authorized to modify this order", "FORBIDDEN");
      }

      const currentStatus = order.orderStatus;
      const nextStatus = payload.status;
      const allowed = ALLOWED_TRANSITIONS[currentStatus] || [];
      if (!allowed.includes(nextStatus)) {
        throw new ApiError(400, `Cannot transition order from ${currentStatus} to ${nextStatus}`, "INVALID_TRANSITION");
      }

      // Guard stockState transitions so stock is never deducted or released twice
      let nextStockState = order.stockState;
      const items = order.items || [];
      if (nextStatus === "shipped" && order.stockState === "reserved") {
        if (inventoryService && items.length > 0) {
          await inventoryService.deductReservedOrderItems(String(order.shopId), items, ownerId, String(order._id || order.id));
        }
        nextStockState = "deducted";
      } else if (nextStatus === "cancelled" && order.stockState === "reserved") {
        if (inventoryService && items.length > 0) {
          await inventoryService.releaseReservedOrderItems(String(order.shopId), items, ownerId, String(order._id || order.id));
        }
        nextStockState = "released";
      } else if (nextStatus === "returned" && order.stockState === "deducted") {
        if (inventoryService && items.length > 0) {
          await inventoryService.restockReturnedOrderItems(String(order.shopId), items, ownerId, String(order._id || order.id));
        }
        nextStockState = "restocked";
      }

      const historyEntry = {
        previousStatus: currentStatus,
        newStatus: nextStatus,
        actorId: ownerId,
        reason: payload.reason || "",
        createdAt: new Date(),
      };

      if (mongoEnabled) {
        order.orderStatus = nextStatus;
        order.stockState = nextStockState;
        if (payload.tracking) order.tracking = { ...order.tracking, ...payload.tracking };
        order.statusHistory.push(historyEntry);
        await order.save();
        if (nextStatus === "confirmed" && invoiceService) {
          invoiceService.generateForOrder(order, shop).catch(() => {});
        }
        if (order.conversationId && messageService?.createOrderEventMessage) {
          messageService.createOrderEventMessage({
            conversationId: order.conversationId,
            senderId: String(ownerId),
            order,
            eventType: `order_${nextStatus}`,
            eventKey: `order:${String(order._id || order.id)}:order_${nextStatus}`,
          }).catch(() => {});
        }
        return toOrderDto(order);
      }

      order.orderStatus = nextStatus;
      order.stockState = nextStockState;
      if (payload.tracking) order.tracking = { ...order.tracking, ...payload.tracking };
      order.statusHistory.push(historyEntry);
      order.updatedAt = new Date().toISOString();
      if (nextStatus === "confirmed" && invoiceService) {
        invoiceService.generateForOrder(order, shop).catch(() => {});
      }
      if (order.conversationId && messageService?.createOrderEventMessage) {
        messageService.createOrderEventMessage({
          conversationId: order.conversationId,
          senderId: String(ownerId),
          order,
          eventType: `order_${nextStatus}`,
          eventKey: `order:${String(order._id || order.id)}:order_${nextStatus}`,
        }).catch(() => {});
      }
      return toOrderDto(order);
    },

    async getOrderHistory(ownerId, orderId) {
      const order = await this.getSellerOrder(ownerId, orderId);
      return { items: order.statusHistory || [] };
    },

    async getCustomerOrderTracking(customerId, orderId) {
      const order = await findById(orderId);
      if (!order) throw new ApiError(404, "Order not found", "ORDER_NOT_FOUND");
      if (String(order.customerId) !== String(customerId)) {
        throw new ApiError(403, "You are not authorized to track this order", "FORBIDDEN");
      }
      return {
        id: String(order._id || order.id),
        orderNumber: order.orderNumber,
        orderStatus: order.orderStatus,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        tracking: order.tracking || {},
        statusHistory: order.statusHistory || [],
        items: (order.items || []).map((i) => ({
          productName: i.productName,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          lineTotal: i.lineTotal,
        })),
        totalAmount: order.totalAmount,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
      };
    },

    async getCheckoutSummary(customerId, shopId) {
      if (!cartService) throw new ApiError(500, "Cart service unavailable");
      const cart = await cartService.getCart(customerId, shopId);
      const unavailableItems = cart.items.filter((i) => !i.isAvailable);
      return {
        shopId: cart.shopId,
        items: cart.items,
        subtotal: cart.subtotal,
        shippingFee: 0,
        tax: 0,
        totalAmount: cart.subtotal,
        hasUnavailableItems: cart.hasUnavailableItems,
        unavailableItems,
      };
    },

    async checkoutOrder(customerId, { shopId, addressId, paymentMethod, idempotencyKey }) {
      if (!cartService || !addressService) throw new ApiError(500, "Checkout dependencies unavailable");

      const address = await addressService.getAddressForCustomer(customerId, addressId);
      const cart = await cartService.getCart(customerId, shopId);
      if (!cart.items.length) {
        throw new ApiError(400, "Your cart is empty", "EMPTY_CART");
      }
      if (cart.hasUnavailableItems) {
        throw new ApiError(409, "Some items in your cart are unavailable or exceed stock", "CART_INVALID");
      }

      const orderItems = cart.items.map((i) => ({
        productId: i.productId,
        variantId: i.variantId,
        productName: i.productName,
        sku: i.sku,
        selectedAttributes: {},
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        lineTotal: i.lineTotal,
        imageUrl: i.imageUrl,
      }));

      let conversationId = null;
      let sellerId = null;
      if (storeService) {
        const shop = mongoEnabled
          ? await models.Shop.findById(cart.shopId).lean()
          : storeService._getMemoryShopById?.(cart.shopId);
        if (shop?.ownerId) {
          sellerId = String(shop.ownerId);
        }
        if (conversationService && sellerId && sellerId !== String(customerId)) {
          const conv = await conversationService.createOrFindDirect(String(customerId), sellerId).catch(() => null);
          if (conv?.id || conv?._id) conversationId = String(conv.id || conv._id);
        }
      }
      
      const order = await this.createOrderInternal({
        shopId: cart.shopId,
        customerId: String(customerId),
        conversationId,
        ...(idempotencyKey ? { idempotencyKey } : {}),
        items: orderItems,
        subtotal: cart.subtotal,
        discount: 0,
        tax: 0,
        shippingFee: 0,
        totalAmount: cart.subtotal,
        paymentMethod,
        shippingAddress: {
          fullName: address.fullName,
          phone: address.phone,
          addressLine: [address.addressLine1, address.addressLine2].filter(Boolean).join(", "),
          city: address.city,
          postalCode: address.postalCode,
        },
      });

      if (mongoEnabled && config.rabbitmqEnabled) {
        try {
          await recordOutboxEvent({
            eventType: "order.placed",
            eventId: `order:${order.id}:order.placed`,
            payload: {
              orderId: String(order.id),
              orderNumber: order.orderNumber,
              shopId: String(order.shopId),
              customerId: String(order.customerId),
              ...(sellerId ? { sellerId } : {}),
              ...(conversationId ? { conversationId } : {}),
            },
          });
        } catch (outboxError) {
          if (!(idempotencyKey && outboxError?.code === 11000)) {
            throw outboxError;
          }
        }
      }

      await cartService.clearCart(customerId, shopId);
      if (!config.rabbitmqEnabled && conversationId && messageService?.createOrderEventMessage) {
        messageService.createOrderEventMessage({
          conversationId,
          senderId: String(customerId),
          order,
          eventType: "order_placed",
          eventKey: `order:${order.id}:order_placed`,
        }).catch(() => {});
      }
      return order;
    },

    async cancelExpiredOrderInternal(orderId, reason = "Payment session expired") {
      const order = await findById(orderId);
      if (!order) return null;
      if (order.paymentMethod !== "online" || order.paymentStatus === "paid") return toOrderDto(order);
      if (order.orderStatus === "cancelled" || order.stockState !== "reserved") return toOrderDto(order);

      const items = order.items || [];
      if (inventoryService && items.length > 0) {
        await inventoryService.releaseReservedOrderItems(String(order.shopId), items, "system", String(order._id || order.id));
      }

      const historyEntry = {
        previousStatus: order.orderStatus,
        newStatus: "cancelled",
        actorId: "system",
        reason,
        createdAt: new Date(),
      };

      if (mongoEnabled) {
        order.orderStatus = "cancelled";
        order.stockState = "released";
        order.statusHistory.push(historyEntry);
        await order.save();
        return toOrderDto(order);
      }

      order.orderStatus = "cancelled";
      order.stockState = "released";
      order.statusHistory.push(historyEntry);
      order.updatedAt = new Date().toISOString();
      return toOrderDto(order);
    },
  };
}

module.exports = { createOrderService };
