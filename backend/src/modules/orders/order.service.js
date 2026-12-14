const ApiError = require("../../utils/ApiError");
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

function createOrderService({ mongoEnabled, storeService, invoiceService, inventoryService, cartService, addressService }) {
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
      return toOrderDto(order);
    },

    async getOrderHistory(ownerId, orderId) {
      const order = await this.getSellerOrder(ownerId, orderId);
      return { items: order.statusHistory || [] };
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

      const order = await this.createOrderInternal({
        shopId: cart.shopId,
        customerId: String(customerId),
        idempotencyKey: idempotencyKey || null,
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

      await cartService.clearCart(customerId, shopId);
      return order;
    },
  };
}

module.exports = { createOrderService };
