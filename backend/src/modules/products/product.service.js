const ApiError = require("../../utils/ApiError");
const models = require("../../models");

function toProductDto(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === "function" ? doc.toObject() : doc;
  return {
    id: String(plain._id || plain.id),
    shopId: String(plain.shopId),
    name: plain.name,
    description: plain.description,
    category: plain.category,
    brand: plain.brand || "",
    sku: plain.sku,
    basePrice: plain.basePrice,
    compareAtPrice: plain.compareAtPrice ?? null,
    images: plain.images || [],
    variants: (plain.variants || []).map((v) => ({
      id: v._id ? String(v._id) : v.id,
      name: v.name,
      sku: v.sku,
      priceOverride: v.priceOverride ?? null,
      attributes: v.attributes || { size: "", colour: "", weight: "" },
      imageUrl: v.imageUrl || "",
    })),
    status: plain.status,
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  };
}

function collectSkus(payload) {
  const skus = [];
  if (payload.sku) skus.push(String(payload.sku).trim().toUpperCase());
  if (Array.isArray(payload.variants)) {
    for (const v of payload.variants) {
      if (v.sku) skus.push(String(v.sku).trim().toUpperCase());
    }
  }
  return skus;
}

function assertUniqueSkusWithinPayload(payload) {
  const skus = collectSkus(payload);
  const seen = new Set();
  for (const sku of skus) {
    if (seen.has(sku)) {
      throw new ApiError(409, `Duplicate SKU "${sku}" within product`, "DUPLICATE_SKU");
    }
    seen.add(sku);
  }
  return skus;
}

