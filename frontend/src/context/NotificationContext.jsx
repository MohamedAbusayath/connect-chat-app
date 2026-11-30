import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"

const NotificationContext = createContext(null)
const TOAST_DURATION = 5000

export function NotificationProvider({ children }) {
  const [notifications, setNotifications] = useState([])
  const [toasts, setToasts] = useState([])
  const [activeConversationId, setActiveConversationState] = useState(null)
  const [desktopEnabled, setDesktopEnabled] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const seenMessageIdsRef = useRef(new Set())
  const activeConversationRef = useRef(null)
  const openConversationHandlerRef = useRef(null)
  const toastTimersRef = useRef(new Map())

  useEffect(() => () => {
    for (const timer of toastTimersRef.current.values()) window.clearTimeout(timer)
    toastTimersRef.current.clear()
  }, [])

  const dismissToast = useCallback((toastId) => {
    const timer = toastTimersRef.current.get(toastId)
    if (timer) window.clearTimeout(timer)
    toastTimersRef.current.delete(toastId)
    setToasts((current) => current.filter((toast) => toast.id !== toastId))
  }, [])

  const playSound = useCallback(() => {
    if (!soundEnabled || typeof window === "undefined") return
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext
      if (!AudioContextClass) return
      const context = new AudioContextClass()
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.type = "sine"
      oscillator.frequency.value = 660
      gain.gain.setValueAtTime(0.035, context.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.14)
      oscillator.connect(gain)
      gain.connect(context.destination)
      oscillator.onended = () => context.close()
      oscillator.start()
      oscillator.stop(context.currentTime + 0.14)
    } catch (error) {
      console.warn("Unable to play notification sound", error)
    }
  }, [soundEnabled])

  const setActiveConversationId = useCallback((conversationId) => {
    activeConversationRef.current = conversationId
    setActiveConversationState(conversationId)
  }, [])

  const markConversationRead = useCallback((conversationId) => {
    setNotifications((current) => current.map((item) =>
      item.conversationId === conversationId ? { ...item, unread: false } : item))
  }, [])

  const openConversation = useCallback((conversationId) => {
    markConversationRead(conversationId)
    setActiveConversationId(conversationId)
    openConversationHandlerRef.current?.(conversationId)
  }, [markConversationRead, setActiveConversationId])

  const receiveMessage = useCallback((message, conversation) => {
    const messageKey = `${message.conversationId}:${message.id}`
    if (seenMessageIdsRef.current.has(messageKey)) return false
    seenMessageIdsRef.current.add(messageKey)

    const notification = {
      id: messageKey,
      messageId: message.id,
      conversationId: message.conversationId,
      title: conversation?.name || `Conversation ${message.conversationId}`,
      senderId: message.senderId,
      preview: message.message,
      createdAt: message.createdAt,
      unread: true,
    }
    const isViewingConversation =
      activeConversationRef.current === message.conversationId
      && document.visibilityState === "visible"
    if (!isViewingConversation) {
      setNotifications((current) => [notification, ...current])
      const toast = { ...notification, toastId: messageKey }
      setToasts((current) => [toast, ...current.filter((item) => item.toastId !== messageKey)])
      const timer = window.setTimeout(() => dismissToast(messageKey), TOAST_DURATION)
      toastTimersRef.current.set(messageKey, timer)
      playSound()
    }

    if (
      desktopEnabled
      && "Notification" in window
      && Notification.permission === "granted"
      && (document.visibilityState !== "visible" || !document.hasFocus())
    ) {
      const browserNotification = new Notification(notification.title, {
        body: `${notification.senderId}: ${notification.preview}`,
        tag: messageKey,
      })
      browserNotification.onclick = () => {
        window.focus()
        openConversation(message.conversationId)
        browserNotification.close()
      }
    }

    return true
  }, [desktopEnabled, dismissToast, openConversation, playSound])

  const markRead = useCallback((notificationId) => {
    setNotifications((current) => current.map((item) => {
      return item.id === notificationId ? { ...item, unread: false } : item
    }))
  }, [])

  const markAllRead = useCallback(() => {
    setNotifications((current) => current.map((item) => ({ ...item, unread: false })))
  }, [])

  const registerOpenConversationHandler = useCallback((handler) => {
    openConversationHandlerRef.current = handler
    return () => {
      if (openConversationHandlerRef.current === handler) openConversationHandlerRef.current = null
    }
  }, [])

  const enableDesktop = useCallback(async () => {
    if (!("Notification" in window)) return false
    const permission = Notification.permission === "granted"
      ? "granted"
      : await Notification.requestPermission()
    const enabled = permission === "granted"
    setDesktopEnabled(enabled)
    return enabled
  }, [])

  const toggleDesktop = useCallback(async () => {
    if (desktopEnabled) {
      setDesktopEnabled(false)
      return false
    }
    return enableDesktop()
  }, [desktopEnabled, enableDesktop])

  const clearUserNotifications = useCallback(() => {
    for (const timer of toastTimersRef.current.values()) window.clearTimeout(timer)
    toastTimersRef.current.clear()
    seenMessageIdsRef.current.clear()
    setNotifications([])
    setToasts([])
    setActiveConversationId(null)
  }, [setActiveConversationId])

  const unreadByConversation = useMemo(() => notifications.reduce((counts, item) => {
    if (item.unread) counts[item.conversationId] = (counts[item.conversationId] || 0) + 1
    return counts
  }, {}), [notifications])

  const unreadNotificationCount = useMemo(
    () => notifications.reduce((count, item) => count + Number(item.unread), 0),
    [notifications],
  )

  return (
    <NotificationContext.Provider value={{
      notifications,
      toasts,
      unreadNotificationCount,
      unreadByConversation,
      activeConversationId,
      setActiveConversationId,
      registerOpenConversationHandler,
      openConversation,
      desktopEnabled,
      soundEnabled,
      setSoundEnabled,
      toggleDesktop,
      receiveMessage,
      dismissToast,
      markRead,
      markAllRead,
      markConversationRead,
      clearUserNotifications,
    }}>
      {children}
    </NotificationContext.Provider>
  )
}

export function useNotifications() {
  return useContext(NotificationContext)
}
