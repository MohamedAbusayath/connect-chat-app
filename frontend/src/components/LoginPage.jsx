import { useState } from "react"
import { Eye, EyeOff, MessageCircle } from "lucide-react"
import { useAuth } from "../context/AuthContext"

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

  return (
    <main className="min-h-full grid lg:grid-cols-[1fr_480px] bg-white">
      <section className="hidden lg:flex flex-col justify-between p-12 bg-[#f4f6fa] border-r border-slate-200/70">
        <div className="flex items-center gap-3 text-slate-900">
          <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white grid place-items-center shadow-sm">
            <MessageCircle size={19} strokeWidth={2.2} />
          </div>
          <span className="font-semibold tracking-tight">Connect</span>
        </div>
        <div className="max-w-xl">
          <p className="text-sm font-medium text-indigo-600 mb-4">Realtime workspace</p>
          <h1 className="text-5xl leading-[1.08] font-semibold tracking-tight text-slate-950">
            Conversations that stay in sync.
          </h1>
        </div>
        <p className="text-sm text-slate-500">Secure team messaging for the moment.</p>
      </section>

      <section className="flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-[360px]">
          <div className="lg:hidden flex items-center gap-3 mb-10">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white grid place-items-center">
              <MessageCircle size={19} />
            </div>
            <span className="font-semibold">Connect</span>
          </div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-950">
            {mode === "login" ? "Welcome back" : "Create your account"}
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            {mode === "login" ? "Sign in to continue to your conversations." : "Set up a profile and start messaging."}
          </p>

          <form className="mt-7 space-y-4" onSubmit={handleSubmit}>
            {mode === "register" && (
              <>
                <label className="block">
                  <span className="block text-sm font-medium text-slate-700 mb-2">Full name</span>
                  <input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name"
                    className="w-full h-11 rounded-lg border border-slate-300 px-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-3 focus:ring-indigo-100"
                    placeholder="Enter your name" />
                </label>
                <label className="block">
                  <span className="block text-sm font-medium text-slate-700 mb-2">Email</span>
                  <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" autoComplete="email"
                    className="w-full h-11 rounded-lg border border-slate-300 px-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-3 focus:ring-indigo-100"
                    placeholder="you@example.com" />
                </label>
              </>
            )}
            {mode === "login" && (
              <label className="block">
                <span className="block text-sm font-medium text-slate-700 mb-2">Email or demo user ID</span>
                <input value={userId} onChange={(event) => setUserId(event.target.value)} autoComplete="username"
                  className="w-full h-11 rounded-lg border border-slate-300 px-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-3 focus:ring-indigo-100"
                  placeholder="you@example.com" />
              </label>
            )}
            <label className="block">
              <span className="block text-sm font-medium text-slate-700 mb-2">Password</span>
              <div className="relative">
                <input value={password} onChange={(event) => setPassword(event.target.value)} type={showPassword ? "text" : "password"}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  className="w-full h-11 rounded-lg border border-slate-300 pl-3 pr-11 text-sm outline-none transition focus:border-indigo-500 focus:ring-3 focus:ring-indigo-100"
                  placeholder="Enter password" />
                <button type="button" onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-md grid place-items-center text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                  aria-label={showPassword ? "Hide password" : "Show password"}>
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </label>
            {mode === "register" && (
              <label className="block">
                <span className="block text-sm font-medium text-slate-700 mb-2">Confirm password</span>
                <input value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  className="w-full h-11 rounded-lg border border-slate-300 px-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-3 focus:ring-indigo-100"
                  placeholder="Repeat password" />
              </label>
            )}
            {(loginError || formError) && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {formError || loginError}
              </p>
            )}
            <button type="submit" disabled={loggingIn}
              className="w-full h-11 rounded-lg bg-indigo-600 text-white text-sm font-medium shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50">
              {loggingIn ? (mode === "login" ? "Signing in..." : "Creating account...") : (mode === "login" ? "Sign in" : "Create account")}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            {mode === "login" ? "New to Connect?" : "Already have an account?"}
            <button type="button" onClick={() => switchMode(mode === "login" ? "register" : "login")} className="ml-1 font-medium text-indigo-600 hover:text-indigo-700">
              {mode === "login" ? "Create an account" : "Sign in"}
            </button>
          </p>

          {mode === "login" && (
            <div className="mt-6 pt-5 border-t border-slate-200">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400 mb-3">Demo accounts</p>
              <div className="grid grid-cols-3 gap-2">
                {["user1", "user2", "user3"].map((demoUser) => (
                  <button key={demoUser} type="button" onClick={() => { setUserId(demoUser); setPassword("password123") }}
                    className="h-9 rounded-md border border-slate-200 text-xs font-medium text-slate-600 hover:border-indigo-300 hover:text-indigo-700 hover:bg-indigo-50">
                    {demoUser}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  )
}
