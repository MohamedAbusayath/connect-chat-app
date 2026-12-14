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

export async function listInvoicesRequest(authenticatedFetch, params = {}) {
  const query = new URLSearchParams()
  if (params.search) query.set("search", params.search)
  if (params.status) query.set("status", params.status)
  const qs = query.toString()
  const response = await authenticatedFetch(`${API_URL}/api/invoices${qs ? `?${qs}` : ""}`)
  return parseResponse(response, "Unable to load invoices")
}

export async function updateDraftInvoiceRequest(authenticatedFetch, invoiceId, payload) {
  const response = await authenticatedFetch(`${API_URL}/api/invoices/${encodeURIComponent(invoiceId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
  return parseResponse(response, "Unable to update invoice")
}

export async function finalizeInvoiceRequest(authenticatedFetch, invoiceId) {
  const response = await authenticatedFetch(`${API_URL}/api/invoices/${encodeURIComponent(invoiceId)}/finalize`, {
    method: "POST",
  })
  return parseResponse(response, "Unable to finalize invoice")
}

export async function downloadInvoicePdfRequest(authenticatedFetch, invoiceId, filename) {
  const response = await authenticatedFetch(`${API_URL}/api/invoices/${encodeURIComponent(invoiceId)}/pdf`)
  if (!response.ok) throw new Error("Unable to download invoice PDF")
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename || "invoice.pdf"
  a.click()
  URL.revokeObjectURL(url)
}
