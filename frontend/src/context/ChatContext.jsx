import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import { io } from "socket.io-client"
import {
  createDirectConversationRequest,
  getMessagesRequest,
  getConversationsRequest,
} from "../services/api"
import { useAuth } from "./AuthContext"
import { useNotifications } from "./NotificationContext"

const ChatContext = createContext(null)


function generateClientMessageId() {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }

  // Fallback for HTTP contexts
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);

    globalThis.crypto.getRandomValues(bytes);

    // Set UUID v4 version and variant bits
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;

    const hex = Array.from(bytes, byte =>
      byte.toString(16).padStart(2, '0')
    ).join('');

    return [
      hex.slice(0, 8),
      hex.slice(8, 12),
      hex.slice(12, 16),
      hex.slice(16, 20),
      hex.slice(20),
    ].join('-');
  }

  throw new Error('Secure random ID generation is unavailable. Use HTTPS.');
}

export function ChatProvider({ children }) {
  const { session, refresh, authenticatedFetch } = useAuth()
  const {
    receiveMessage,
    markConversationRead,
    unreadByConversation,
    clearUserNotifications,
    setActiveConversationId,
  } = useNotifications()
  const [socket, setSocket] = useState(null)
  const [connectionStatus, setConnectionStatus] = useState("Disconnected")
  const [selectedId, setSelectedId] = useState(null)
  const [messagesByConversation, setMessagesByConversation] = useState({})
  const [loading, setLoading] = useState({})
  const [errors, setErrors] = useState({})
  const [joined, setJoined] = useState(new Set())
  const [apiConversations, setApiConversations] = useState([])
  const selectedRef = useRef(null)
  const socketRef = useRef(null)
  const joinedRef = useRef(new Set())
  const messageIdsRef = useRef(new Set())
  const latestRef = useRef(null)
  const socketRefreshTokenRef = useRef(null)
  const hasConnectedRef = useRef(false)
  const notifyOnNextRecoveryRef = useRef(false)
  const accessToken = session?.accessToken
  const userId = session?.userId

  const conversations = useMemo(() => apiConversations.map((conversation) => ({
    id: String(conversation.id || conversation._id),
    name: conversation.name || conversation.groupName || "Conversation",
    color: "bg-indigo-500",
  })), [apiConversations])

  useEffect(() => {
    if (!session?.accessToken) {
      setApiConversations([])
      return
    }
    let cancelled = false
    getConversationsRequest(session.accessToken, authenticatedFetch)
      .then((items) => {
        if (!cancelled) {
          const normalized = items.map((item) => {
            const other = item.participants?.find((participant) =>
              String(participant.id || participant._id) !== session.userId)
            return {
              ...item,
              id: String(item.id || item._id),
              name: item.name || item.groupName || other?.name || "Conversation",
            }
          })
          setApiConversations((current) => {
            const merged = new Map(normalized.map((item) => [item.id, item]))
            current.forEach((item) => merged.set(String(item.id || item._id), item))
            return [...merged.values()]
          })
        }
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [authenticatedFetch, session?.accessToken, session?.userId])

  const mergeMessages = useCallback((conversationId, incoming) => {
    incoming.forEach((message) => messageIdsRef.current.add(`${conversationId}:${message.id}`))
    setMessagesByConversation((current) => {
      const combined = [...(current[conversationId] || []), ...incoming]
      const unique = new Map(combined.map((message) => [message.id, message]))
      return {
        ...current,
        [conversationId]: [...unique.values()].sort((a, b) =>
          new Date(a.createdAt) - new Date(b.createdAt)
          || String(a.id).localeCompare(String(b.id))),
      }
    })
  }, [])

  const recoverMessages = useCallback(async (conversationId, notifyNewMessages = false) => {
    if (!session) return
    setLoading((current) => ({ ...current, [conversationId]: true }))
    setErrors((current) => ({ ...current, [conversationId]: "" }))
    try {
      const existing = messagesByConversationRef.current[conversationId] || []
      const afterId = existing.at(-1)?.id || 0
      const messages = await getMessagesRequest(conversationId, session.accessToken, afterId, authenticatedFetch)
      const newIncomingMessages = notifyNewMessages
        ? messages.filter((message) =>
          message.senderId !== session.userId
          && !messageIdsRef.current.has(`${conversationId}:${message.id}`))
        : []
      mergeMessages(conversationId, messages)
      if (notifyNewMessages) {
        const conversation = conversations.find((item) => item.id === conversationId)
        if (conversation) newIncomingMessages.forEach((message) => receiveMessage(message, conversation))
      }
    } catch (error) {
      setErrors((current) => ({ ...current, [conversationId]: error.message }))
    } finally {
      setLoading((current) => ({ ...current, [conversationId]: false }))
    }
  }, [authenticatedFetch, conversations, mergeMessages, receiveMessage, session])

  const messagesByConversationRef = useRef(messagesByConversation)
  messagesByConversationRef.current = messagesByConversation

  const joinConversation = useCallback((conversationId) => {
    const activeSocket = socketRef.current
    if (!activeSocket?.connected) return Promise.resolve(false)
    return new Promise((resolve) => {
      activeSocket.emit("conversation:join", conversationId, (response) => {
        const successful = response?.status === "success"
        if (successful) {
          joinedRef.current.add(conversationId)
          setJoined(new Set(joinedRef.current))
        }
        resolve(successful)
      })
    })
  }, [])

  const selectConversation = useCallback(async (conversationId) => {
    selectedRef.current = conversationId
    setSelectedId(conversationId)
    setActiveConversationId(conversationId)
    markConversationRead(conversationId)
    await joinConversation(conversationId)
    await recoverMessages(conversationId)
  }, [joinConversation, markConversationRead, recoverMessages, setActiveConversationId])

  const startConversation = useCallback(async (user) => {
    if (!session?.accessToken) throw new Error("You are not signed in")
    const created = await createDirectConversationRequest(session.accessToken, user.id, authenticatedFetch)
    const id = String(created.id || created._id)
    const conversation = {
      ...created,
      id,
      name: user.name,
      color: "bg-indigo-500",
    }
    setApiConversations((current) => [
      conversation,
      ...current.filter((item) => String(item.id || item._id) !== id),
    ])
    await selectConversation(id)
    return conversation
  }, [authenticatedFetch, selectConversation, session])

  useEffect(() => {
    if (conversations[0] && selectedRef.current === null) {
      selectedRef.current = conversations[0].id
      setSelectedId(conversations[0].id)
    }
  }, [conversations])

  useEffect(() => {
    if (!accessToken || !userId) {
      socketRef.current?.disconnect()
      socketRef.current = null
      setSocket(null)
      setConnectionStatus("Disconnected")
      setSelectedId(null)
      selectedRef.current = null
      setMessagesByConversation({})
      setJoined(new Set())
      joinedRef.current.clear()
      messageIdsRef.current.clear()
      hasConnectedRef.current = false
      clearUserNotifications()
      return
    }

    const nextSocket = io(import.meta.env.VITE_SOCKET_URL , {
      auth: { token: accessToken },
      reconnection: true,
      reconnectionAttempts: 10,
    })
    socketRef.current = nextSocket
    setSocket(nextSocket)

    nextSocket.on("connect", () => {
      setConnectionStatus("Connected")
      notifyOnNextRecoveryRef.current = hasConnectedRef.current
      hasConnectedRef.current = true
    })
    nextSocket.on("disconnect", (reason) => {
      joinedRef.current.clear()
      setJoined(new Set())
      setConnectionStatus(reason === "io server disconnect" ? "Disconnected" : "Reconnecting")
      console.info("[socket] Disconnected", { reason })
    })
    nextSocket.on("reconnect_attempt", () => {
      setConnectionStatus("Reconnecting")
      console.info("[socket] Reconnecting")
    })
    nextSocket.on("connect_error", async (error) => {
      setConnectionStatus("Reconnecting")
      if (
        /unauthorized|invalid|expired|jwt/i.test(error.message || "")
        && socketRefreshTokenRef.current !== accessToken
      ) {
        socketRefreshTokenRef.current = accessToken
        try {
          const refreshed = await latestRef.current.refresh()
          nextSocket.auth = { token: refreshed.accessToken }
          nextSocket.disconnect().connect()
        } catch {
          setConnectionStatus("Disconnected")
        }
      }
    })
    nextSocket.on("message:new", (message) => {
      const messageKey = `${message.conversationId}:${message.id}`
      const wasAlreadyKnown = messageIdsRef.current.has(messageKey)
      latestRef.current.mergeMessages(message.conversationId, [message])
      const latest = latestRef.current
      if (!latest.session) return
      if (!wasAlreadyKnown && message.senderId !== latest.session.userId) {
        const conversation = latest.conversations.find((item) => item.id === message.conversationId)
        if (conversation) latest.receiveMessage(message, conversation)
      }
    })

    return () => {
      nextSocket.off()
      nextSocket.disconnect()
    }
  }, [accessToken, clearUserNotifications, userId])

  useEffect(() => {
    if (connectionStatus !== "Connected" || conversations.length === 0) return
    let active = true
    const shouldNotify = notifyOnNextRecoveryRef.current
    notifyOnNextRecoveryRef.current = false
    Promise.all(conversations.map(async (conversation) => {
      if (!joinedRef.current.has(conversation.id)) {
        await joinConversation(conversation.id)
      }
      if (active) await recoverMessages(conversation.id, shouldNotify)
    }))
    return () => { active = false }
  }, [connectionStatus, conversations, joinConversation, recoverMessages])

  latestRef.current = {
    session,
    conversations,
    refresh,
    mergeMessages,
    recoverMessages,
    joinConversation,
    receiveMessage,
  }

  const sendMessage = useCallback(async (conversationId, text) => {
    const trimmed = text.trim()
    if (!trimmed) throw new Error("Message cannot be empty")
    if (trimmed.length > 1000) throw new Error("Maximum message length is 1000 characters")
    const activeSocket = socketRef.current
    if (!activeSocket?.connected) throw new Error("You are disconnected")
    if (!joinedRef.current.has(conversationId)) throw new Error("Conversation is not ready")

    return new Promise((resolve, reject) => {
      activeSocket.emit("message:send", {
        conversationId,
        message: trimmed,
        clientMessageId: generateClientMessageId(),
      }, (response) => {
        if (response?.status !== "success") {
          reject(new Error(response?.error?.message || "Message could not be sent"))
          return
        }
        mergeMessages(conversationId, [response.data])
        resolve(response.data)
      })
    })
  }, [mergeMessages])

  const clearChatState = useCallback(() => {
    socketRef.current?.disconnect()
    setMessagesByConversation({})
    messageIdsRef.current.clear()
  }, [])

  return (
    <ChatContext.Provider value={{
      conversations, socket, connectionStatus, selectedId, selectedConversation:
        conversations.find((item) => item.id === selectedId) || null,
      messagesByConversation, unread: unreadByConversation, loading, errors, joined, selectConversation,
      startConversation, sendMessage, recoverMessages, clearChatState,
    }}>
      {children}
    </ChatContext.Provider>
  )
}

export function useChat() {
  return useContext(ChatContext)
}
