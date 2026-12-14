import { AuthProvider, useAuth } from "./context/AuthContext"
import { NotificationProvider } from "./context/NotificationContext"
import { ChatProvider } from "./context/ChatContext"
import LoginPage from "./features/auth/pages/LoginPage"
import AppShell from "./features/chats/pages/AppShell"

function AppContent() {
  const { session, authReady, authInitializationError, retryAuthInitialization } = useAuth()
  if (!authReady) {
    return (
      <main className="grid min-h-full place-items-center px-6 text-sm text-slate-500">
        <div className="text-center">
          <p>{authInitializationError || "Checking your session..."}</p>
          {authInitializationError && (
            <button
              type="button"
              onClick={retryAuthInitialization}
              className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700"
            >
              Try again
            </button>
          )}
        </div>
      </main>
    )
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
