const ApiError = require("../../utils/ApiError");
const models = require("../../models");

function toPublicShop(shop) {
  if (!shop) return null;
  const plain = typeof shop.toObject === "function" ? shop.toObject() : shop;
  return {
    id: String(plain._id || plain.id),
    name: plain.name,
    slug: plain.slug,
    category: plain.category,
    description: plain.description,
    businessEmail: plain.businessEmail,
    contactNumber: plain.contactNumber,
    logoUrl: plain.logoUrl || "",
    bannerUrl: plain.bannerUrl || "",
    address: plain.address || "",
    city: plain.city || "",
    state: plain.state || "",
    postalCode: plain.postalCode || "",
    country: plain.country || "",
    status: plain.status,
    publishedAt: plain.publishedAt || null,
  };
}

function toOwnerShop(shop) {
  if (!shop) return null;
  const plain = typeof shop.toObject === "function" ? shop.toObject() : shop;
  return {
    ...toPublicShop(plain),
    ownerId: plain.ownerId,
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  };
}

function mapDuplicateKeyError(error) {
  if (error?.code !== 11000) return null;
  const keyPattern = error.keyPattern || {};
  if (keyPattern.ownerId) return new ApiError(409, "You already own a shop", "SHOP_ALREADY_EXISTS");
  if (keyPattern.slug) return new ApiError(409, "Shop URL slug is already taken", "SLUG_TAKEN");
  return new ApiError(409, "A shop with these details already exists", "DUPLICATE_SHOP");
}

