import { useState } from "react"
import { Eye, EyeOff, LoaderCircle, MessageCircle } from "lucide-react"
import { useAuth } from "../../../context/AuthContext"
import AuthBrandSection from "../components/AuthBrandSection"

export default function LoginPage() {
  const { login, register, loginError, loggingIn } = useAuth()
  const [mode, setMode] = useState("login")
  const [userId, setUserId] = useState("")
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [formError, setFormError] = useState("")

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError("")
    if (mode === "login") {
      if (!userId.trim() || !password) return
      await login(userId.trim(), password).catch(() => {})
      return
    }
    if (!name.trim() || !email.trim() || !password) return
    if (password.length < 8) return setFormError("Password must be at least 8 characters")
    if (password !== confirmPassword) return setFormError("Passwords do not match")
    await register(name.trim(), email.trim(), password).catch(() => {})
  }

  function switchMode(nextMode) {
    setMode(nextMode)
    setFormError("")
  }

  const activeError = formError || loginError

  return (
    <main className="relative min-h-full w-full bg-stone-50 flex items-center justify-center px-4 py-8 sm:px-6 lg:px-10 overflow-x-hidden">
      {/* Subtle organic background shapes */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-24 -left-24 h-80 w-80 rounded-full bg-emerald-100/50 blur-3xl" />
        <div className="absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-emerald-50/80 blur-3xl" />
      </div>

      <div className="relative w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Left Brand Section (Desktop & Tablet) */}
        <section className="hidden md:flex lg:col-span-6 flex-col space-y-6" aria-label="Connect overview">
          <AuthBrandSection />
        </section>

        {/* Right Authentication Card */}
        <section className="lg:col-span-6 w-full max-w-[420px] mx-auto space-y-5">
          {/* Compact Mobile Branding */}
          <div className="flex md:hidden items-center justify-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-700 text-white shadow-sm">
              <MessageCircle size={18} />
            </div>
            <span className="text-lg font-bold tracking-tight text-stone-900">Connect</span>
          </div>

          <div className="rounded-2xl border border-stone-200/90 bg-white p-6 sm:p-7 shadow-sm space-y-5">
            {/* Sign In / Create Account Tabs */}
            <div className="grid grid-cols-2 rounded-xl bg-stone-100 p-1 text-xs font-medium" role="tablist" aria-label="Authentication mode">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "login"}
                onClick={() => switchMode("login")}
                className={`rounded-lg py-2 transition ${
                  mode === "login" ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-800"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "register"}
                onClick={() => switchMode("register")}
                className={`rounded-lg py-2 transition ${
                  mode === "register" ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-800"
                }`}
              >
                Create Account
              </button>
            </div>

            <div>
              <h2 className="text-xl font-semibold tracking-tight text-stone-900">
                {mode === "login" ? "Welcome back" : "Create your account"}
              </h2>
              <p className="mt-1 text-xs text-stone-500">
                {mode === "login"
                  ? "Sign in to your chats, stores, and orders."
                  : "One account to chat, shop, or open your store."}
              </p>
            </div>

            <form className="space-y-4" onSubmit={handleSubmit} noValidate>
              {mode === "login" ? (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-stone-700" htmlFor="login-userid">
                    Email or Username
                  </label>
                  <input
                    id="login-userid"
                    type="text"
                    value={userId}
                    onChange={(e) => setUserId(e.target.value)}
                    placeholder="you@example.com or @username"
                    autoComplete="username"
                    required
                    disabled={loggingIn}
                    className="h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                  />
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-stone-700" htmlFor="reg-name">
                      Full Name
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your full name"
                      autoComplete="name"
                      required
                      disabled={loggingIn}
                      className="h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-stone-700" htmlFor="reg-email">
                      Email Address
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      required
                      disabled={loggingIn}
                      className="h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                    />
                  </div>
                </>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-stone-700" htmlFor="auth-password">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === "login" ? "Enter your password" : "Minimum 8 characters"}
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    required
                    disabled={loggingIn}
                    className="h-11 w-full rounded-xl border border-stone-300 bg-white pl-3.5 pr-10 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 grid w-10 place-items-center text-stone-400 hover:text-stone-700"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {mode === "register" ? (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-stone-700" htmlFor="reg-confirm">
                    Confirm Password
                  </label>
                  <input
                    id="reg-confirm"
                    type={showPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    autoComplete="new-password"
                    required
                    disabled={loggingIn}
                    className="h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                  />
                </div>
              ) : null}

              {activeError ? (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700" role="alert">
                  {activeError}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={loggingIn}
                className="h-11 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
              >
                {loggingIn ? <LoaderCircle size={16} className="animate-spin" /> : null}
                <span>
                  {loggingIn
                    ? mode === "login"
                      ? "Signing in..."
                      : "Creating account..."
                    : mode === "login"
                    ? "Sign In"
                    : "Create Account"}
                </span>
              </button>
            </form>

            <p className="text-center text-xs text-stone-500">
              {mode === "login" ? "New to Connect?" : "Already have an account?"}{" "}
              <button
                type="button"
                onClick={() => switchMode(mode === "login" ? "register" : "login")}
                className="font-semibold text-emerald-700 hover:text-emerald-800"
              >
                {mode === "login" ? "Create an account" : "Sign in"}
              </button>
            </p>
          </div>
        </section>
      </div>
    </main>
  )
}
