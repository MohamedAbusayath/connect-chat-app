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

export async function listSellerOrdersRequest(authenticatedFetch, params = {}) {
  const query = new URLSearchParams()
  if (params.page) query.set("page", String(params.page))
  if (params.limit) query.set("limit", String(params.limit))
  if (params.search) query.set("search", params.search)
  if (params.status) query.set("status", params.status)
  if (params.paymentStatus) query.set("paymentStatus", params.paymentStatus)
  const qs = query.toString()
  const response = await authenticatedFetch(`${API_URL}/api/orders${qs ? `?${qs}` : ""}`)
  return parseResponse(response, "Unable to load orders")
}

export async function getSellerOrderRequest(authenticatedFetch, orderId) {
  const response = await authenticatedFetch(`${API_URL}/api/orders/${encodeURIComponent(orderId)}`)
  return parseResponse(response, "Unable to load order details")
}

export async function updateOrderStatusRequest(authenticatedFetch, orderId, payload) {
  const response = await authenticatedFetch(`${API_URL}/api/orders/${encodeURIComponent(orderId)}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
  return parseResponse(response, "Unable to update order status")
}
