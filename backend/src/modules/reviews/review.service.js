const ApiError = require("../../utils/ApiError");
const models = require("../../models");

function toReviewDto(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === "function" ? doc.toObject() : doc;
  return {
    id: String(plain._id || plain.id),
    shopId: String(plain.shopId),
    productId: plain.productId ? String(plain.productId) : null,
    customerId: String(plain.customerId),
    orderId: String(plain.orderId),
    rating: plain.rating,
    comment: plain.comment,
    status: plain.status,
    sellerResponse: plain.sellerResponse || { text: "", respondedAt: null },
    createdAt: plain.createdAt,
  };
}

function createReviewService({ mongoEnabled, storeService, orderService }) {
  const memoryReviews = new Map();

  async function requireSellerShop(ownerId) {
    const { hasShop, shop } = await storeService.getMyShop(ownerId);
    if (!hasShop || !shop) {
      throw new ApiError(403, "You must create a shop first", "SHOP_REQUIRED");
    }
    return shop;
  }

  return {
    async listShopReviews(ownerId, query = {}) {
      const shop = await requireSellerShop(ownerId);
      const ratingFilter = query.rating ? Number(query.rating) : null;

      if (mongoEnabled) {
        const filter = { shopId: shop.id };
        if (ratingFilter) filter.rating = ratingFilter;
        const items = await models.Review.find(filter).sort({ createdAt: -1 }).limit(100);
        const all = await models.Review.find({ shopId: shop.id }).lean();
        const avg = all.length > 0 ? Number((all.reduce((s, r) => s + r.rating, 0) / all.length).toFixed(2)) : 0;
        return { items: items.map(toReviewDto), averageRating: avg, totalReviews: all.length };
      }

      let items = [...memoryReviews.values()].filter((r) => r.shopId === shop.id);
      const allCount = items.length;
      const avg = allCount > 0 ? Number((items.reduce((s, r) => s + r.rating, 0) / allCount).toFixed(2)) : 0;
      if (ratingFilter) items = items.filter((r) => r.rating === ratingFilter);
      return { items: items.map(toReviewDto), averageRating: avg, totalReviews: allCount };
    },

    async createReview(customerId, payload) {
      // Verify seller cannot review own shop
      const { hasShop, shop } = await storeService.getMyShop(customerId);
      if (hasShop && shop && String(shop.id) === String(payload.shopId)) {
        throw new ApiError(403, "Sellers cannot review their own shop", "SELF_REVIEW_FORBIDDEN");
      }

      // Verify completed/delivered order eligibility
      let order = null;
      if (mongoEnabled) {
        if (models.Order.db?.base?.Types?.ObjectId?.isValid(payload.orderId)) {
          order = await models.Order.findById(payload.orderId).lean();
        }
      } else if (orderService?._getMemoryOrder) {
        order = orderService._getMemoryOrder(payload.orderId);
      }

      if (!order || String(order.customerId) !== String(customerId) || String(order.shopId) !== String(payload.shopId)) {
        throw new ApiError(403, "You can only review orders you placed", "REVIEW_NOT_ELIGIBLE");
      }
      if (order.orderStatus !== "delivered") {
        throw new ApiError(400, "Only delivered orders can be reviewed", "ORDER_NOT_DELIVERED");
      }

      if (mongoEnabled) {
        try {
          const created = await models.Review.create({
            ...payload,
            customerId,
            status: "published",
          });
          return toReviewDto(created);
        } catch (error) {
          if (error?.code === 11000) {
            throw new ApiError(409, "You have already reviewed this purchase", "DUPLICATE_REVIEW");
          }
          throw error;
        }
      }

      const normalizedProductId = payload.productId || null;
      for (const r of memoryReviews.values()) {
        if (r.orderId === payload.orderId && r.customerId === customerId && (r.productId || null) === normalizedProductId) {
          throw new ApiError(409, "You have already reviewed this purchase", "DUPLICATE_REVIEW");
        }
      }

      const id = `rev_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const created = {
        id,
        ...payload,
        productId: normalizedProductId,
        customerId,
        status: "published",
        sellerResponse: { text: "", respondedAt: null },
        createdAt: new Date().toISOString(),
      };
      memoryReviews.set(id, created);
      return toReviewDto(created);
    },

    async respondToReview(ownerId, reviewId, text) {
      const shop = await requireSellerShop(ownerId);
      let review = null;
      if (mongoEnabled) {
        if (models.Review.db?.base?.Types?.ObjectId?.isValid(reviewId)) {
          review = await models.Review.findById(reviewId);
        }
      } else {
        review = memoryReviews.get(String(reviewId)) || null;
      }

      if (!review) throw new ApiError(404, "Review not found", "REVIEW_NOT_FOUND");
      if (String(review.shopId) !== String(shop.id)) {
        throw new ApiError(403, "You are not authorized to respond to this review", "FORBIDDEN");
      }

      const responseObj = { text, respondedAt: new Date() };
      if (mongoEnabled) {
        review.sellerResponse = responseObj;
        await review.save();
        return toReviewDto(review);
      }

      review.sellerResponse = { text, respondedAt: new Date().toISOString() };
      return toReviewDto(review);
    },
  };
}

module.exports = { createReviewService };
