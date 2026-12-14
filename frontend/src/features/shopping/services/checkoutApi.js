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

export async function listAddressesRequest(authenticatedFetch) {
  const res = await authenticatedFetch(`${API_URL}/api/addresses`)
  return parseResponse(res, "Unable to load addresses")
}

export async function createAddressRequest(authenticatedFetch, payload) {
  const res = await authenticatedFetch(`${API_URL}/api/addresses`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
  return parseResponse(res, "Unable to save address")
}

export async function updateAddressRequest(authenticatedFetch, addressId, payload) {
  const res = await authenticatedFetch(`${API_URL}/api/addresses/${encodeURIComponent(addressId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
  return parseResponse(res, "Unable to update address")
}

export async function deleteAddressRequest(authenticatedFetch, addressId) {
  const res = await authenticatedFetch(`${API_URL}/api/addresses/${encodeURIComponent(addressId)}`, {
    method: "DELETE",
  })
  return parseResponse(res, "Unable to delete address")
}

export async function setDefaultAddressRequest(authenticatedFetch, addressId) {
  const res = await authenticatedFetch(`${API_URL}/api/addresses/${encodeURIComponent(addressId)}/default`, {
    method: "PATCH",
  })
  return parseResponse(res, "Unable to set default address")
}

export async function getCheckoutSummaryRequest(authenticatedFetch, shopId) {
  const res = await authenticatedFetch(`${API_URL}/api/orders/checkout/summary`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ shopId }),
  })
  return parseResponse(res, "Unable to load checkout summary")
}

export async function checkoutOrderRequest(authenticatedFetch, payload) {
  const res = await authenticatedFetch(`${API_URL}/api/orders/checkout`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
  return parseResponse(res, "Unable to place order")
}