function createStoreService({ mongoEnabled }) {
  const memoryShops = new Map();

  async function findByOwner(ownerId) {
    if (mongoEnabled) return models.Shop.findOne({ ownerId });
    for (const shop of memoryShops.values()) {
      if (shop.ownerId === ownerId) return shop;
    }
    return null;
  }

  async function findById(shopId) {
    if (mongoEnabled) {
      if (!models.Shop.db?.base?.Types?.ObjectId?.isValid(shopId)) return null;
      return models.Shop.findById(shopId);
    }
    return memoryShops.get(String(shopId)) || null;
  }

  async function findBySlug(slug) {
    const normalized = String(slug || "").trim().toLowerCase();
    if (mongoEnabled) return models.Shop.findOne({ slug: normalized });
    for (const shop of memoryShops.values()) {
      if (shop.slug === normalized) return shop;
    }
    return null;
  }

  return {
    _getMemoryShopById: (id) => memoryShops.get(String(id)) || null,
    async getMyShop(ownerId) {
      const shop = await findByOwner(ownerId);
      return { hasShop: Boolean(shop), shop: toOwnerShop(shop) };
    },

    async getSellerDashboard(ownerId) {
      const shop = await findByOwner(ownerId);
      let totalProducts = 0;
      let activeProducts = 0;
      let lowStockProducts = 0;
      let totalRevenue = 0;
      let totalOrders = 0;
      let pendingOrders = 0;
      let recentOrders = [];

      if (shop && mongoEnabled && models.Product) {
        const shopId = String(shop._id || shop.id);
        [totalProducts, activeProducts] = await Promise.all([
          models.Product.countDocuments({ shopId }),
          models.Product.countDocuments({ shopId, status: "active" }),
        ]);
        if (models.Inventory) {
          lowStockProducts = await models.Inventory.countDocuments({
            shopId,
            $expr: { $and: [{ $gt: ["$availableQuantity", 0] }, { $lte: ["$availableQuantity", "$lowStockThreshold"] }] },
          });
        }
        if (models.Order) {
          const [orderAgg, pendingCount, recent] = await Promise.all([
            models.Order.aggregate([
              { $match: { shopId, orderStatus: { $nin: ["cancelled", "returned"] } } },
              { $group: { _id: null, totalRevenue: { $sum: "$totalAmount" }, totalOrders: { $sum: 1 } } },
            ]),
            models.Order.countDocuments({ shopId, orderStatus: "pending" }),
            models.Order.find({ shopId }).sort({ createdAt: -1 }).limit(5).lean(),
          ]);
          totalRevenue = orderAgg[0]?.totalRevenue || 0;
          totalOrders = await models.Order.countDocuments({ shopId });
          pendingOrders = pendingCount;
          recentOrders = recent.map((o) => ({
            id: String(o._id),
            orderNumber: o.orderNumber,
            status: o.orderStatus,
            totalAmount: o.totalAmount,
            createdAt: o.createdAt,
          }));
        }
      }

      const metrics = {
        totalRevenue,
        totalOrders,
        pendingOrders,
        totalProducts,
        activeProducts,
        lowStockProducts,
      };
      return {
        hasShop: Boolean(shop),
        shop: toOwnerShop(shop),
        metrics,
        recentOrders,
        topProducts: [],
        inventorySummary: {
          totalProducts,
          activeProducts,
          lowStockProducts,
        },
      };
    },

    async createShop(ownerId, payload) {
      const existingOwnerShop = await findByOwner(ownerId);
      if (existingOwnerShop) {
        throw new ApiError(409, "You already own a shop", "SHOP_ALREADY_EXISTS");
      }
      const existingSlug = await findBySlug(payload.slug);
      if (existingSlug) {
        throw new ApiError(409, "Shop URL slug is already taken", "SLUG_TAKEN");
      }

      if (mongoEnabled) {
        try {
          const created = await models.Shop.create({
            ...payload,
            ownerId,
            status: "draft",
            publishedAt: null,
          });
          return toOwnerShop(created);
        } catch (error) {
          const mapped = mapDuplicateKeyError(error);
          if (mapped) throw mapped;
          throw error;
        }
      }

      const id = `shop_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const now = new Date().toISOString();
      const created = {
        id,
        ownerId,
        ...payload,
        status: "draft",
        publishedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      memoryShops.set(id, created);
      return toOwnerShop(created);
    },

    async updateMyShop(ownerId, shopId, payload) {
      const shop = await findById(shopId);
      if (!shop) throw new ApiError(404, "Shop not found", "SHOP_NOT_FOUND");
      if (shop.ownerId !== ownerId) {
        throw new ApiError(403, "You are not authorized to modify this shop", "FORBIDDEN");
      }

      if (payload.slug && payload.slug !== shop.slug) {
        const existingSlug = await findBySlug(payload.slug);
        if (existingSlug && String(existingSlug._id || existingSlug.id) !== String(shop._id || shop.id)) {
          throw new ApiError(409, "Shop URL slug is already taken", "SLUG_TAKEN");
        }
      }

      if (mongoEnabled) {
        try {
          Object.assign(shop, payload);
          await shop.save();
          return toOwnerShop(shop);
        } catch (error) {
          const mapped = mapDuplicateKeyError(error);
          if (mapped) throw mapped;
          throw error;
        }
      }

      Object.assign(shop, payload, { updatedAt: new Date().toISOString() });
      return toOwnerShop(shop);
    },

    async publishMyShop(ownerId, shopId) {
      const shop = await findById(shopId);
      if (!shop) throw new ApiError(404, "Shop not found", "SHOP_NOT_FOUND");
      if (shop.ownerId !== ownerId) {
        throw new ApiError(403, "You are not authorized to publish this shop", "FORBIDDEN");
      }

      const publishedAt = shop.publishedAt || new Date();
      if (mongoEnabled) {
        shop.status = "published";
        shop.publishedAt = publishedAt;
        await shop.save();
        return toOwnerShop(shop);
      }

      shop.status = "published";
      shop.publishedAt = publishedAt;
      shop.updatedAt = new Date().toISOString();
      return toOwnerShop(shop);
    },

    async unpublishMyShop(ownerId, shopId) {
      const shop = await findById(shopId);
      if (!shop) throw new ApiError(404, "Shop not found", "SHOP_NOT_FOUND");
      if (shop.ownerId !== ownerId) {
        throw new ApiError(403, "You are not authorized to unpublish this shop", "FORBIDDEN");
      }

      if (mongoEnabled) {
        shop.status = "draft";
        await shop.save();
        return toOwnerShop(shop);
      }

      shop.status = "draft";
      shop.updatedAt = new Date().toISOString();
      return toOwnerShop(shop);
    },

    async getAnalyticsSummary(ownerId, query = {}) {
      const shop = await findByOwner(ownerId);
      if (!shop) throw new ApiError(404, "Shop not found", "SHOP_NOT_FOUND");
      const shopId = String(shop._id || shop.id);

      const dateFilter = {};
      if (query.startDate) dateFilter.$gte = new Date(query.startDate);
      if (query.endDate) dateFilter.$lte = new Date(query.endDate);
      const match = { shopId };
      if (Object.keys(dateFilter).length > 0) match.createdAt = dateFilter;

      if (!mongoEnabled || !models.Order) {
        return {
          totalOrders: 0,
          totalRevenue: 0,
          paidRevenue: 0,
          averageOrderValue: 0,
          totalProducts: 0,
          activeProducts: 0,
          pendingOrders: 0,
          deliveredOrders: 0,
          cancelledOrders: 0,
          lowStockProducts: 0,
        };
      }

      const [orderStats, totalProducts, activeProducts, lowStockProducts] = await Promise.all([
        models.Order.aggregate([
          { $match: match },
          {
            $group: {
              _id: null,
              totalOrders: { $sum: 1 },
              pendingOrders: { $sum: { $cond: [{ $eq: ["$orderStatus", "pending"] }, 1, 0] } },
              deliveredOrders: { $sum: { $cond: [{ $eq: ["$orderStatus", "delivered"] }, 1, 0] } },
              cancelledOrders: { $sum: { $cond: [{ $eq: ["$orderStatus", "cancelled"] }, 1, 0] } },
              grossRevenue: {
                $sum: {
                  $cond: [
                    { $in: ["$orderStatus", ["cancelled", "returned"]] },
                    0,
                    "$totalAmount",
                  ],
                },
              },
              paidRevenue: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $not: [{ $in: ["$orderStatus", ["cancelled", "returned"]] }] },
                        { $eq: ["$paymentStatus", "paid"] },
                      ],
                    },
                    "$totalAmount",
                    0,
                  ],
                },
              },
              eligibleOrders: {
                $sum: {
                  $cond: [{ $in: ["$orderStatus", ["cancelled", "returned"]] }, 0, 1],
                },
              },
            },
          },
        ]),
        models.Product ? models.Product.countDocuments({ shopId }) : 0,
        models.Product ? models.Product.countDocuments({ shopId, status: "active" }) : 0,
        models.Inventory
          ? models.Inventory.countDocuments({
            shopId,
            $expr: { $and: [{ $gt: ["$availableQuantity", 0] }, { $lte: ["$availableQuantity", "$lowStockThreshold"] }] },
          })
          : 0,
      ]);

      const stats = orderStats[0] || {};
      const eligible = stats.eligibleOrders || 0;
      const totalRevenue = Number((stats.grossRevenue || 0).toFixed(2));
      return {
        totalOrders: stats.totalOrders || 0,
        totalRevenue,
        paidRevenue: Number((stats.paidRevenue || 0).toFixed(2)),
        averageOrderValue: eligible > 0 ? Number((totalRevenue / eligible).toFixed(2)) : 0,
        totalProducts,
        activeProducts,
        pendingOrders: stats.pendingOrders || 0,
        deliveredOrders: stats.deliveredOrders || 0,
        cancelledOrders: stats.cancelledOrders || 0,
        lowStockProducts,
      };
    },

    async getSalesReport(ownerId, query = {}) {
      const shop = await findByOwner(ownerId);
      if (!shop) throw new ApiError(404, "Shop not found", "SHOP_NOT_FOUND");
      if (!mongoEnabled || !models.Order) return { series: [] };

      const match = { shopId: String(shop._id || shop.id), orderStatus: { $nin: ["cancelled", "returned"] } };
      if (query.startDate || query.endDate) {
        match.createdAt = {};
        if (query.startDate) match.createdAt.$gte = new Date(query.startDate);
        if (query.endDate) match.createdAt.$lte = new Date(query.endDate);
      }

      const series = await models.Order.aggregate([
        { $match: match },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
            orders: { $sum: 1 },
            revenue: { $sum: "$totalAmount" },
          },
        },
        { $sort: { _id: 1 } },
        { $project: { _id: 0, date: "$_id", orders: 1, revenue: 1 } },
      ]);
      return { series };
    },

    async getTopProducts(ownerId) {
      const shop = await findByOwner(ownerId);
      if (!shop) throw new ApiError(404, "Shop not found", "SHOP_NOT_FOUND");
      if (!mongoEnabled || !models.Order) return { items: [] };

      const items = await models.Order.aggregate([
        { $match: { shopId: String(shop._id || shop.id), orderStatus: { $nin: ["cancelled", "returned"] } } },
        { $unwind: "$items" },
        {
          $group: {
            _id: "$items.productId",
            productName: { $first: "$items.productName" },
            unitsSold: { $sum: "$items.quantity" },
            revenue: { $sum: "$items.lineTotal" },
          },
        },
        { $sort: { unitsSold: -1 } },
        { $limit: 10 },
        { $project: { _id: 0, productId: "$_id", productName: 1, unitsSold: 1, revenue: 1 } },
      ]);
      return { items };
    },

    async getOrderBreakdown(ownerId) {
      const shop = await findByOwner(ownerId);
      if (!shop) throw new ApiError(404, "Shop not found", "SHOP_NOT_FOUND");
      if (!mongoEnabled || !models.Order) return { byStatus: [], byPaymentMethod: [] };

      const shopId = String(shop._id || shop.id);
      const [byStatus, byPaymentMethod] = await Promise.all([
        models.Order.aggregate([
          { $match: { shopId } },
          { $group: { _id: "$orderStatus", count: { $sum: 1 }, total: { $sum: "$totalAmount" } } },
          { $project: { _id: 0, status: "$_id", count: 1, total: 1 } },
        ]),
        models.Order.aggregate([
          { $match: { shopId, orderStatus: { $nin: ["cancelled", "returned"] } } },
          { $group: { _id: "$paymentMethod", count: { $sum: 1 }, total: { $sum: "$totalAmount" } } },
          { $project: { _id: 0, paymentMethod: "$_id", count: 1, total: 1 } },
        ]),
      ]);
      return { byStatus, byPaymentMethod };
    },

    async getPublicShopBySlug(slug) {
      const shop = await findBySlug(slug);
      if (!shop || shop.status !== "published") {
        throw new ApiError(404, "Shop not found", "SHOP_NOT_FOUND");
      }
      return toPublicShop(shop);
    },

    async listPublicShops(query = {}) {
      const page = Math.max(1, Number(query.page) || 1);
      const limit = Math.min(50, Math.max(1, Number(query.limit) || 12));
      const search = String(query.search || "").trim().toLowerCase();
      const category = String(query.category || "").trim().toLowerCase();

      if (mongoEnabled) {
        const filter = { status: "published" };
        if (category && category !== "all") filter.category = category;
        if (search) {
          filter.$or = [
            { name: { $regex: search, $options: "i" } },
            { category: { $regex: search, $options: "i" } },
          ];
        }
        const [items, total] = await Promise.all([
          models.Shop.find(filter).sort({ publishedAt: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit),
          models.Shop.countDocuments(filter),
        ]);
        return {
          items: items.map(toPublicShop),
          pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
        };
      }

      let items = [...memoryShops.values()].filter((s) => s.status === "published");
      if (category && category !== "all") items = items.filter((s) => s.category === category);
      if (search) {
        items = items.filter((s) =>
          s.name.toLowerCase().includes(search) ||
          s.category.toLowerCase().includes(search),
        );
      }
      items.sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0));
      const total = items.length;
      const paged = items.slice((page - 1) * limit, page * limit);
      return {
        items: paged.map(toPublicShop),
        pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
      };
    },
  };
}

module.exports = { createStoreService };
