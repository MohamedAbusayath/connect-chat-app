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

export async function createPaymentSessionRequest(authenticatedFetch, orderId) {
  const res = await authenticatedFetch(`${API_URL}/api/payments/create-session`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ orderId }),
  })
  return parseResponse(res, "Unable to start payment session")
}

export async function verifyPaymentRequest(authenticatedFetch, orderId) {
  const res = await authenticatedFetch(`${API_URL}/api/payments/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ orderId }),
  })
  return parseResponse(res, "Unable to verify payment")
}

export function loadCashfreeSdk() {
  if (typeof window === "undefined") return Promise.reject(new Error("Browser required"))
  if (window.Cashfree) return Promise.resolve(window.Cashfree)
  return new Promise((resolve, reject) => {
    const script = document.createElement("script")
    script.src = "https://sdk.cashfree.com/js/v3/cashfree.js"
    script.async = true
    script.onload = () => resolve(window.Cashfree)
    script.onerror = () => reject(new Error("Failed to load Cashfree SDK"))
    document.head.appendChild(script)
  })
}
