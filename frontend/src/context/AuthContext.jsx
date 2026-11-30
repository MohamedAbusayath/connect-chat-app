import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react"
import { loginRequest, logoutRequest, refreshRequest, registerRequest } from "../services/api"

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [authReady, setAuthReady] = useState(false)
  const [loginError, setLoginError] = useState("")
  const [loggingIn, setLoggingIn] = useState(false)
  const refreshPromiseRef = useRef(null)
  const sessionRef = useRef(null)

  const clearSession = useCallback(() => {
    sessionRef.current = null
    setSession(null)
  }, [])

  const refresh = useCallback(async () => {
    if (refreshPromiseRef.current) return refreshPromiseRef.current

    refreshPromiseRef.current = (async () => {
      const current = sessionRef.current
      const data = await refreshRequest()
      if (!data.userId && !current?.userId) throw new Error("Session could not be restored")
      const updated = { ...current, userId: data.userId || current?.userId, accessToken: data.accessToken }
      sessionRef.current = updated
      setSession(updated)
      return updated
    })()

    try {
      return await refreshPromiseRef.current
    } catch (error) {
      clearSession()
      throw error
    } finally {
      refreshPromiseRef.current = null
    }
  }, [clearSession])

  useEffect(() => {
    let active = true
    const timer = window.setTimeout(() => {
      refresh()
        .catch(() => {})
        .finally(() => {
          if (active) setAuthReady(true)
        })
    }, 0)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [refresh])

  const login = useCallback(async (userId, password) => {
    setLoggingIn(true)
    setLoginError("")
    try {
      const data = await loginRequest(userId, password)
      const next = { userId: data.userId, accessToken: data.accessToken }
      sessionRef.current = next
      setSession(next)
      setAuthReady(true)
      return next
    } catch (error) {
      setLoginError(error.message || "Unable to sign in")
      throw error
    } finally {
      setLoggingIn(false)
    }
  }, [])

  const register = useCallback(async (name, email, password) => {
    setLoggingIn(true)
    setLoginError("")
    try {
      const data = await registerRequest(name, email, password)
      const next = { userId: data.userId, accessToken: data.accessToken }
      sessionRef.current = next
      setSession(next)
      setAuthReady(true)
      return next
    } catch (error) {
      setLoginError(error.message || "Unable to register")
      throw error
    } finally {
      setLoggingIn(false)
    }
  }, [])

  const logout = useCallback(async () => {
    try {
      await logoutRequest()
    } finally {
      clearSession()
    }
  }, [clearSession])

  const authenticatedFetch = useCallback(async (url, options = {}) => {
    const current = sessionRef.current
    if (!current) throw new Error("You are not signed in")

    const makeRequest = (accessToken) => fetch(url, {
      ...options,
      credentials: "include",
      headers: { ...(options.headers || {}), Authorization: `Bearer ${accessToken}` },
    })

    let response = await makeRequest(current.accessToken)
    if (response.status === 401) {
      try {
        const refreshed = await refresh()
        response = await makeRequest(refreshed.accessToken)
      } catch {
        clearSession()
      }
    }
    return response
  }, [clearSession, refresh])

  return (
    <AuthContext.Provider value={{ session, authReady, login, register, logout, refresh, authenticatedFetch, loginError, loggingIn }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
