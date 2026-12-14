const API_URL = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:5000" : "")).replace(/\/+$/, "")

async function parseResponse(response, fallbackMessage) {
  const result = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(result.message || fallbackMessage)
    error.status = response.status
    error.code = result.code
    throw error
  }
  return result.data
}

export async function getAnalyticsSummaryRequest(authenticatedFetch, params = {}) {
  const q = new URLSearchParams()
  if (params.startDate) q.set("startDate", params.startDate)
  if (params.endDate) q.set("endDate", params.endDate)
  const qs = q.toString()
  const res = await authenticatedFetch(`${API_URL}/api/stores/analytics/summary${qs ? `?${qs}` : ""}`)
  return parseResponse(res, "Unable to load analytics summary")
}

export async function getSalesReportRequest(authenticatedFetch, params = {}) {
  const q = new URLSearchParams()
  if (params.startDate) q.set("startDate", params.startDate)
  if (params.endDate) q.set("endDate", params.endDate)
  const qs = q.toString()
  const res = await authenticatedFetch(`${API_URL}/api/stores/analytics/sales${qs ? `?${qs}` : ""}`)
  return parseResponse(res, "Unable to load sales report")
}

export async function getTopProductsRequest(authenticatedFetch) {
  const res = await authenticatedFetch(`${API_URL}/api/stores/analytics/top-products`)
  return parseResponse(res, "Unable to load top products")
}

export async function getOrderBreakdownRequest(authenticatedFetch) {
  const res = await authenticatedFetch(`${API_URL}/api/stores/analytics/order-breakdown`)
  return parseResponse(res, "Unable to load order breakdown")
}

export async function listShopReviewsRequest(authenticatedFetch, params = {}) {
  const q = new URLSearchParams()
  if (params.rating) q.set("rating", String(params.rating))
  const qs = q.toString()
  const res = await authenticatedFetch(`${API_URL}/api/reviews/shop${qs ? `?${qs}` : ""}`)
  return parseResponse(res, "Unable to load reviews")
}

export async function respondToReviewRequest(authenticatedFetch, reviewId, text) {
  const res = await authenticatedFetch(`${API_URL}/api/reviews/${encodeURIComponent(reviewId)}/response`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  })
  return parseResponse(res, "Unable to submit response")
}
