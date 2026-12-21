import { useCallback, useEffect, useState } from "react"
import { Camera, LogOut, Mail, Save, ShieldCheck, Store, Trash2, User, Volume2, VolumeX } from "lucide-react"
import { useAuth } from "../../../context/AuthContext"
import { useNotifications } from "../../../context/NotificationContext"
import { getMyShopRequest } from "../../seller/services/sellerApi"

const API_URL = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:5000" : "")).replace(/\/+$/, "")

function initials(name = "") {
  return String(name).replace(/[^a-zA-Z0-9]/g, "").slice(0, 2).toUpperCase() || "U"
}

export default function ProfilePage({ onLogout, onOpenSeller }) {
  const { session, authenticatedFetch } = useAuth()
  const notifications = useNotifications()
  const [sellerLoading, setSellerLoading] = useState(Boolean(onOpenSeller))
  const [hasShop, setHasShop] = useState(false)
  const [sellerError, setSellerError] = useState("")

  const [profile, setProfile] = useState(null)
  const [displayName, setDisplayName] = useState("")
  const [username, setUsername] = useState("")
  const [profileImage, setProfileImage] = useState("")
  const [editingPhoto, setEditingPhoto] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveMessage, setSaveMessage] = useState("")
  const [saveError, setSaveError] = useState("")

  const loadProfile = useCallback(async () => {
    try {
      const res = await authenticatedFetch(`${API_URL}/api/users/me`)
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.data) {
        const u = data.data
        setProfile(u)
        setDisplayName(u.displayName || u.name || "")
        setUsername(u.username || "")
        setProfileImage(u.profileImage || u.profilePicture || "")
      }
    } catch {
      // Fallback to session info if profile fetch fails
    }
  }, [authenticatedFetch])

  useEffect(() => {
    loadProfile()
  }, [loadProfile])

  useEffect(() => {
    if (!onOpenSeller) return
    let active = true
    async function loadSellerStatus() {
      setSellerLoading(true)
      setSellerError("")
      try {
        const data = await getMyShopRequest(authenticatedFetch)
        if (active) setHasShop(Boolean(data?.hasShop))
      } catch (err) {
        if (active) setSellerError(err.message || "Unable to check seller status")
      } finally {
        if (active) setSellerLoading(false)
      }
    }
    loadSellerStatus()
    return () => { active = false }
  }, [authenticatedFetch, onOpenSeller])

  async function handleSaveProfile(e) {
    e.preventDefault()
    setSaving(true)
    setSaveError("")
    setSaveMessage("")
    try {
      const payload = {
        displayName: displayName.trim(),
        profileImage: profileImage.trim(),
      }
      if (username.trim()) payload.username = username.trim().toLowerCase()
      const res = await authenticatedFetch(`${API_URL}/api/users/me`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || "Unable to update profile")
      setProfile(data.data)
      setSaveMessage("Profile updated.")
      setEditingPhoto(false)
    } catch (err) {
      setSaveError(err.message || "Unable to update profile")
    } finally {
      setSaving(false)
    }
  }

  async function handleRemovePhoto() {
    setProfileImage("")
    setSaving(true)
    setSaveError("")
    try {
      const res = await authenticatedFetch(`${API_URL}/api/users/me`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileImage: "" }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || "Unable to remove photo")
      setProfile(data.data)
      setSaveMessage("Profile photo removed.")
    } catch (err) {
      setSaveError(err.message || "Unable to remove photo")
    } finally {
      setSaving(false)
    }
  }

  const shownName = profile?.displayName || profile?.name || session?.name || "Connect User"
  const shownUsername = profile?.username ? `@${profile.username}` : ""
  const email = profile?.email || session?.email || ""
  const hasSoundToggle = typeof notifications?.soundEnabled === "boolean" && typeof notifications?.toggleSound === "function"

  return (
    <main className="flex-1 h-full overflow-y-auto bg-slate-50/70 p-6 md:p-10">
      <div className="mx-auto max-w-xl space-y-5">
        <header>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Profile</h1>
          <p className="mt-1 text-sm text-slate-500">Your account, photo, and notification preferences.</p>
        </header>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              <div className="h-16 w-16 rounded-full bg-emerald-600 text-white grid place-items-center text-base font-semibold overflow-hidden">
                {profileImage ? (
                  <img src={profileImage} alt={shownName} className="h-full w-full object-cover" />
                ) : (
                  initials(shownName)
                )}
              </div>
              <button
                type="button"
                onClick={() => setEditingPhoto((v) => !v)}
                aria-label="Edit profile photo"
                className="absolute -bottom-1 -right-1 grid h-7 w-7 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm hover:text-emerald-600"
              >
                <Camera size={13} />
              </button>
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-lg font-semibold text-slate-900">{shownName}</h2>
              {shownUsername && <p className="text-xs font-medium text-emerald-700">{shownUsername}</p>}
              {email && (
                <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-slate-500">
                  <Mail size={13} className="shrink-0 text-slate-400" />
                  <span className="truncate">{email}</span>
                </p>
              )}
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-3 border-t border-slate-100 pt-4">
            {saveError && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">{saveError}</p>}
            {saveMessage && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-700">{saveMessage}</p>}

            {editingPhoto && (
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-700">Profile Photo URL (https://...)</label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={profileImage}
                    onChange={(e) => setProfileImage(e.target.value)}
                    placeholder="https://example.com/avatar.jpg"
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
                  />
                  {profileImage && (
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      disabled={saving}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 size={12} />
                      Remove
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Display Name</label>
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Username</label>
                <input
                  minLength={3}
                  maxLength={40}
                  pattern="^[a-z0-9_]+$"
                  placeholder="lowercase_username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase())}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <ShieldCheck size={14} className="text-emerald-600" />
                Active Session
              </span>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                <Save size={13} />
                {saving ? "Saving..." : "Save Profile"}
              </button>
            </div>
          </form>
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

        {onOpenSeller && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                  <Store size={18} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">Seller Account</p>
                  <p className="text-xs text-slate-500">Create or manage your storefront on Connect</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenSeller(hasShop)}
                disabled={sellerLoading}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-emerald-700 disabled:opacity-60"
              >
                {sellerLoading ? "Checking..." : hasShop ? "Manage Shop" : "Become a Seller"}
              </button>
            </div>
            {sellerError && <p className="mt-2 text-xs text-rose-600">{sellerError}</p>}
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
