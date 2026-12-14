const API_URL = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:5000" : "")).replace(/\/+$/, "")

export async function loginRequest(userId, password) {
  const response = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ userId, password }),
  })
  const result = await response.json()
  if (!response.ok) throw new Error(result.message || "Login failed")
  return result.data
}

export async function registerRequest(name, email, password) {
  const response = await fetch(`${API_URL}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ name, email, password }),
  })
  const result = await response.json()
  if (!response.ok) throw new Error(result.message || "Registration failed")
  return result.data
}

export async function refreshRequest() {
  const response = await fetch(`${API_URL}/auth/refresh`, {
    method: "POST",
    credentials: "include",
  })
  let result
  try {
    result = await response.json()
  } catch (error) {
    if (response.ok) throw error
    result = {}
  }
  if (!response.ok) {
    const error = new Error(result.message || "Refresh failed")
    error.status = response.status
    throw error
  }
  return result.data
}

export async function logoutRequest() {
  await fetch(`${API_URL}/auth/logout`, {
    method: "POST",
    credentials: "include",
  }).catch(() => {})
}

function authenticatedRequest(url, accessToken, options, authenticatedFetch) {
  const requestOptions = {
    ...options,
    headers: { ...(options.headers || {}), Authorization: `Bearer ${accessToken}` },
    credentials: "include",
  }
  return authenticatedFetch
    ? authenticatedFetch(url, requestOptions)
    : fetch(url, requestOptions)
}

export async function getConversationsRequest(accessToken, authenticatedFetch) {
  const response = await authenticatedRequest(`${API_URL}/api/conversations`, accessToken, {
    headers: { Authorization: `Bearer ${accessToken}` },
  }, authenticatedFetch)
  const result = await response.json()
  if (!response.ok) throw new Error(result.message || "Could not load conversations")
  return result.data
}

export async function createDirectConversationRequest(accessToken, userId, authenticatedFetch) {
  const response = await authenticatedRequest(`${API_URL}/api/conversations`, accessToken, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ type: "direct", userId }),
  }, authenticatedFetch)
  const result = await response.json()
  if (!response.ok) throw new Error(result.message || "Could not start conversation")
  return result.data
}

export async function searchUsersRequest(accessToken, query, authenticatedFetch) {
  const response = await authenticatedRequest(
    `${API_URL}/api/users/search?q=${encodeURIComponent(query)}`,
    accessToken,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
    authenticatedFetch,
  )
  const result = await response.json()
  if (!response.ok) throw new Error(result.message || "User search failed")
  return result.data
}

export async function getMessagesRequest(conversationId, accessToken, afterId = 0, authenticatedFetch) {
  const url = `${API_URL}/conversations/${encodeURIComponent(conversationId)}/messages?after=${encodeURIComponent(afterId)}`
  const options = { headers: { Authorization: `Bearer ${accessToken}` }, credentials: "include" }
  const response = authenticatedFetch ? await authenticatedFetch(url, options) : await fetch(url, options)
  const result = await response.json()
  if (!response.ok) throw new Error(result.message || "Message recovery failed")
  return result.data
}
