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

export async function getMyShopRequest(authenticatedFetch) {
  const response = await authenticatedFetch(`${API_URL}/api/stores/mine`)
  return parseResponse(response, "Unable to load your shop")
}

export async function getSellerDashboardRequest(authenticatedFetch) {
  const response = await authenticatedFetch(`${API_URL}/api/stores/dashboard`)
  return parseResponse(response, "Unable to load seller dashboard")
}

export async function createShopRequest(authenticatedFetch, payload) {
  const response = await authenticatedFetch(`${API_URL}/api/stores`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
  return parseResponse(response, "Unable to create shop")
}

export async function updateShopRequest(authenticatedFetch, shopId, payload) {
  const response = await authenticatedFetch(`${API_URL}/api/stores/${encodeURIComponent(shopId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
  return parseResponse(response, "Unable to update shop")
}

export async function publishShopRequest(authenticatedFetch, shopId) {
  const response = await authenticatedFetch(`${API_URL}/api/stores/${encodeURIComponent(shopId)}/publish`, {
    method: "POST",
  })
  return parseResponse(response, "Unable to publish shop")
}

export async function unpublishShopRequest(authenticatedFetch, shopId) {
  const response = await authenticatedFetch(`${API_URL}/api/stores/${encodeURIComponent(shopId)}/unpublish`, {
    method: "POST",
  })
  return parseResponse(response, "Unable to unpublish shop")
}
