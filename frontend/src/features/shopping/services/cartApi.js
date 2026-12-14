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

export async function getCartRequest(authenticatedFetch, shopId) {
  const res = await authenticatedFetch(`${API_URL}/api/cart/${encodeURIComponent(shopId)}`)
  return parseResponse(res, "Unable to load cart")
}

export async function addCartItemRequest(authenticatedFetch, shopId, payload) {
  const res = await authenticatedFetch(`${API_URL}/api/cart/${encodeURIComponent(shopId)}/items`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
  return parseResponse(res, "Unable to add item to cart")
}

export async function updateCartItemRequest(authenticatedFetch, shopId, itemId, quantity) {
  const res = await authenticatedFetch(`${API_URL}/api/cart/${encodeURIComponent(shopId)}/items/${encodeURIComponent(itemId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ quantity }),
  })
  return parseResponse(res, "Unable to update cart item")
}

export async function removeCartItemRequest(authenticatedFetch, shopId, itemId) {
  const res = await authenticatedFetch(`${API_URL}/api/cart/${encodeURIComponent(shopId)}/items/${encodeURIComponent(itemId)}`, {
    method: "DELETE",
  })
  return parseResponse(res, "Unable to remove item")
}

export async function clearCartRequest(authenticatedFetch, shopId) {
  const res = await authenticatedFetch(`${API_URL}/api/cart/${encodeURIComponent(shopId)}`, {
    method: "DELETE",
  })
  return parseResponse(res, "Unable to clear cart")
}
