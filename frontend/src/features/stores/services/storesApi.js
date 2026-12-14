const API_URL = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:5000" : "")).replace(/\/+$/, "")

export async function listPublicStoresRequest(params = {}) {
  const query = new URLSearchParams()
  if (params.search) query.set("search", params.search)
  if (params.category && params.category !== "all") query.set("category", params.category)
  if (params.page) query.set("page", String(params.page))
  if (params.limit) query.set("limit", String(params.limit))
  const qs = query.toString()

  const response = await fetch(`${API_URL}/api/stores/public${qs ? `?${qs}` : ""}`)
  const result = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(result.message || "Unable to load stores")
  }
  return result.data
}

export async function getPublicStoreRequest(slug) {
  const response = await fetch(`${API_URL}/api/stores/public/${encodeURIComponent(slug)}`)
  const result = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(result.message || "Unable to load store")
  }
  return result.data
}

export async function listPublicStoreProductsRequest(slug, params = {}) {
  const query = new URLSearchParams()
  if (params.search) query.set("search", params.search)
  if (params.category && params.category !== "all") query.set("category", params.category)
  if (params.sortBy) query.set("sortBy", params.sortBy)
  if (params.sortOrder) query.set("sortOrder", params.sortOrder)
  if (params.page) query.set("page", String(params.page))
  if (params.limit) query.set("limit", String(params.limit))
  const qs = query.toString()

  const response = await fetch(`${API_URL}/api/stores/public/${encodeURIComponent(slug)}/products${qs ? `?${qs}` : ""}`)
  const result = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(result.message || "Unable to load store products")
  }
  return result.data
}
