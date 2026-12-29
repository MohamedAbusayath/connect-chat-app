import { useEffect, useRef, useState } from "react"
import { ArrowUp, Eye, EyeOff, LoaderCircle } from "lucide-react"
import { useAuth } from "../../../context/AuthContext"
import Awning from "../components/Awning"
import ChatThread from "../components/ChatThread"
import LivingNeighbourhood from "../components/LivingNeighbourhood"
import OrderSlip from "../components/OrderSlip"
import {
  BakerySidePanel,
  GrocerySidePanel,
  SignupFeatureCards,
} from "../components/SignupNeighbourhoodScene"
import "./LoginPage.css"

const REGISTER_STEPS = [
  {
    key: "name",
    label: "Name",
    prompt: "Welcome to Connect! What's your name?",
    type: "text",
    placeholder: "Your name (2–80 characters)",
    autoComplete: "name",
  },
  {
    key: "email",
    label: "Email",
    prompt: "Nice to meet you! What's your email address?",
    type: "email",
    placeholder: "you@example.com",
    autoComplete: "email",
  },
  {
    key: "password",
    label: "Password",
    prompt: "Choose a password (8–128 characters).",
    type: "password",
    isPassword: true,
    placeholder: "8–128 characters",
    autoComplete: "new-password",
  },
  {
    key: "confirmPassword",
    label: "Confirm password",
    prompt: "Type your password once more to confirm.",
    type: "password",
    isPassword: true,
    placeholder: "Re-enter your password",
    autoComplete: "new-password",
  },
]

