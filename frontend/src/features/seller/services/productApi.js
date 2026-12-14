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

export async function listProductsRequest(authenticatedFetch, params = {}) {
  const query = new URLSearchParams()
  if (params.page) query.set("page", String(params.page))
  if (params.limit) query.set("limit", String(params.limit))
  if (params.search) query.set("search", params.search)
  if (params.category) query.set("category", params.category)
  if (params.status) query.set("status", params.status)
  const qs = query.toString()
  const response = await authenticatedFetch(`${API_URL}/api/products${qs ? `?${qs}` : ""}`)
  return parseResponse(response, "Unable to load products")
}

export async function createProductRequest(authenticatedFetch, payload) {
  const response = await authenticatedFetch(`${API_URL}/api/products`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
  return parseResponse(response, "Unable to create product")
}

export async function updateProductRequest(authenticatedFetch, productId, payload) {
  const response = await authenticatedFetch(`${API_URL}/api/products/${encodeURIComponent(productId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
  return parseResponse(response, "Unable to update product")
}

export async function deleteProductRequest(authenticatedFetch, productId) {
  const response = await authenticatedFetch(`${API_URL}/api/products/${encodeURIComponent(productId)}`, {
    method: "DELETE",
  })
  return parseResponse(response, "Unable to delete product")
}
