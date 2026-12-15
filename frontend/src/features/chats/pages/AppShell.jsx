import { useCallback, useEffect, useRef, useState } from "react"
import {
  ArrowLeft, Bell, ChevronDown, Circle, Info, LogOut, MessageCircle, X,
  Search, Send, Settings, Volume2, VolumeX, Plus, LoaderCircle, Store, Package, User,
} from "lucide-react"
import StoresPage from "../../stores/pages/StoresPage"
import StorefrontPage from "../../stores/pages/StorefrontPage"
import OrderEventMessage from "../components/OrderEventMessage"
import OrderTrackingModal from "../components/OrderTrackingModal"
import OrdersPage from "../../orders/pages/OrdersPage"
import ProfilePage from "../../profile/pages/ProfilePage"
import SellerOnboardingPage from "../../seller/pages/SellerOnboardingPage"
import SellerDashboardPage from "../../seller/pages/SellerDashboardPage"
import { useAuth } from "../../../context/AuthContext"
import { useChat } from "../../../context/ChatContext"
import { useNotifications } from "../../../context/NotificationContext"
import { searchUsersRequest } from "../../../services/api"
import "./AppShell.css"

function initials(name = "") {
  return String(name).replace(/[^a-zA-Z0-9]/g, "").slice(0, 2).toUpperCase()
}

function timeLabel(value) {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const now = new Date()
  if (date.toDateString() === now.toDateString()) return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  return date.toLocaleDateString([], { month: "short", day: "numeric" })
}