export default function LoginPage() {
  const { login, register, loginError, loggingIn } = useAuth()
  const [mode, setMode] = useState("login")
  const [simpleForm, setSimpleForm] = useState(false)
  const [stepIndex, setStepIndex] = useState(0)
  const [showPassword, setShowPassword] = useState(false)
  const [formError, setFormError] = useState("")

  const [userId, setUserId] = useState("")
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")

  const stepInputRef = useRef(null)
  const currentStep = stepIndex < REGISTER_STEPS.length ? REGISTER_STEPS[stepIndex] : null

  const valueMap = { userId, name, email, password, confirmPassword }
  const setterMap = {
    userId: setUserId,
    name: setName,
    email: setEmail,
    password: setPassword,
    confirmPassword: setConfirmPassword,
  }

  useEffect(() => {
    if (mode !== "register" || simpleForm || !currentStep) return
    const el = stepInputRef.current
    if (!el) return
    el.focus({ preventScroll: true })
    el.scrollIntoView({ behavior: "smooth", block: "nearest" })
  }, [mode, simpleForm, stepIndex, currentStep])

  function switchMode(nextMode) {
    setMode(nextMode)
    setStepIndex(0)
    setFormError("")
  }

  async function handleLoginSubmit(event) {
    event.preventDefault()
    setFormError("")
    if (!userId.trim() || !password) {
      return setFormError("Please enter both email/username and password.")
    }
    await login(userId.trim(), password).catch(() => {})
  }

  async function handleStepSubmit(event) {
    event.preventDefault()
    if (!currentStep) return
    setFormError("")

    const raw = valueMap[currentStep.key] || ""
    const trimmed = raw.trim()

    if (currentStep.key === "name") {
      if (trimmed.length < 2 || trimmed.length > 80) {
        return setFormError("Name must be between 2 and 80 characters.")
      }
      setName(trimmed)
      setStepIndex(1)
      return
    }
    if (currentStep.key === "email") {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
        return setFormError("Please enter a valid email address.")
      }
      setEmail(trimmed)
      setStepIndex(2)
      return
    }
    if (currentStep.key === "password") {
      if (raw.length < 8 || raw.length > 128) {
        return setFormError("Password must be between 8 and 128 characters.")
      }
      setStepIndex(3)
      return
    }
    if (currentStep.key === "confirmPassword") {
      if (raw !== password) {
        return setFormError("Passwords do not match.")
      }
      setStepIndex(4)
    }
  }

  async function handleSimpleRegisterSubmit(event) {
    event.preventDefault()
    setFormError("")
    if (name.trim().length < 2 || name.trim().length > 80) {
      return setFormError("Name must be between 2 and 80 characters.")
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return setFormError("Please enter a valid email address.")
    }
    if (password.length < 8 || password.length > 128) {
      return setFormError("Password must be between 8 and 128 characters.")
    }
    if (password !== confirmPassword) {
      return setFormError("Passwords do not match.")
    }
    await register(name.trim(), email.trim(), password).catch(() => {})
  }

  const activeError = formError || loginError

  const messages = []
  if (mode === "register") {
    for (let i = 0; i < REGISTER_STEPS.length; i += 1) {
      const step = REGISTER_STEPS[i]
      if (i > stepIndex) break
      messages.push({ id: `shop-${step.key}`, sender: "shop", text: step.prompt })
      if (i < stepIndex) {
        messages.push({
          id: `user-${step.key}`,
          sender: "user",
          text: valueMap[step.key],
          isPassword: Boolean(step.isPassword),
          editStep: i,
          label: step.label,
        })
      }
    }
    if (activeError) {
      messages.push({ id: "shop-error", sender: "shop", text: activeError, isError: true })
    }
  }

  return (
    <div className="auth-font-body min-h-[100dvh] w-full bg-[#F4FBF7] text-[#073B29] flex flex-col">
      <Awning mode={mode} onSwitchMode={switchMode} />

      <main className="relative flex-1 w-full px-4 py-4 sm:py-10 flex items-start lg:items-center justify-center overflow-y-auto">
        {mode === "login" ? (
          <div className="w-full max-w-5xl mx-auto space-y-4 lg:space-y-6">
            {/* Mobile Hero Heading */}
            <div className="lg:hidden text-center space-y-1.5">
              <h2 className="auth-font-heading text-2xl font-bold text-[#073B29] leading-tight">
                Chat, Shop &amp; Discover
                <br />
                Your <span className="text-[#0A8F5B]">Local Stores</span>
              </h2>
              <svg
                viewBox="0 0 180 12"
                className="mx-auto h-3 w-36 text-[#0A8F5B]"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M4 9 Q 90 1, 176 9"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </svg>
            </div>

            <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              {/* Left: Living Neighbourhood Scene (Desktop) */}
              <section className="hidden lg:block lg:col-span-6 space-y-5" aria-label="Connect neighbourhood">
                <div className="space-y-2">
                  <h2 className="auth-font-heading text-3xl font-bold tracking-tight text-[#073B29] leading-tight">
                    Your neighbourhood, connected in one chat.
                  </h2>
                  <p className="text-sm text-[#073B29]/75 max-w-md">
                    Message local shops, browse fresh products, and track deliveries right from your conversations.
                  </p>
                </div>
                <LivingNeighbourhood />
              </section>

              {/* Right / Mobile: Distinctive Login Panel */}
              <section className="lg:col-span-6 w-full max-w-[460px] mx-auto">
              <div className="w-full rounded-[24px] border border-[#B9E4CD] bg-white p-6 sm:p-9 shadow-[0_16px_44px_-12px_rgba(10,143,91,0.18)]">
                <h1 className="auth-font-heading text-2xl font-bold text-[#073B29]">
                  Sign in to Connect
                </h1>

                <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4" noValidate>
                  <div>
                    <label htmlFor="login-userid" className="block text-sm font-semibold text-[#073B29] mb-1.5">
                      Email or username
                    </label>
                    <input
                      id="login-userid"
                      type="text"
                      value={userId}
                      onChange={(e) => setUserId(e.target.value)}
                      autoComplete="username"
                      placeholder="you@example.com or @username"
                      required
                      disabled={loggingIn}
                      className="h-12 w-full rounded-xl border border-[#B9E4CD] bg-white px-3.5 text-sm text-[#073B29] placeholder:text-[#073B29]/55 focus:border-[#0A8F5B] focus:outline-none focus:ring-2 focus:ring-[#0A8F5B]/20"
                    />
                  </div>

                  <div>
                    <label htmlFor="login-password" className="block text-sm font-semibold text-[#073B29] mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="current-password"
                        placeholder="Enter your password"
                        required
                        disabled={loggingIn}
                        className="h-12 w-full rounded-xl border border-[#B9E4CD] bg-white pl-3.5 pr-11 text-sm text-[#073B29] placeholder:text-[#073B29]/55 focus:border-[#0A8F5B] focus:outline-none focus:ring-2 focus:ring-[#0A8F5B]/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute inset-y-0 right-0 grid w-11 place-items-center text-[#073B29]/75 hover:text-[#073B29]"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  {activeError ? (
                    <div
                      className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
                      role="alert"
                    >
                      {activeError}
                    </div>
                  ) : null}

                  <button
                    type="submit"
                    disabled={loggingIn}
                    className="h-12 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0A8F5B] px-5 text-base font-bold text-white shadow-sm transition-colors hover:bg-[#08774b] disabled:opacity-60"
                  >
                    {loggingIn ? <LoaderCircle size={18} className="animate-spin" /> : null}
                    <span>{loggingIn ? "Signing in..." : "Sign in"}</span>
                  </button>
                </form>

                <p className="mt-5 text-center text-sm text-[#073B29]">
                  New to Connect?{" "}
                  <button
                    type="button"
                    onClick={() => switchMode("register")}
                    className="font-bold text-[#0A8F5B] hover:underline"
                  >
                    Create an account
                  </button>
                </p>
              </div>
            </section>
            </div>

            <div className="lg:hidden">
              <SignupFeatureCards />
            </div>
          </div>
        ) : (
          <div className="w-full max-w-5xl mx-auto space-y-5 lg:space-y-6">
            <div className="hidden lg:block text-center space-y-1">
              <h2 className="auth-font-heading text-2xl sm:text-3xl font-bold text-[#073B29]">
                Chat, Shop &amp; Discover Your{" "}
                <span className="text-[#0A8F5B]">Local Stores</span>
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              {/* Left: Local Bakery & Green Market side by side */}
              <div className="hidden lg:grid lg:col-span-6 lg:grid-cols-2 gap-4 items-start">
                <BakerySidePanel />
                <GrocerySidePanel />
              </div>

              {/* Right: Larger Conversational Signup Card */}
              <div className="lg:col-span-6 w-full max-w-[500px] mx-auto lg:ml-auto">
                <div className="w-full rounded-[24px] border border-[#B9E4CD] bg-white p-6 sm:p-8 shadow-[0_16px_44px_-12px_rgba(10,143,91,0.18)]">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h1 className="auth-font-heading text-2xl font-bold text-[#073B29]">
                  Your first chat is your sign-up
                </h1>
                {!simpleForm ? (
                  <span className="text-sm font-semibold text-[#073B29] shrink-0">
                    Step {Math.min(stepIndex + 1, REGISTER_STEPS.length)} of {REGISTER_STEPS.length}
                  </span>
                ) : null}
              </div>

              {!simpleForm ? (
                <>
                  <ChatThread
                    messages={messages}
                    onEditStep={(idx) => {
                      setStepIndex(idx)
                      setFormError("")
                    }}
                  />

                  {currentStep ? (
                    <div className="mt-4 space-y-2.5">
                      <form onSubmit={handleStepSubmit} className="flex items-center gap-2" noValidate>
                        <label htmlFor={`chat-input-${currentStep.key}`} className="sr-only">
                          {currentStep.label}
                        </label>
                        <div className="relative flex-1">
                          <input
                            ref={stepInputRef}
                            id={`chat-input-${currentStep.key}`}
                            type={currentStep.isPassword && !showPassword ? "password" : currentStep.type}
                            value={valueMap[currentStep.key]}
                            onChange={(e) => setterMap[currentStep.key](e.target.value)}
                            placeholder={currentStep.placeholder}
                            autoComplete={currentStep.autoComplete}
                            disabled={loggingIn}
                            className="h-12 w-full rounded-2xl border border-[#B9E4CD] bg-[#EAF7F0]/40 pl-4 pr-11 text-sm text-[#073B29] placeholder:text-[#073B29]/55 focus:border-[#0A8F5B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0A8F5B]/20"
                          />
                          {currentStep.isPassword ? (
                            <button
                              type="button"
                              onClick={() => setShowPassword((prev) => !prev)}
                              className="absolute inset-y-0 right-1 grid w-10 place-items-center text-[#073B29]/70 hover:text-[#073B29]"
                              aria-label={showPassword ? "Hide password" : "Show password"}
                            >
                              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                          ) : null}
                        </div>
                        <button
                          type="submit"
                          disabled={loggingIn}
                          className="h-12 w-12 shrink-0 inline-flex items-center justify-center rounded-2xl bg-[#0A8F5B] text-white font-bold transition-colors hover:bg-[#08774b] disabled:opacity-60"
                          aria-label="Send"
                        >
                          {loggingIn ? <LoaderCircle size={18} className="animate-spin" /> : <ArrowUp size={18} strokeWidth={2.5} />}
                        </button>
                      </form>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setSimpleForm(true)
                            setFormError("")
                          }}
                          className="text-sm font-bold text-[#0A8F5B] hover:underline"
                        >
                          Use a simple form
                        </button>
                      </div>
                    </div>
                  ) : (
                    <OrderSlip
                      name={name}
                      email={email}
                      loggingIn={loggingIn}
                      onSubmit={() => register(name.trim(), email.trim(), password).catch(() => {})}
                    />
                  )}
                </>
              ) : (
                <form onSubmit={handleSimpleRegisterSubmit} className="mt-6 space-y-4" noValidate>
                  <div>
                    <label htmlFor="simple-name" className="block text-sm font-semibold text-[#073B29] mb-1.5">
                      Name
                    </label>
                    <input
                      id="simple-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      autoComplete="name"
                      placeholder="Your name (2–80 characters)"
                      required
                      disabled={loggingIn}
                      className="h-12 w-full rounded-xl border border-[#B9E4CD] bg-white px-3.5 text-sm text-[#073B29] focus:border-[#0A8F5B] focus:outline-none focus:ring-2 focus:ring-[#0A8F5B]/20"
                    />
                  </div>
                  <div>
                    <label htmlFor="simple-email" className="block text-sm font-semibold text-[#073B29] mb-1.5">
                      Email
                    </label>
                    <input
                      id="simple-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                      placeholder="you@example.com"
                      required
                      disabled={loggingIn}
                      className="h-12 w-full rounded-xl border border-[#B9E4CD] bg-white px-3.5 text-sm text-[#073B29] focus:border-[#0A8F5B] focus:outline-none focus:ring-2 focus:ring-[#0A8F5B]/20"
                    />
                  </div>
                  <div>
                    <label htmlFor="simple-password" className="block text-sm font-semibold text-[#073B29] mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="simple-password"
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="new-password"
                        placeholder="8–128 characters"
                        required
                        disabled={loggingIn}
                        className="h-12 w-full rounded-xl border border-[#B9E4CD] bg-white pl-3.5 pr-11 text-sm text-[#073B29] focus:border-[#0A8F5B] focus:outline-none focus:ring-2 focus:ring-[#0A8F5B]/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute inset-y-0 right-0 grid w-11 place-items-center text-[#073B29]/75 hover:text-[#073B29]"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="simple-confirm" className="block text-sm font-semibold text-[#073B29] mb-1.5">
                      Confirm password
                    </label>
                    <input
                      id="simple-confirm"
                      type={showPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                      placeholder="Re-enter your password"
                      required
                      disabled={loggingIn}
                      className="h-12 w-full rounded-xl border border-[#B9E4CD] bg-white px-3.5 text-sm text-[#073B29] focus:border-[#0A8F5B] focus:outline-none focus:ring-2 focus:ring-[#0A8F5B]/20"
                    />
                  </div>

                  {activeError ? (
                    <div
                      className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
                      role="alert"
                    >
                      {activeError}
                    </div>
                  ) : null}

                  <button
                    type="submit"
                    disabled={loggingIn}
                    className="h-12 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0A8F5B] px-5 text-base font-bold text-white transition-colors hover:bg-[#08774b] disabled:opacity-60"
                  >
                    {loggingIn ? <LoaderCircle size={18} className="animate-spin" /> : null}
                    <span>{loggingIn ? "Creating account..." : "Create account"}</span>
                  </button>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setSimpleForm(false)
                        setFormError("")
                      }}
                      className="text-sm font-bold text-[#0A8F5B] hover:underline"
                    >
                      Back to chat
                    </button>
                  </div>
                </form>
              )}
              </div>
            </div>
              </div>
            </div>

            <SignupFeatureCards />
          </div>
        )}
      </main>
    </div>
  )
}
