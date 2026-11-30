import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react"
import { loginRequest, logoutRequest, refreshRequest, registerRequest } from "../services/api"

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [authReady, setAuthReady] = useState(false)
  const [authInitializationError, setAuthInitializationError] = useState("")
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

    console.info("[auth] Refresh request started")
    const refreshPromise = (async () => {
      const current = sessionRef.current
      const data = await refreshRequest()
      if (!data.userId && !current?.userId) throw new Error("Session could not be restored")
      const updated = { ...current, userId: data.userId || current?.userId, accessToken: data.accessToken }
      sessionRef.current = updated
      setSession(updated)
      console.info("[auth] Refresh succeeded")
      return updated
    })().catch((error) => {
      console.warn("[auth] Refresh failed", { status: error.status || "network/server error" })
      if (error.status === 401) {
        if (sessionRef.current) console.info("[auth] Authentication invalidated")
        clearSession()
      }
      throw error
    }).finally(() => {
      refreshPromiseRef.current = null
    })
    refreshPromiseRef.current = refreshPromise
    return refreshPromise
  }, [clearSession])

  const initializeAuth = useCallback(async () => {
    setAuthInitializationError("")
    console.info("[auth] Initialization started")
    try {
      await refresh()
      console.info("[auth] Session restoration completed")
      setAuthReady(true)
    } catch (error) {
      if (error.status === 401) {
        console.info("[auth] Session restoration completed without a valid session")
        setAuthReady(true)
      } else {
        setAuthInitializationError("Unable to check your session right now. Check your connection and try again.")
      }
    }
  }, [refresh])

  useEffect(() => {
    let active = true
    const timer = window.setTimeout(() => {
      if (active) initializeAuth()
    }, 0)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [initializeAuth])

  const login = useCallback(async (userId, password) => {
    setLoggingIn(true)
    setLoginError("")
    try {
      const data = await loginRequest(userId, password)
      const next = { userId: data.userId, accessToken: data.accessToken }
      sessionRef.current = next
      setSession(next)
      setAuthInitializationError("")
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
      setAuthInitializationError("")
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
    console.info("[auth] Logout requested", { reason: "user initiated" })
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
      const latest = sessionRef.current
      const refreshed = latest?.accessToken !== current.accessToken
        ? latest
        : await refresh()
      if (refreshed?.accessToken) response = await makeRequest(refreshed.accessToken)
      if (response.status === 401) {
        clearSession()
        console.info("[auth] Authentication invalidated")
      }
    }
    return response
  }, [clearSession, refresh])

  return (
    <AuthContext.Provider value={{
      session,
      authReady,
      authInitializationError,
      retryAuthInitialization: initializeAuth,
      login,
      register,
      logout,
      refresh,
      authenticatedFetch,
      loginError,
      loggingIn,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
