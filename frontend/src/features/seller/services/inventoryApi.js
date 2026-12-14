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

export async function listInventoryRequest(authenticatedFetch, params = {}) {
  const query = new URLSearchParams()
  if (params.search) query.set("search", params.search)
  if (params.status) query.set("status", params.status)
  const qs = query.toString()
  const response = await authenticatedFetch(`${API_URL}/api/inventory${qs ? `?${qs}` : ""}`)
  return parseResponse(response, "Unable to load inventory")
}

export async function getInventorySummaryRequest(authenticatedFetch) {
  const response = await authenticatedFetch(`${API_URL}/api/inventory/summary`)
  return parseResponse(response, "Unable to load inventory summary")
}

export async function adjustInventoryRequest(authenticatedFetch, productId, payload) {
  const response = await authenticatedFetch(`${API_URL}/api/inventory/${encodeURIComponent(productId)}/adjust`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
  return parseResponse(response, "Unable to adjust inventory")
}

export async function getInventoryHistoryRequest(authenticatedFetch, productId) {
  const response = await authenticatedFetch(`${API_URL}/api/inventory/${encodeURIComponent(productId)}/history`)
  return parseResponse(response, "Unable to load inventory history")
}