function createProductService({ mongoEnabled, storeService }) {
  const memoryProducts = new Map();

  async function requireSellerShop(ownerId) {
    const { hasShop, shop } = await storeService.getMyShop(ownerId);
    if (!hasShop || !shop) {
      throw new ApiError(403, "You must create a shop before managing products", "SHOP_REQUIRED");
    }
    return shop;
  }

  async function findById(productId) {
    if (mongoEnabled) {
      if (!models.Product.db?.base?.Types?.ObjectId?.isValid(productId)) return null;
      return models.Product.findById(productId);
    }
    return memoryProducts.get(String(productId)) || null;
  }

  async function assertNoSkuConflictInShop(shopId, skus, excludeProductId = null) {
    if (skus.length === 0) return;
    if (mongoEnabled) {
      const query = {
        shopId,
        $or: [{ sku: { $in: skus } }, { "variants.sku": { $in: skus } }],
      };
      if (excludeProductId) query._id = { $ne: excludeProductId };
      const conflict = await models.Product.findOne(query).lean();
      if (conflict) throw new ApiError(409, "SKU already exists in your shop", "DUPLICATE_SKU");
      return;
    }

    for (const p of memoryProducts.values()) {
      if (p.shopId !== shopId) continue;
      if (excludeProductId && p.id === excludeProductId) continue;
      const existingSkus = collectSkus(p);
      if (skus.some((s) => existingSkus.includes(s))) {
        throw new ApiError(409, "SKU already exists in your shop", "DUPLICATE_SKU");
      }
    }
  }

  return {
    async listProducts(ownerId, query = {}) {
      const shop = await requireSellerShop(ownerId);
      const page = Math.max(1, Number(query.page) || 1);
      const limit = Math.min(50, Math.max(1, Number(query.limit) || 12));
      const search = String(query.search || "").trim().toLowerCase();
      const category = String(query.category || "").trim();
      const status = String(query.status || "").trim();
      const sortField = ["createdAt", "name", "basePrice"].includes(query.sortBy) ? query.sortBy : "createdAt";
      const sortOrder = query.sortOrder === "asc" ? 1 : -1;

      if (mongoEnabled) {
        const filter = { shopId: shop.id };
        if (category) filter.category = category;
        if (status) filter.status = status;
        if (search) {
          filter.$or = [
            { name: { $regex: search, $options: "i" } },
            { sku: { $regex: search, $options: "i" } },
            { brand: { $regex: search, $options: "i" } },
          ];
        }
        const [items, total] = await Promise.all([
          models.Product.find(filter)
            .sort({ [sortField]: sortOrder })
            .skip((page - 1) * limit)
            .limit(limit),
          models.Product.countDocuments(filter),
        ]);
        return {
          items: items.map(toProductDto),
          pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
        };
      }

      let items = [...memoryProducts.values()].filter((p) => p.shopId === shop.id);
      if (category) items = items.filter((p) => p.category === category);
      if (status) items = items.filter((p) => p.status === status);
      if (search) {
        items = items.filter((p) =>
          p.name.toLowerCase().includes(search) ||
          p.sku.toLowerCase().includes(search) ||
          (p.brand || "").toLowerCase().includes(search),
        );
      }
      items.sort((a, b) => {
        const av = a[sortField];
        const bv = b[sortField];
        if (av === bv) return 0;
        return (av > bv ? 1 : -1) * sortOrder;
      });
      const total = items.length;
      const paged = items.slice((page - 1) * limit, page * limit);
      return {
        items: paged.map(toProductDto),
        pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
      };
    },

    async createProduct(ownerId, payload) {
      const shop = await requireSellerShop(ownerId);
      const normalized = {
        ...payload,
        sku: String(payload.sku).trim().toUpperCase(),
        variants: (payload.variants || []).map((v) => ({
          ...v,
          sku: String(v.sku).trim().toUpperCase(),
        })),
      };
      const skus = assertUniqueSkusWithinPayload(normalized);
      await assertNoSkuConflictInShop(shop.id, skus);

      if (mongoEnabled) {
        try {
          const created = await models.Product.create({ ...normalized, shopId: shop.id });
          return toProductDto(created);
        } catch (error) {
          if (error?.code === 11000) {
            throw new ApiError(409, "SKU already exists in your shop", "DUPLICATE_SKU");
          }
          throw error;
        }
      }

      const id = `prod_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const now = new Date().toISOString();
      const created = { id, shopId: shop.id, ...normalized, createdAt: now, updatedAt: now };
      memoryProducts.set(id, created);
      return toProductDto(created);
    },

    async getProduct(ownerId, productId) {
      const shop = await requireSellerShop(ownerId);
      const product = await findById(productId);
      if (!product) throw new ApiError(404, "Product not found", "PRODUCT_NOT_FOUND");
      if (String(product.shopId) !== String(shop.id)) {
        throw new ApiError(403, "You are not authorized to access this product", "FORBIDDEN");
      }
      return toProductDto(product);
    },

    async updateProduct(ownerId, productId, payload) {
      const shop = await requireSellerShop(ownerId);
      const product = await findById(productId);
      if (!product) throw new ApiError(404, "Product not found", "PRODUCT_NOT_FOUND");
      if (String(product.shopId) !== String(shop.id)) {
        throw new ApiError(403, "You are not authorized to modify this product", "FORBIDDEN");
      }

      const normalized = { ...payload };
      if (normalized.sku) normalized.sku = String(normalized.sku).trim().toUpperCase();
      if (normalized.variants) {
        normalized.variants = normalized.variants.map((v) => ({
          ...v,
          sku: String(v.sku).trim().toUpperCase(),
        }));
      }

      const mergedForSkuCheck = {
        sku: normalized.sku ?? product.sku,
        variants: normalized.variants ?? product.variants,
      };
      const skus = assertUniqueSkusWithinPayload(mergedForSkuCheck);
      await assertNoSkuConflictInShop(shop.id, skus, String(product._id || product.id));

      if (mongoEnabled) {
        try {
          Object.assign(product, normalized);
          await product.save();
          return toProductDto(product);
        } catch (error) {
          if (error?.code === 11000) {
            throw new ApiError(409, "SKU already exists in your shop", "DUPLICATE_SKU");
          }
          throw error;
        }
      }

      Object.assign(product, normalized, { updatedAt: new Date().toISOString() });
      return toProductDto(product);
    },

    async deleteProduct(ownerId, productId) {
      const shop = await requireSellerShop(ownerId);
      const product = await findById(productId);
      if (!product) throw new ApiError(404, "Product not found", "PRODUCT_NOT_FOUND");
      if (String(product.shopId) !== String(shop.id)) {
        throw new ApiError(403, "You are not authorized to delete this product", "FORBIDDEN");
      }

      if (mongoEnabled) {
        await product.deleteOne();
        return { deleted: true, id: String(product._id) };
      }

      memoryProducts.delete(String(product.id));
      return { deleted: true, id: String(product.id) };
    },

    async listPublicProductsByShop(shopId, query = {}) {
      const page = Math.max(1, Number(query.page) || 1);
      const limit = Math.min(50, Math.max(1, Number(query.limit) || 12));
      const search = String(query.search || "").trim().toLowerCase();
      const category = String(query.category || "").trim();
      const sortField = ["createdAt", "name", "basePrice"].includes(query.sortBy) ? query.sortBy : "createdAt";
      const sortOrder = query.sortOrder === "asc" ? 1 : -1;

      if (mongoEnabled) {
        const filter = { shopId: String(shopId), status: "active" };
        if (category && category !== "all") filter.category = category;
        if (search) {
          filter.$or = [
            { name: { $regex: search, $options: "i" } },
            { brand: { $regex: search, $options: "i" } },
          ];
        }
        const [items, total] = await Promise.all([
          models.Product.find(filter)
            .sort({ [sortField]: sortOrder })
            .skip((page - 1) * limit)
            .limit(limit),
          models.Product.countDocuments(filter),
        ]);
        return {
          items: items.map(toProductDto),
          pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
        };
      }

      let items = [...memoryProducts.values()].filter((p) => String(p.shopId) === String(shopId) && p.status === "active");
      if (category && category !== "all") items = items.filter((p) => p.category === category);
      if (search) {
        items = items.filter((p) =>
          p.name.toLowerCase().includes(search) ||
          (p.brand || "").toLowerCase().includes(search),
        );
      }
      items.sort((a, b) => {
        const av = a[sortField];
        const bv = b[sortField];
        if (av === bv) return 0;
        return (av > bv ? 1 : -1) * sortOrder;
      });
      const total = items.length;
      const paged = items.slice((page - 1) * limit, page * limit);
      return {
        items: paged.map(toProductDto),
        pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
      };
    },

    async getPublicProduct(productId) {
      const product = await findById(productId);
      if (!product || product.status !== "active") {
        throw new ApiError(404, "Product not found", "PRODUCT_NOT_FOUND");
      }
      return toProductDto(product);
    },
  };
}

module.exports = { createProductService };
