const ApiError = require("../../utils/ApiError");
const models = require("../../models");

function createCartService({ mongoEnabled, storeService, productService, inventoryService }) {
  const memoryCarts = new Map();
  const cartKey = (customerId, shopId) => `${customerId}:${shopId}`;

  async function requirePublishedShop(shopId) {
    if (mongoEnabled) {
      if (!models.Shop.db?.base?.Types?.ObjectId?.isValid(shopId)) {
        throw new ApiError(404, "Shop not found", "SHOP_NOT_FOUND");
      }
      const shop = await models.Shop.findById(shopId).lean();
      if (!shop || shop.status !== "published") {
        throw new ApiError(404, "Published shop not found", "SHOP_NOT_FOUND");
      }
      return { id: String(shop._id), name: shop.name, slug: shop.slug };
    }
    if (storeService?._getMemoryShopById) {
      const shop = storeService._getMemoryShopById(shopId);
      if (!shop || shop.status !== "published") {
        throw new ApiError(404, "Published shop not found", "SHOP_NOT_FOUND");
      }
      return shop;
    }
    return { id: String(shopId) };
  }

  async function getLiveProductAndStock(shopId, productId, variantId) {
    let product = null;
    try {
      product = await productService.getPublicProduct(productId);
    } catch {
      return { available: false, reason: "Product is unavailable", unitPrice: 0, availableQuantity: 0 };
    }
    if (String(product.shopId) !== String(shopId)) {
      throw new ApiError(400, "Product does not belong to this shop", "CROSS_SHOP_ITEM");
    }

    let variant = null;
    if (variantId) {
      variant = (product.variants || []).find((v) => String(v.id) === String(variantId));
      if (!variant) {
        return { available: false, reason: "Selected variant is unavailable", unitPrice: 0, availableQuantity: 0 };
      }
    }

    const unitPrice = variant?.priceOverride != null ? Number(variant.priceOverride) : Number(product.basePrice);
    let availableQuantity = 0;
    if (mongoEnabled) {
      const inv = await models.Inventory.findOne({ shopId: String(shopId), productId: String(productId), variantId: variantId || null }).lean();
      availableQuantity = inv?.availableQuantity ?? 0;
    } else if (inventoryService?._getMemoryStock) {
      availableQuantity = inventoryService._getMemoryStock(String(shopId), String(productId), variantId || null);
    }

    return {
      available: availableQuantity > 0,
      product,
      variant,
      unitPrice,
      availableQuantity,
    };
  }

  async function findOrCreateCart(customerId, shopId) {
    if (mongoEnabled) {
      let cart = await models.Cart.findOne({ customerId: String(customerId), shopId: String(shopId) });
      if (!cart) {
        cart = await models.Cart.create({ customerId: String(customerId), shopId: String(shopId), items: [] });
      }
      return cart;
    }
    const key = cartKey(customerId, shopId);
    let cart = memoryCarts.get(key);
    if (!cart) {
      cart = { id: `cart_${Date.now()}`, customerId: String(customerId), shopId: String(shopId), items: [] };
      memoryCarts.set(key, cart);
    }
    return cart;
  }

  async function buildCartResponse(cart) {
    const enrichedItems = [];
    let subtotal = 0;
    let totalItems = 0;
    let hasUnavailableItems = false;

    for (const item of cart.items || []) {
      const info = await getLiveProductAndStock(cart.shopId, item.productId, item.variantId);
      const isValid = info.available && item.quantity <= info.availableQuantity;
      if (!isValid) hasUnavailableItems = true;
      const lineTotal = info.product ? Number((info.unitPrice * item.quantity).toFixed(2)) : 0;
      if (isValid) subtotal += lineTotal;
      totalItems += item.quantity;

      enrichedItems.push({
        id: String(item._id || item.id),
        productId: String(item.productId),
        variantId: item.variantId ? String(item.variantId) : null,
        productName: info.product?.name || "Unavailable product",
        variantName: info.variant?.name || null,
        sku: info.variant?.sku || info.product?.sku || "",
        imageUrl: info.product?.images?.[0]?.url || "",
        unitPrice: info.unitPrice,
        quantity: item.quantity,
        lineTotal,
        availableQuantity: info.availableQuantity,
        isAvailable: isValid,
      });
    }

    return {
      id: String(cart._id || cart.id),
      customerId: String(cart.customerId),
      shopId: String(cart.shopId),
      items: enrichedItems,
      totalItems,
      subtotal: Number(subtotal.toFixed(2)),
      hasUnavailableItems,
    };
  }

  return {
    async getCart(customerId, shopId) {
      await requirePublishedShop(shopId);
      const cart = await findOrCreateCart(customerId, shopId);
      return buildCartResponse(cart);
    },

    async addItem(customerId, shopId, payload) {
      await requirePublishedShop(shopId);
      const info = await getLiveProductAndStock(shopId, payload.productId, payload.variantId);
      if (!info.product) throw new ApiError(404, "Product is unavailable", "PRODUCT_UNAVAILABLE");

      const cart = await findOrCreateCart(customerId, shopId);
      const existing = cart.items.find(
        (i) => String(i.productId) === String(payload.productId) && (i.variantId || null) === (payload.variantId || null),
      );
      const desiredQty = (existing ? existing.quantity : 0) + payload.quantity;
      if (desiredQty > info.availableQuantity) {
        throw new ApiError(409, `Only ${info.availableQuantity} available in stock`, "INSUFFICIENT_STOCK");
      }

      if (existing) {
        existing.quantity = desiredQty;
      } else {
        cart.items.push({
          id: `ci_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          productId: payload.productId,
          variantId: payload.variantId || null,
          quantity: payload.quantity,
        });
      }

      if (mongoEnabled) await cart.save();
      return buildCartResponse(cart);
    },

    async updateItem(customerId, shopId, itemId, payload) {
      await requirePublishedShop(shopId);
      const cart = await findOrCreateCart(customerId, shopId);
      const item = cart.items.find((i) => String(i._id || i.id) === String(itemId));
      if (!item) throw new ApiError(404, "Cart item not found", "CART_ITEM_NOT_FOUND");

      const info = await getLiveProductAndStock(shopId, item.productId, item.variantId);
      if (!info.product) throw new ApiError(404, "Product is unavailable", "PRODUCT_UNAVAILABLE");
      if (payload.quantity > info.availableQuantity) {
        throw new ApiError(409, `Only ${info.availableQuantity} available in stock`, "INSUFFICIENT_STOCK");
      }

      item.quantity = payload.quantity;
      if (mongoEnabled) await cart.save();
      return buildCartResponse(cart);
    },

    async removeItem(customerId, shopId, itemId) {
      await requirePublishedShop(shopId);
      const cart = await findOrCreateCart(customerId, shopId);
      const before = cart.items.length;
      cart.items = cart.items.filter((i) => String(i._id || i.id) !== String(itemId));
      if (cart.items.length === before) throw new ApiError(404, "Cart item not found", "CART_ITEM_NOT_FOUND");
      if (mongoEnabled) await cart.save();
      return buildCartResponse(cart);
    },

    async clearCart(customerId, shopId) {
      await requirePublishedShop(shopId);
      const cart = await findOrCreateCart(customerId, shopId);
      cart.items = [];
      if (mongoEnabled) await cart.save();
      return buildCartResponse(cart);
    },
  };
}

module.exports = { createCartService };
