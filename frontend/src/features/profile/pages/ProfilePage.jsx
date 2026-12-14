import { LogOut, Mail, ShieldCheck, User, Volume2, VolumeX } from "lucide-react"
import { useAuth } from "../../../context/AuthContext"
import { useNotifications } from "../../../context/NotificationContext"

function initials(name = "") {
  return String(name).replace(/[^a-zA-Z0-9]/g, "").slice(0, 2).toUpperCase() || "U"
}

export default function ProfilePage({ onLogout }) {
  const { session } = useAuth()
  const notifications = useNotifications()

  const displayName = session?.name || session?.userId || "Authenticated User"
  const userId = session?.userId || ""
  const email = session?.email || ""
  const hasSoundToggle = typeof notifications?.soundEnabled === "boolean" && typeof notifications?.toggleSound === "function"

  return (
    <main className="flex-1 h-full overflow-y-auto bg-slate-50/70 p-6 md:p-10">
      <div className="mx-auto max-w-xl space-y-5">
        <header>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Profile</h1>
          <p className="mt-1 text-sm text-slate-500">Your account and notification preferences.</p>
        </header>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-emerald-600 text-base font-semibold text-white">
              {initials(displayName)}
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-lg font-semibold text-slate-900">{displayName}</h2>
              {email && (
                <p className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-slate-500">
                  <Mail size={14} className="shrink-0 text-slate-400" />
                  <span className="truncate">{email}</span>
                </p>
              )}
            </div>
          </div>

          <div className="mt-6 divide-y divide-slate-100 border-t border-slate-100 text-sm">
            <div className="flex items-center justify-between py-3">
              <span className="flex items-center gap-2 text-slate-500">
                <User size={15} className="text-slate-400" />
                User ID
              </span>
              <span className="font-medium text-slate-800">{userId || "—"}</span>
            </div>
            <div className="flex items-center justify-between py-3">
              <span className="flex items-center gap-2 text-slate-500">
                <ShieldCheck size={15} className="text-emerald-600" />
                Session Status
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Active
              </span>
            </div>
          </div>
        </section>

        {hasSoundToggle && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-900">Preferences</h3>
            <div className="mt-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                {notifications.soundEnabled ? (
                  <Volume2 size={18} className="text-emerald-600" />
                ) : (
                  <VolumeX size={18} className="text-slate-400" />
                )}
                <div>
                  <p className="text-sm font-medium text-slate-800">Notification sounds</p>
                  <p className="text-xs text-slate-500">Play a sound when new messages arrive</p>
                </div>
              </div>
              <button
                type="button"
                onClick={notifications.toggleSound}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  notifications.soundEnabled
                    ? "bg-emerald-600 text-white hover:bg-emerald-700"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {notifications.soundEnabled ? "Enabled" : "Muted"}
              </button>
            </div>
          </section>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-700 transition hover:bg-rose-100"
          >
            <LogOut size={16} />
            Log out
          </button>
        </section>
      </div>
    </main>
  )
}
