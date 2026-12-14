import { useState } from "react"
import { Eye, EyeOff, LockKeyhole, MessageCircle } from "lucide-react"
import { useAuth } from "../../../context/AuthContext"
import "./LoginPage.css"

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
    <main className="auth-page">
      <section className="auth-story" aria-label="About Connect">
        <div className="auth-story__shape auth-story__shape--orbit" aria-hidden="true" />
        <div className="auth-story__shape auth-story__shape--wash" aria-hidden="true" />

        <div className="auth-brand">
          <span className="auth-brand__mark">
            <MessageCircle size={21} strokeWidth={2.2} />
          </span>
          <span>Connect</span>
        </div>

        <div className="auth-story__copy">
          <p className="auth-eyebrow"><span />REALTIME MESSAGING</p>
          <h1>Conversations that stay in sync.</h1>
          <p className="auth-story__description">
            Connect with people. Share messages. Stay connected in real time.
          </p>
        </div>

        <div className="auth-illustration" aria-hidden="true">
          <div className="auth-message-card">
            <div className="auth-message-card__header">
              <span className="auth-avatar">J</span>
              <span className="auth-contact">
                <strong>Jamie</strong>
                <small><span />Online now</small>
              </span>
              <MessageCircle className="auth-message-card__icon" size={18} />
            </div>
            <div className="auth-bubble auth-bubble--incoming">Made it! See you soon</div>
            <div className="auth-bubble auth-bubble--outgoing">Perfect, talk soon</div>
            <div className="auth-message-card__time">Delivered · 9:41</div>
          </div>
        </div>

        <p className="auth-story__footer">
          <LockKeyhole size={15} strokeWidth={1.8} />
          Your conversations, connected in the moment.
        </p>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <div className="auth-card__intro">
            <span className="auth-card__mark">
              <MessageCircle size={20} strokeWidth={2.1} />
            </span>
            <p className="auth-card__eyebrow">{mode === "login" ? "WELCOME TO CONNECT" : "GET STARTED"}</p>
            <h2>{mode === "login" ? "Welcome back" : "Create your account"}</h2>
            <p className="auth-card__subtitle">
              {mode === "login" ? "Hey! Good to see you again" : "Set up a profile and start messaging."}
            </p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            {mode === "register" && (
              <>
                <label className="auth-field">
                  <span>Full name</span>
                  <input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name"
                    placeholder="Enter your name" />
                </label>
                <label className="auth-field">
                  <span>Email</span>
                  <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" autoComplete="email"
                    placeholder="you@example.com" />
                </label>
              </>
            )}
            {mode === "login" && (
              <label className="auth-field">
                <span>Email or user ID</span>
                <input value={userId} onChange={(event) => setUserId(event.target.value)} autoComplete="username"
                  placeholder="you@example.com" />
              </label>
            )}
            <label className="auth-field">
              <span>Password</span>
              <span className="auth-password">
                <input value={password} onChange={(event) => setPassword(event.target.value)} type={showPassword ? "text" : "password"}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  placeholder="Enter password" />
                <button type="button" onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? "Hide password" : "Show password"}>
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </span>
            </label>
            {mode === "register" && (
              <label className="auth-field">
                <span>Confirm password</span>
                <input value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)}
                  type={showPassword ? "text" : "password"} autoComplete="new-password" placeholder="Repeat password" />
              </label>
            )}
            {(loginError || formError) && (
              <p role="alert" className="auth-error">{formError || loginError}</p>
            )}
            <button type="submit" disabled={loggingIn} className="auth-submit">
              {loggingIn
                ? (mode === "login" ? "Signing in..." : "Creating account...")
                : (mode === "login" ? "Sign in" : "Create account")}
            </button>
          </form>

          <p className="auth-switch">
            {mode === "login" ? "Don't have an account?" : "Already have an account?"}
            <button type="button" onClick={() => switchMode(mode === "login" ? "register" : "login")}>
              {mode === "login" ? "Create account" : "Sign in"}
            </button>
          </p>
        </div>
        <p className="auth-panel__footer">Simple, thoughtful messaging for the people who matter.</p>
      </section>
    </main>
  )
}
