import { AuthProvider, useAuth } from "./context/AuthContext"
import { NotificationProvider } from "./context/NotificationContext"
import { ChatProvider } from "./context/ChatContext"
import LoginPage from "./components/LoginPage"
import AppShell from "./components/AppShell"

function AppContent() {
  const { session, authReady } = useAuth()
  if (!authReady) {
    return <main className="grid min-h-full place-items-center text-sm text-slate-500">Checking your session...</main>
  }
  return session ? <AppShell /> : <LoginPage />
}

export default function App() {
  return (
    <AuthProvider>
      <NotificationProvider>
        <ChatProvider>
          <AppContent />
        </ChatProvider>
      </NotificationProvider>
    </AuthProvider>
  )
}