export default function AppShell() {
  const { session, logout, authenticatedFetch } = useAuth()
  const chat = useChat()
  const notifications = useNotifications()
  const { selectConversation } = chat
  const { registerOpenConversationHandler, setActiveConversationId } = notifications
  const [search, setSearch] = useState("")
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [mobileChatOpen, setMobileChatOpen] = useState(false)
  const [newChatOpen, setNewChatOpen] = useState(false)
  const [activeSection, setActiveSection] = useState("chats")
  const [selectedStore, setSelectedStore] = useState(null)
  const [trackingOrderId, setTrackingOrderId] = useState(null)
  const [userSearch, setUserSearch] = useState("")
  const [userResults, setUserResults] = useState([])
  const [userSearchLoading, setUserSearchLoading] = useState(false)
  const [userSearchError, setUserSearchError] = useState("")
  const [startingUserId, setStartingUserId] = useState(null)
  const [text, setText] = useState("")
  const [sendError, setSendError] = useState("")
  const [sending, setSending] = useState(false)
  const messageEndRef = useRef(null)
  const messageScrollRef = useRef(null)
  const [showScrollButton, setShowScrollButton] = useState(false)
  const normalizedUserSearch = userSearch.trim()
  const closeNewChat = useCallback(() => {
    setNewChatOpen(false)
    setUserSearch("")
    setUserResults([])
    setUserSearchLoading(false)
    setUserSearchError("")
    setStartingUserId(null)
  }, [])

  useEffect(() => {
    if (!newChatOpen || !normalizedUserSearch) return undefined
    let cancelled = false
    const timer = window.setTimeout(async () => {
      setUserSearchLoading(true)
      setUserSearchError("")
      try {
        const users = await searchUsersRequest(session.accessToken, normalizedUserSearch, authenticatedFetch)
        if (!cancelled) {
          setUserResults(users.filter((user) => String(user.id) !== String(session.userId)))
        }
      } catch (error) {
        if (!cancelled) setUserSearchError(error.message || "Could not search users")
      } finally {
        if (!cancelled) setUserSearchLoading(false)
      }
    }, 250)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [authenticatedFetch, newChatOpen, normalizedUserSearch, session.accessToken, session.userId])

  useEffect(() => {
    if (!newChatOpen) return undefined
    const handleKeyDown = (event) => {
      if (event.key === "Escape") closeNewChat()
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [closeNewChat, newChatOpen])

  async function handleStartConversation(user) {
    setStartingUserId(user.id)
    setUserSearchError("")
    try {
      await chat.startConversation(user)
      closeNewChat()
      setMobileChatOpen(true)
    } catch (error) {
      setUserSearchError(error.message || "Could not start conversation")
      setStartingUserId(null)
    }
  }

  const messages = chat.messagesByConversation[chat.selectedId] || []
  const selected = chat.selectedConversation
  const conversationReady = Boolean(
    selected && chat.connectionStatus === "Connected" && chat.joined.has(selected.id),
  )
  const sortedConversations = [...chat.conversations].sort((a, b) => {
    const aLast = chat.messagesByConversation[a.id]?.at(-1)?.createdAt || ""
    const bLast = chat.messagesByConversation[b.id]?.at(-1)?.createdAt || ""
    return bLast.localeCompare(aLast)
  })
  const filtered = sortedConversations.filter((conversation) =>
    conversation.name.toLowerCase().includes(search.toLowerCase()))

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ block: "end" })
  }, [messages.length, chat.selectedId])

  const openConversation = useCallback((conversationId) => {
    selectConversation(conversationId)
    setMobileChatOpen(true)
    setNotificationsOpen(false)
  }, [selectConversation])

  useEffect(
    () => registerOpenConversationHandler(openConversation),
    [registerOpenConversationHandler, openConversation],
  )

  useEffect(() => {
    const updateActiveConversation = () => {
      const isMobileList = !window.matchMedia("(min-width: 768px)").matches && !mobileChatOpen
      setActiveConversationId(isMobileList ? null : chat.selectedId)
    }
    updateActiveConversation()
    window.addEventListener("resize", updateActiveConversation)
    return () => window.removeEventListener("resize", updateActiveConversation)
  }, [chat.selectedId, mobileChatOpen, setActiveConversationId])

  async function handleSend(event) {
    event.preventDefault()
    if (!text.trim() || !selected) return
    setSending(true)
    setSendError("")
    try {
      await chat.sendMessage(selected.id, text)
      setText("")
    } catch (error) {
      setSendError(error.message)
    } finally {
      setSending(false)
    }
  }

  async function handleLogout() {
    chat.clearChatState()
    notifications.clearUserNotifications()
    await logout()
  }

  function handleScroll() {
    const element = messageScrollRef.current
    if (!element) return
    setShowScrollButton(element.scrollHeight - element.scrollTop - element.clientHeight > 160)
  }

  return (
    <div className="workspace-app h-full flex flex-col md:flex-row overflow-hidden bg-white">
      <aside className="workspace-rail hidden md:flex w-20 shrink-0 flex-col items-center border-r border-slate-200 bg-slate-50/80 py-4">
        <div className="workspace-rail__brand w-10 h-10 rounded-xl bg-emerald-600 text-white grid place-items-center shadow-sm" title="Connect">
          <MessageCircle size={20} />
        </div>
        <nav className="workspace-rail__nav mt-6 flex w-full flex-col items-center gap-1.5 px-2" aria-label="Primary navigation">
          {[
            { id: "chats", label: "Chats", icon: MessageCircle },
            { id: "stores", label: "Stores", icon: Store },
            { id: "orders", label: "Orders", icon: Package },
            { id: "profile", label: "Profile", icon: User },
          ].map(({ id, label, icon: Icon }) => {
            const active = activeSection === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveSection(id)}
                className={`workspace-rail__item relative flex w-full flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-medium transition ${
                  active
                    ? "workspace-rail__item--active bg-emerald-50 text-emerald-700 shadow-sm ring-1 ring-emerald-200"
                    : "text-slate-500 hover:bg-white hover:text-slate-800"
                }`}
                title={label}
                aria-label={label}
                aria-current={active ? "page" : undefined}
              >
                <Icon size={18} />
                <span>{label}</span>
              </button>
            )
          })}
          <button
            type="button"
            onClick={() => setNotificationsOpen(true)}
            className="workspace-rail__item relative mt-2 flex w-full flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-medium text-slate-500 transition hover:bg-white hover:text-slate-800"
            title="Notifications"
            aria-label="Notifications"
          >
            <Bell size={18} />
            <span>Alerts</span>
            {notifications.unreadNotificationCount > 0 && (
              <span className="absolute right-2 top-1 min-w-4 h-4 rounded-full bg-emerald-600 px-1 text-[9px] font-semibold leading-4 text-white">
                {notifications.unreadNotificationCount > 99 ? "99+" : notifications.unreadNotificationCount}
              </span>
            )}
          </button>
        </nav>
        <div className="workspace-profile mt-auto flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveSection("profile")}
            className="relative"
            title={session.userId}
            aria-label="Open profile"
          >
            <div className="workspace-profile__avatar w-9 h-9 rounded-full bg-emerald-700 text-white grid place-items-center text-xs font-semibold">
              {initials(session.userId)}
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 border-2 border-slate-50" />
          </button>
          <button onClick={handleLogout} className="workspace-rail__item w-9 h-9 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-white grid place-items-center" title="Log out" aria-label="Log out">
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      {activeSection === "stores" && !selectedStore && (
        <StoresPage onOpenStore={(store) => setSelectedStore(store)} />
      )}
      {activeSection === "stores" && selectedStore && (
        <StorefrontPage slug={selectedStore.slug} onBack={() => setSelectedStore(null)} />
      )}
      {activeSection === "orders" && <OrdersPage onBrowseStores={() => setActiveSection("stores")} />}
      {activeSection === "profile" && (
        <ProfilePage
          onLogout={handleLogout}
          onOpenSeller={(hasShop) => setActiveSection(hasShop ? "seller-dashboard" : "seller")}
        />
      )}
      {activeSection === "seller" && (
        <SellerOnboardingPage
          onBack={() => setActiveSection("profile")}
          onOpenDashboard={() => setActiveSection("seller-dashboard")}
        />
      )}
      {activeSection === "seller-dashboard" && (
        <SellerDashboardPage
          onBackToChats={() => setActiveSection("chats")}
          onOpenOnboarding={() => setActiveSection("seller")}
        />
      )}

      {activeSection === "chats" && (
      <div className="flex-1 min-h-0 flex overflow-hidden">

      <aside className={`workspace-sidebar ${mobileChatOpen ? "hidden" : "flex"} md:flex w-full md:w-[300px] lg:w-[320px] shrink-0 flex-col border-r border-slate-200 bg-white`}>
        <div className="workspace-sidebar__header h-[72px] flex items-end justify-between px-5 pb-3">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-slate-950">Messages</h1>
            <button
              type="button"
              onClick={() => setNewChatOpen(true)}
              className="workspace-new-chat grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
              aria-label="New chat"
              title="New chat"
            >
              <Plus size={17} />
            </button>
          </div>
          <button onClick={() => setNotificationsOpen(true)} className="workspace-mobile-notifications md:hidden relative w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100 grid place-items-center" title="Notifications" aria-label="Notifications">
            <Bell size={18} />
            {notifications.unreadNotificationCount > 0 && (
              <span className="absolute -right-1 -top-1 min-w-4 h-4 rounded-full bg-indigo-600 px-1 text-[9px] font-semibold leading-4 text-white">
                {notifications.unreadNotificationCount > 99 ? "99+" : notifications.unreadNotificationCount}
              </span>
            )}
          </button>
        </div>
        <div className="px-4 pb-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search conversations"
              className="workspace-search w-full h-10 rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm outline-none focus:border-indigo-400 focus:ring-3 focus:ring-indigo-100"
              aria-label="Search conversations"
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-2 pb-3">
          {filtered.map((conversation) => {
            const conversationMessages = chat.messagesByConversation[conversation.id] || []
            const lastMessage = conversationMessages.at(-1)
            const active = conversation.id === chat.selectedId
            return (
              <button
                key={conversation.id}
                onClick={() => openConversation(conversation.id)}
                className={`workspace-conversation w-full flex items-center gap-3 rounded-lg px-3 py-3 text-left transition ${active ? "workspace-conversation--active bg-indigo-50" : "hover:bg-slate-50"}`}
                aria-current={active ? "true" : undefined}
              >
                <div className="workspace-avatar w-11 h-11 shrink-0 rounded-full text-white grid place-items-center text-sm font-semibold">
                  {initials(conversation.name)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`truncate text-sm ${active ? "font-semibold text-slate-950" : "font-medium text-slate-800"}`}>{conversation.name}</span>
                    {lastMessage && <span className="shrink-0 text-[11px] text-slate-400">{timeLabel(lastMessage.createdAt)}</span>}
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="truncate text-xs text-slate-500">{lastMessage?.message || "No messages yet"}</span>
                    {(notifications.unreadByConversation[conversation.id] || 0) > 0 && (
                      <span className="workspace-unread shrink-0 min-w-5 h-5 px-1.5 rounded-full bg-indigo-600 text-white grid place-items-center text-[10px] font-semibold">
                        {notifications.unreadByConversation[conversation.id]}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            )
          })}
          {filtered.length === 0 && <p className="px-3 py-8 text-center text-sm text-slate-400">No conversations found</p>}
        </div>
        <div className="md:hidden border-t border-slate-200 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="workspace-profile__avatar w-8 h-8 rounded-full bg-slate-800 text-white grid place-items-center text-xs">{initials(session.userId)}</div>
            <span className="text-sm font-medium">{session.userId}</span>
          </div>
          <button onClick={handleLogout} className="workspace-rail__item w-9 h-9 rounded-lg text-slate-400 hover:bg-slate-100 grid place-items-center" title="Log out" aria-label="Log out"><LogOut size={17} /></button>
        </div>
      </aside>

      <main className={`workspace-chat ${mobileChatOpen ? "workspace-chat--open flex" : "hidden"} md:flex flex-1 min-w-0 flex-col bg-[#fbfcfe]`}>
        {selected ? (
          <>
            <header className="workspace-chat__header h-[72px] shrink-0 px-3 sm:px-5 border-b border-slate-200 bg-white flex items-center">
              <button onClick={() => setMobileChatOpen(false)} className="workspace-icon-button md:hidden w-9 h-9 mr-1 rounded-lg text-slate-500 hover:bg-slate-100 grid place-items-center" title="Back" aria-label="Back to conversations">
                <ArrowLeft size={19} />
              </button>
              <div className="workspace-avatar workspace-avatar--header w-10 h-10 shrink-0 rounded-full text-white grid place-items-center text-sm font-semibold">
                {initials(selected.name)}
              </div>
              <div className="ml-3 min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="workspace-chat__title truncate text-sm font-semibold text-slate-950">{selected.name}</h2>
                  <span className="hidden sm:inline text-xs text-slate-400">#{selected.id}</span>
                </div>
                <p className={`workspace-status mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 ${chat.connectionStatus === "Connected" ? "workspace-status--connected" : ""}`}>
                  <Circle size={7} fill="currentColor" />
                  {chat.connectionStatus}
                </p>
              </div>
              <div className="ml-auto flex items-center gap-1">
                <button onClick={() => setNotificationsOpen(true)} className="workspace-icon-button relative w-9 h-9 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 grid place-items-center" title="Notifications" aria-label="Notifications">
                  <Bell size={17} />
                  {notifications.unreadNotificationCount > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 min-w-4 h-4 rounded-full bg-indigo-600 px-1 text-[9px] font-semibold leading-4 text-white">
                      {notifications.unreadNotificationCount > 99 ? "99+" : notifications.unreadNotificationCount}
                    </span>
                  )}
                </button>
                <button className="workspace-icon-button w-9 h-9 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 grid place-items-center" title="Conversation information" aria-label="Conversation information"><Info size={17} /></button>
              </div>
            </header>

            <div ref={messageScrollRef} onScroll={handleScroll} className="workspace-messages relative flex-1 overflow-y-auto px-4 sm:px-8 py-5">
              {chat.loading[selected.id] && messages.length === 0 ? (
                <div className="space-y-4 max-w-2xl mx-auto">
                  {[0, 1, 2].map((item) => (
                    <div key={item} className={`flex ${item === 1 ? "justify-end" : ""}`}>
                      <div className="w-2/5 h-12 rounded-2xl bg-slate-100 animate-pulse" />
                    </div>
                  ))}
                </div>
              ) : chat.errors[selected.id] ? (
                <div className="workspace-message-state h-full grid place-items-center">
                  <div className="text-center">
                    <p className="text-sm text-slate-600">{chat.errors[selected.id]}</p>
                    <button onClick={() => chat.recoverMessages(selected.id)} className="workspace-link mt-3 text-sm font-medium text-indigo-600 hover:text-indigo-700">Try again</button>
                  </div>
                </div>
              ) : messages.length === 0 ? (
                <div className="workspace-message-state h-full grid place-items-center text-center">
                  <div>
                    <div className="workspace-avatar workspace-avatar--empty w-12 h-12 mx-auto rounded-full text-white grid place-items-center text-sm font-semibold">{initials(selected.name)}</div>
                    <h3 className="mt-3 text-sm font-semibold text-slate-800">Start a conversation</h3>
                    <p className="mt-1 text-xs text-slate-500">Send the first message to {selected.name}.</p>
                  </div>
                </div>
              ) : (
                <div className="max-w-3xl mx-auto space-y-3">
                  {messages.map((message, index) => {
                    const own = message.senderId === session.userId
                    const previous = messages[index - 1]
                    const showDate = !previous || new Date(previous.createdAt).toDateString() !== new Date(message.createdAt).toDateString()
                    const grouped = Boolean(previous && previous.senderId === message.senderId && !showDate)
                    return (
                      <div key={message.id} className={`workspace-message-row ${grouped ? "workspace-message-row--grouped" : ""}`}>
                        {showDate && (
                          <div className="flex items-center gap-3 my-5">
                            <div className="h-px flex-1 bg-slate-100" />
                            <span className="text-[11px] font-medium text-slate-400">
                              {new Date(message.createdAt).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}
                            </span>
                            <div className="h-px flex-1 bg-slate-100" />
                          </div>
                        )}
                        {message.messageType === "order_event" ? (
                          <OrderEventMessage
                            message={message}
                            onViewOrders={() => setActiveSection("orders")}
                            onTrackOrder={(orderId) => setTrackingOrderId(orderId)}
                          />
                        ) : (
                        <div className={`flex ${own ? "justify-end" : "justify-start"}`}>
                          <div className={`max-w-[82%] sm:max-w-[70%] ${own ? "items-end" : "items-start"} flex flex-col`}>
                            {!own && !grouped && (
                              <span className="workspace-message__sender mb-1 ml-1 text-[11px] font-medium text-slate-500">{message.senderId}</span>
                            )}
                            <div className={`workspace-message__bubble rounded-2xl px-4 py-2.5 text-[15px] leading-6 ${own ? "workspace-message__bubble--sent rounded-br-md bg-indigo-600 text-white" : "workspace-message__bubble--received rounded-bl-md bg-slate-100 text-slate-800"} ${grouped ? "workspace-message__bubble--grouped" : ""}`}>
                              {message.message}
                            </div>
                            <span className="workspace-message__time mt-1 px-1 text-[10px] text-slate-400">
                              {new Date(message.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </span>
                          </div>
                        </div>
                        )}
                      </div>
                    )
                  })}
                  <div ref={messageEndRef} />
                </div>
              )}
              {showScrollButton && (
                <button onClick={() => messageEndRef.current?.scrollIntoView({ behavior: "smooth" })} className="workspace-scroll-button sticky bottom-3 float-right w-9 h-9 rounded-full border border-slate-200 bg-white text-slate-600 shadow-md grid place-items-center" title="Scroll to latest" aria-label="Scroll to latest">
                  <ChevronDown size={17} />
                </button>
              )}
            </div>

            <div className="workspace-composer shrink-0 border-t border-slate-200 bg-white px-3 sm:px-5 py-3">
              {sendError && <p role="alert" className="mb-2 text-xs text-red-600">{sendError}</p>}
              <form onSubmit={handleSend} className="workspace-composer__form max-w-3xl mx-auto flex items-end gap-2">
                <div className="relative flex-1">
                  <textarea
                    value={text}
                    onChange={(event) => { setText(event.target.value); setSendError("") }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault()
                        handleSend(event)
                      }
                    }}
                    rows={1}
                    maxLength={1000}
                    disabled={!conversationReady}
                    placeholder={chat.connectionStatus !== "Connected" ? "Waiting for connection..." : conversationReady ? "Type a message..." : "Joining conversation..."}
                    className="workspace-composer__input block w-full max-h-32 resize-none rounded-xl border border-slate-300 px-4 py-3 pr-16 text-sm outline-none focus:border-indigo-400 focus:ring-3 focus:ring-indigo-100 disabled:bg-slate-50"
                  />
                  {text.length >= 900 && <span className="absolute right-3 bottom-3 text-[10px] text-slate-400">{text.length}/1000</span>}
                </div>
                <button
                  type="submit"
                  disabled={!text.trim() || sending || !conversationReady}
                  className="workspace-send w-11 h-11 shrink-0 rounded-xl bg-indigo-600 text-white grid place-items-center shadow-sm hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed"
                  title="Send message"
                >
                  <Send size={18} />
                </button>
              </form>
            </div>
          </>
        ) : (
          <div className="h-full hidden md:grid place-items-center text-sm text-slate-400">Select a conversation</div>
        )}
      </main>

      {notificationsOpen && (
        <>
          <button className="workspace-overlay fixed inset-0 z-40 bg-slate-950/10" onClick={() => setNotificationsOpen(false)} aria-label="Close notifications" />
          <aside className="workspace-notifications fixed right-0 top-0 z-50 flex h-full w-full max-w-[380px] flex-col border-l border-slate-200 bg-white shadow-xl">
            <div className="workspace-notifications__header h-[72px] px-5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-slate-950">Notifications</h2>
                <p className="mt-0.5 text-xs text-slate-400">Your recent messages</p>
              </div>
              <div className="flex items-center gap-1">
                {notifications.unreadNotificationCount > 0 && (
                  <button onClick={notifications.markAllRead} className="rounded-md px-2 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50">
                    Mark all as read
                  </button>
                )}
                <button onClick={() => setSettingsOpen((value) => !value)} className="workspace-icon-button w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100 grid place-items-center" title="Notification settings" aria-label="Notification settings"><Settings size={17} /></button>
                <button onClick={() => setNotificationsOpen(false)} className="workspace-icon-button w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100 grid place-items-center" title="Close notifications" aria-label="Close notifications"><X size={17} /></button>
              </div>
            </div>
            {settingsOpen && (
              <div className="workspace-notifications__settings border-b border-slate-200 px-5 py-4 space-y-3">
                <button onClick={notifications.toggleDesktop} className="w-full flex items-center justify-between text-sm">
                  <span className="text-slate-700">Desktop notifications</span>
                  <span className={`workspace-toggle w-9 h-5 rounded-full p-0.5 transition ${notifications.desktopEnabled ? "bg-indigo-600" : "bg-slate-300"}`}>
                    <span className={`block w-4 h-4 rounded-full bg-white transition ${notifications.desktopEnabled ? "translate-x-4" : ""}`} />
                  </span>
                </button>
                {"Notification" in window && Notification.permission === "denied" && (
                  <p className="text-xs text-amber-700">Notifications are blocked by your browser. Allow them in site settings to enable desktop alerts.</p>
                )}
                {!("Notification" in window) && (
                  <p className="text-xs text-slate-500">Desktop notifications are not supported by this browser.</p>
                )}
                <button onClick={() => notifications.setSoundEnabled((value) => !value)} className="w-full flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 text-slate-700">{notifications.soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />} Notification sound</span>
                  <span className={`workspace-toggle w-9 h-5 rounded-full p-0.5 transition ${notifications.soundEnabled ? "bg-indigo-600" : "bg-slate-300"}`}>
                    <span className={`block w-4 h-4 rounded-full bg-white transition ${notifications.soundEnabled ? "translate-x-4" : ""}`} />
                  </span>
                </button>
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              {notifications.notifications.length === 0 ? (
                <div className="h-full grid place-items-center text-sm text-slate-400">No notifications</div>
              ) : (
                notifications.notifications.map((item) => (
                  <button key={item.id} onClick={() => notifications.openConversation(item.conversationId)} className={`workspace-notification-item w-full rounded-lg px-3 py-3 text-left transition hover:bg-slate-50 ${item.unread ? "workspace-notification-item--unread bg-indigo-50/50" : ""}`}>
                    <div className="flex items-start gap-3">
                      <span className={`mt-1.5 w-2 h-2 shrink-0 rounded-full ${item.unread ? "bg-indigo-600" : "bg-transparent"}`} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-3">
                          <p className="truncate text-sm font-semibold text-slate-800">{item.title}</p>
                          <span className="shrink-0 text-[10px] text-slate-400">{timeLabel(item.createdAt)}</span>
                        </div>
                        <p className="mt-1 text-xs font-medium text-slate-600">{item.senderId}</p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">{item.preview}</p>
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </aside>
        </>
      )}

      {newChatOpen && (
        <>
          <button
            type="button"
            className="workspace-overlay fixed inset-0 z-[70] bg-slate-950/30"
            onClick={closeNewChat}
            aria-label="Close new chat dialog"
          />
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-chat-title"
            className="workspace-dialog fixed left-1/2 top-1/2 z-[80] flex max-h-[min(620px,calc(100vh-32px))] w-[min(440px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <header className="workspace-dialog__header flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 id="new-chat-title" className="font-semibold text-slate-950">Start a conversation</h2>
                <p className="mt-1 text-xs text-slate-500">Find someone by name or email.</p>
              </div>
              <button
                type="button"
                onClick={closeNewChat}
                className="workspace-icon-button grid h-9 w-9 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </header>
            <div className="border-b border-slate-100 p-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input
                  autoFocus
                  type="search"
                  value={userSearch}
                  onChange={(event) => {
                    setUserSearch(event.target.value)
                    setUserResults([])
                    setUserSearchError("")
                    setUserSearchLoading(false)
                  }}
                  placeholder="Search users"
                  aria-label="Search users"
                  className="workspace-search h-11 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-3 focus:ring-indigo-100"
                />
              </div>
            </div>
            <div className="min-h-36 flex-1 overflow-y-auto p-2">
              {userSearchLoading ? (
                <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
                  <LoaderCircle size={17} className="animate-spin" /> Searching users...
                </div>
              ) : userSearchError ? (
                <p role="alert" className="px-4 py-8 text-center text-sm text-red-600">{userSearchError}</p>
              ) : !normalizedUserSearch ? (
                <p className="px-4 py-8 text-center text-sm text-slate-400">Type a name or email to find people.</p>
              ) : userResults.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-slate-400">No users found.</p>
              ) : (
                userResults.map((user) => (
                  <button
                    key={user.id}
                    type="button"
                    disabled={startingUserId !== null}
                    onClick={() => handleStartConversation(user)}
                    className="workspace-user-result flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition hover:bg-indigo-50 disabled:cursor-wait disabled:opacity-60"
                  >
                    {user.profilePicture ? (
                      <img src={user.profilePicture} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" />
                    ) : (
                      <span className="workspace-avatar workspace-avatar--result grid h-11 w-11 shrink-0 place-items-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700">
                        {initials(user.name || user.email || "?")}
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-900">{user.name}</span>
                      <span className="mt-0.5 block truncate text-xs text-slate-500">{user.email}</span>
                    </span>
                    {startingUserId === user.id && <LoaderCircle size={17} className="animate-spin text-indigo-600" />}
                  </button>
                ))
              )}
            </div>
          </section>
        </>
      )}

      <div className="fixed right-3 top-3 z-[60] flex w-[min(360px,calc(100vw-24px))] flex-col gap-2 sm:right-5 sm:top-5">
        {notifications.toasts.map((toast) => (
          <div key={toast.toastId} className="workspace-toast toast-enter flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-lg ring-1 ring-black/[0.03]">
            <button onClick={() => notifications.openConversation(toast.conversationId)} className="min-w-0 flex-1 text-left" aria-label={`Open ${toast.title} message from ${toast.senderId}`}>
              <div className="flex items-center justify-between gap-3">
                <p className="truncate text-sm font-semibold text-slate-900">{toast.title}</p>
                <span className="shrink-0 text-[10px] text-slate-400">{timeLabel(toast.createdAt)}</span>
              </div>
              <p className="mt-1 text-xs font-medium text-indigo-700">{toast.senderId}</p>
              <p className="mt-0.5 truncate text-sm text-slate-600">{toast.preview}</p>
            </button>
            <button onClick={() => notifications.dismissToast(toast.toastId)} className="-mr-1 -mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Dismiss notification">
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
      </div>
      )}

      {!(activeSection === "chats" && mobileChatOpen) && (
        <nav
          className="md:hidden shrink-0 grid grid-cols-4 border-t border-slate-200 bg-white px-2 py-1.5"
          aria-label="Mobile navigation"
        >
          {[
            { id: "chats", label: "Chats", icon: MessageCircle },
            { id: "stores", label: "Stores", icon: Store },
            { id: "orders", label: "Orders", icon: Package },
            { id: "profile", label: "Profile", icon: User },
          ].map(({ id, label, icon: Icon }) => {
            const active = activeSection === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveSection(id)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium transition ${
                  active ? "text-emerald-600 bg-emerald-50/70" : "text-slate-500"
                }`}
                aria-label={label}
                aria-current={active ? "page" : undefined}
              >
                <Icon size={18} />
                <span>{label}</span>
              </button>
            )
          })}
        </nav>
      )}
      <OrderTrackingModal orderId={trackingOrderId} onClose={() => setTrackingOrderId(null)} />
    </div>
  )
}
