const ApiError = require("../../utils/ApiError");
const models = require("../../models");

function toInventoryDto(inv, product, variant = null) {
  const available = inv?.availableQuantity ?? 0;
  const reserved = inv?.reservedQuantity ?? 0;
  const threshold = inv?.lowStockThreshold ?? 5;
  const stockStatus = available === 0 ? "out_of_stock" : available <= threshold ? "low_stock" : "in_stock";
  return {
    productId: product.id,
    variantId: variant ? String(variant.id || variant._id) : null,
    shopId: product.shopId,
    productName: product.name,
    productImage: product.images?.[0]?.url || "",
    sku: variant ? variant.sku : product.sku,
    variantName: variant ? variant.name : null,
    availableQuantity: available,
    reservedQuantity: reserved,
    lowStockThreshold: threshold,
    stockStatus,
    updatedAt: inv?.updatedAt || product.updatedAt,
  };
}

function createInventoryService({ mongoEnabled, storeService, productService }) {
  const memoryInventory = new Map();
  const memoryMovements = [];

  const invKey = (shopId, productId, variantId) => `${shopId}:${productId}:${variantId || "base"}`;

  async function requireSellerShop(ownerId) {
    const { hasShop, shop } = await storeService.getMyShop(ownerId);
    if (!hasShop || !shop) {
      throw new ApiError(403, "You must create a shop before managing inventory", "SHOP_REQUIRED");
    }
    return shop;
  }

  async function getShopInventoryRecords(shopId) {
    if (mongoEnabled) return models.Inventory.find({ shopId }).lean();
    return [...memoryInventory.values()].filter((r) => r.shopId === shopId);
  }

  return {
    _getMemoryStock: (shopId, productId, variantId) => memoryInventory.get(invKey(shopId, productId, variantId))?.availableQuantity ?? 0,
    async listInventory(ownerId, query = {}) {
      const shop = await requireSellerShop(ownerId);
      const { items: products } = await productService.listProducts(ownerId, { page: 1, limit: 200 });
      const records = await getShopInventoryRecords(shop.id);
      const recordMap = new Map(records.map((r) => [invKey(r.shopId, r.productId, r.variantId), r]));

      let rows = [];
      for (const p of products) {
        if (p.variants && p.variants.length > 0) {
          for (const v of p.variants) {
            const vid = String(v.id || v._id);
            rows.push(toInventoryDto(recordMap.get(invKey(shop.id, p.id, vid)), p, v));
          }
        } else {
          rows.push(toInventoryDto(recordMap.get(invKey(shop.id, p.id, null)), p, null));
        }
      }

      const search = String(query.search || "").trim().toLowerCase();
      const status = String(query.status || "").trim();
      if (search) {
        rows = rows.filter((r) =>
          r.productName.toLowerCase().includes(search) ||
          r.sku.toLowerCase().includes(search) ||
          (r.variantName || "").toLowerCase().includes(search),
        );
      }
      if (status) rows = rows.filter((r) => r.stockStatus === status);

      return { items: rows };
    },

    async getSummary(ownerId) {
      const { items } = await this.listInventory(ownerId);
      const totalProducts = items.length;
      const totalAvailableStock = items.reduce((sum, r) => sum + r.availableQuantity, 0);
      const lowStockProducts = items.filter((r) => r.stockStatus === "low_stock").length;
      const outOfStockProducts = items.filter((r) => r.stockStatus === "out_of_stock").length;
      return { totalProducts, totalAvailableStock, lowStockProducts, outOfStockProducts };
    },

    async getProductInventory(ownerId, productId) {
      const product = await productService.getProduct(ownerId, productId);
      const records = await getShopInventoryRecords(product.shopId);
      const recordMap = new Map(records.map((r) => [invKey(r.shopId, r.productId, r.variantId), r]));
      if (product.variants && product.variants.length > 0) {
        return product.variants.map((v) =>
          toInventoryDto(recordMap.get(invKey(product.shopId, product.id, String(v.id || v._id))), product, v),
        );
      }
      return [toInventoryDto(recordMap.get(invKey(product.shopId, product.id, null)), product, null)];
    },

    async adjustInventory(ownerId, productId, payload) {
      const product = await productService.getProduct(ownerId, productId);
      const variantId = payload.variantId || null;
      if (variantId) {
        const exists = (product.variants || []).some((v) => String(v.id || v._id) === String(variantId));
        if (!exists) throw new ApiError(404, "Variant not found on product", "VARIANT_NOT_FOUND");
      }

      const delta = payload.quantityChange;
      const movementType = delta > 0 ? "manual_addition" : "manual_reduction";

      if (mongoEnabled) {
        const filter = { shopId: product.shopId, productId: product.id, variantId };
        let existing = await models.Inventory.findOne(filter);
        if (!existing) {
          if (delta < 0) throw new ApiError(400, "Available stock cannot become negative", "NEGATIVE_STOCK");
          existing = await models.Inventory.create({
            ...filter,
            availableQuantity: 0,
            reservedQuantity: 0,
            lowStockThreshold: payload.lowStockThreshold ?? 5,
          });
        }

        const updateFilter = delta < 0
          ? { ...filter, availableQuantity: { $gte: Math.abs(delta) } }
          : filter;

        const updateOps = { $inc: { availableQuantity: delta } };
        if (payload.lowStockThreshold !== undefined) {
          updateOps.$set = { lowStockThreshold: payload.lowStockThreshold };
        }

        const updated = await models.Inventory.findOneAndUpdate(updateFilter, updateOps, { new: true });
        if (!updated) {
          throw new ApiError(400, "Available stock cannot become negative", "NEGATIVE_STOCK");
        }

        const newQty = updated.availableQuantity;
        const prevQty = newQty - delta;
        await models.InventoryMovement.create({
          shopId: product.shopId,
          productId: product.id,
          variantId,
          movementType: prevQty === 0 && delta > 0 ? "initial_stock" : movementType,
          quantityChange: delta,
          previousQuantity: prevQty,
          newQuantity: newQty,
          reason: payload.reason,
          referenceType: "manual",
          referenceId: "",
          performedBy: ownerId,
        });

        const variant = variantId ? product.variants.find((v) => String(v.id || v._id) === String(variantId)) : null;
        return toInventoryDto(updated, product, variant);
      }

      const key = invKey(product.shopId, product.id, variantId);
      const current = memoryInventory.get(key) || {
        shopId: product.shopId,
        productId: product.id,
        variantId,
        availableQuantity: 0,
        reservedQuantity: 0,
        lowStockThreshold: payload.lowStockThreshold ?? 5,
        updatedAt: new Date().toISOString(),
      };
      const prevQty = current.availableQuantity;
      const newQty = prevQty + delta;
      if (newQty < 0) {
        throw new ApiError(400, "Available stock cannot become negative", "NEGATIVE_STOCK");
      }
      const next = {
        ...current,
        availableQuantity: newQty,
        lowStockThreshold: payload.lowStockThreshold ?? current.lowStockThreshold,
        updatedAt: new Date().toISOString(),
      };
      memoryInventory.set(key, next);
      memoryMovements.unshift({
        id: `mov_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        shopId: product.shopId,
        productId: product.id,
        variantId,
        movementType: prevQty === 0 && delta > 0 ? "initial_stock" : movementType,
        quantityChange: delta,
        previousQuantity: prevQty,
        newQuantity: newQty,
        reason: payload.reason,
        performedBy: ownerId,
        createdAt: new Date().toISOString(),
      });

      const variant = variantId ? product.variants.find((v) => String(v.id || v._id) === String(variantId)) : null;
      return toInventoryDto(next, product, variant);
    },

    async getHistory(ownerId, productId) {
      const product = await productService.getProduct(ownerId, productId);
      if (mongoEnabled) {
        const items = await models.InventoryMovement.find({
          shopId: product.shopId,
          productId: product.id,
        }).sort({ createdAt: -1 }).limit(100).lean();
        return { items };
      }
      return {
        items: memoryMovements.filter((m) => m.shopId === product.shopId && m.productId === product.id),
      };
    },

    async reserveOrderItems(shopId, items, actorId, orderId = "") {
      const reserved = [];
      try {
        for (const item of items) {
          const qty = Number(item.quantity);
          const variantId = item.variantId || null;
          if (mongoEnabled) {
            const updated = await models.Inventory.findOneAndUpdate(
              { shopId, productId: item.productId, variantId, availableQuantity: { $gte: qty } },
              { $inc: { availableQuantity: -qty, reservedQuantity: qty } },
              { new: true },
            );
            if (!updated) throw new ApiError(409, `Insufficient stock for ${item.productName || item.sku}`, "INSUFFICIENT_STOCK");
            await models.InventoryMovement.create({
              shopId,
              productId: item.productId,
              variantId,
              movementType: "reservation",
              quantityChange: -qty,
              previousQuantity: updated.availableQuantity + qty,
              newQuantity: updated.availableQuantity,
              reason: "Order reservation",
              referenceType: "order",
              referenceId: String(orderId),
              performedBy: actorId,
            });
          } else {
            const key = invKey(shopId, item.productId, variantId);
            const cur = memoryInventory.get(key);
            if (!cur || cur.availableQuantity < qty) {
              throw new ApiError(409, `Insufficient stock for ${item.productName || item.sku}`, "INSUFFICIENT_STOCK");
            }
            const prevQty = cur.availableQuantity;
            cur.availableQuantity -= qty;
            cur.reservedQuantity += qty;
            cur.updatedAt = new Date().toISOString();
            memoryMovements.unshift({
              id: `mov_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
              shopId,
              productId: item.productId,
              variantId,
              movementType: "reservation",
              quantityChange: -qty,
              previousQuantity: prevQty,
              newQuantity: cur.availableQuantity,
              reason: "Order reservation",
              referenceType: "order",
              referenceId: String(orderId),
              performedBy: actorId,
              createdAt: new Date().toISOString(),
            });
          }
          reserved.push(item);
        }
      } catch (error) {
        if (reserved.length > 0) {
          await this.releaseReservedOrderItems(shopId, reserved, actorId, orderId).catch(() => {});
        }
        throw error;
      }
    },

    async deductReservedOrderItems(shopId, items, actorId, orderId = "") {
      for (const item of items) {
        const qty = Number(item.quantity);
        const variantId = item.variantId || null;
        if (mongoEnabled) {
          const updated = await models.Inventory.findOneAndUpdate(
            { shopId, productId: item.productId, variantId, reservedQuantity: { $gte: qty } },
            { $inc: { reservedQuantity: -qty } },
            { new: true },
          );
          if (!updated) throw new ApiError(409, "Reserved stock mismatch during deduction", "STOCK_DEDUCTION_FAILED");
          await models.InventoryMovement.create({
            shopId,
            productId: item.productId,
            variantId,
            movementType: "order_deduction",
            quantityChange: 0,
            previousQuantity: updated.availableQuantity,
            newQuantity: updated.availableQuantity,
            reason: "Order shipped",
            referenceType: "order",
            referenceId: String(orderId),
            performedBy: actorId,
          });
        } else {
          const cur = memoryInventory.get(invKey(shopId, item.productId, variantId));
          if (!cur || cur.reservedQuantity < qty) {
            throw new ApiError(409, "Reserved stock mismatch during deduction", "STOCK_DEDUCTION_FAILED");
          }
          cur.reservedQuantity -= qty;
          cur.updatedAt = new Date().toISOString();
          memoryMovements.unshift({
            id: `mov_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            shopId,
            productId: item.productId,
            variantId,
            movementType: "order_deduction",
            quantityChange: 0,
            previousQuantity: cur.availableQuantity,
            newQuantity: cur.availableQuantity,
            reason: "Order shipped",
            referenceType: "order",
            referenceId: String(orderId),
            performedBy: actorId,
            createdAt: new Date().toISOString(),
          });
        }
      }
    },

    async releaseReservedOrderItems(shopId, items, actorId, orderId = "") {
      for (const item of items) {
        const qty = Number(item.quantity);
        const variantId = item.variantId || null;
        if (mongoEnabled) {
          const updated = await models.Inventory.findOneAndUpdate(
            { shopId, productId: item.productId, variantId, reservedQuantity: { $gte: qty } },
            { $inc: { availableQuantity: qty, reservedQuantity: -qty } },
            { new: true },
          );
          if (!updated) throw new ApiError(409, "Reserved stock mismatch during release", "STOCK_RELEASE_FAILED");
          await models.InventoryMovement.create({
            shopId,
            productId: item.productId,
            variantId,
            movementType: "reservation_release",
            quantityChange: qty,
            previousQuantity: updated.availableQuantity - qty,
            newQuantity: updated.availableQuantity,
            reason: "Order cancelled",
            referenceType: "order",
            referenceId: String(orderId),
            performedBy: actorId,
          });
        } else {
          const cur = memoryInventory.get(invKey(shopId, item.productId, variantId));
          if (!cur || cur.reservedQuantity < qty) {
            throw new ApiError(409, "Reserved stock mismatch during release", "STOCK_RELEASE_FAILED");
          }
          const prevQty = cur.availableQuantity;
          cur.availableQuantity += qty;
          cur.reservedQuantity -= qty;
          cur.updatedAt = new Date().toISOString();
          memoryMovements.unshift({
            id: `mov_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            shopId,
            productId: item.productId,
            variantId,
            movementType: "reservation_release",
            quantityChange: qty,
            previousQuantity: prevQty,
            newQuantity: cur.availableQuantity,
            reason: "Order cancelled",
            referenceType: "order",
            referenceId: String(orderId),
            performedBy: actorId,
            createdAt: new Date().toISOString(),
          });
        }
      }
    },

    async restockReturnedOrderItems(shopId, items, actorId, orderId = "") {
      for (const item of items) {
        const qty = Number(item.quantity);
        const variantId = item.variantId || null;
        if (mongoEnabled) {
          const updated = await models.Inventory.findOneAndUpdate(
            { shopId, productId: item.productId, variantId },
            { $inc: { availableQuantity: qty } },
            { new: true },
          );
          if (!updated) throw new ApiError(404, "Inventory record not found for restock", "INVENTORY_NOT_FOUND");
          await models.InventoryMovement.create({
            shopId,
            productId: item.productId,
            variantId,
            movementType: "return_restock",
            quantityChange: qty,
            previousQuantity: updated.availableQuantity - qty,
            newQuantity: updated.availableQuantity,
            reason: "Order returned",
            referenceType: "order",
            referenceId: String(orderId),
            performedBy: actorId,
          });
        } else {
          const cur = memoryInventory.get(invKey(shopId, item.productId, variantId));
          if (!cur) throw new ApiError(404, "Inventory record not found for restock", "INVENTORY_NOT_FOUND");
          const prevQty = cur.availableQuantity;
          cur.availableQuantity += qty;
          cur.updatedAt = new Date().toISOString();
          memoryMovements.unshift({
            id: `mov_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            shopId,
            productId: item.productId,
            variantId,
            movementType: "return_restock",
            quantityChange: qty,
            previousQuantity: prevQty,
            newQuantity: cur.availableQuantity,
            reason: "Order returned",
            referenceType: "order",
            referenceId: String(orderId),
            performedBy: actorId,
            createdAt: new Date().toISOString(),
          });
        }
      }
    },
  };
}

module.exports = { createInventoryService };
