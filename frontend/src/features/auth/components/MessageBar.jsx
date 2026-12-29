import { ArrowUp, Eye, EyeOff, LoaderCircle } from "lucide-react"

export default function MessageBar({
  mode,
  simpleForm,
  onToggleSimpleForm,
  currentStep,
  inputValue,
  onInputChange,
  onStepSubmit,
  // Simple form props
  userId,
  onUserIdChange,
  name,
  onNameChange,
  email,
  onEmailChange,
  password,
  onPasswordChange,
  confirmPassword,
  onConfirmPasswordChange,
  showPassword,
  onTogglePassword,
  loggingIn,
  onSimpleSubmit,
}) {
  if (simpleForm) {
    return (
      <div className="sticky bottom-0 z-20 border-t border-[#B9E4CD] bg-white px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-[560px] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-[#073B29]">
              {mode === "login" ? "Sign in" : "Create account"}
            </span>
            <button
              type="button"
              onClick={onToggleSimpleForm}
              className="text-sm font-bold text-[#0A8F5B] hover:underline"
            >
              Back to chat
            </button>
          </div>

          <form onSubmit={onSimpleSubmit} className="space-y-3" noValidate>
            {mode === "login" ? (
              <div>
                <label htmlFor="simple-userid" className="block text-xs font-semibold text-[#073B29] mb-1">
                  Email or username
                </label>
                <input
                  id="simple-userid"
                  type="text"
                  value={userId}
                  onChange={(e) => onUserIdChange(e.target.value)}
                  autoComplete="username"
                  placeholder="you@example.com or @username"
                  required
                  disabled={loggingIn}
                  className="h-11 w-full rounded-xl border border-[#B9E4CD] bg-white px-3.5 text-sm text-[#073B29] focus:border-[#0A8F5B] focus:outline-none focus:ring-2 focus:ring-[#0A8F5B]/20"
                />
              </div>
            ) : (
              <>
                <div>
                  <label htmlFor="simple-name" className="block text-xs font-semibold text-[#073B29] mb-1">
                    Name
                  </label>
                  <input
                    id="simple-name"
                    type="text"
                    value={name}
                    onChange={(e) => onNameChange(e.target.value)}
                    autoComplete="name"
                    placeholder="Your name (2–80 characters)"
                    required
                    disabled={loggingIn}
                    className="h-11 w-full rounded-xl border border-[#B9E4CD] bg-white px-3.5 text-sm text-[#073B29] focus:border-[#0A8F5B] focus:outline-none focus:ring-2 focus:ring-[#0A8F5B]/20"
                  />
                </div>
                <div>
                  <label htmlFor="simple-email" className="block text-xs font-semibold text-[#073B29] mb-1">
                    Email
                  </label>
                  <input
                    id="simple-email"
                    type="email"
                    value={email}
                    onChange={(e) => onEmailChange(e.target.value)}
                    autoComplete="email"
                    placeholder="you@example.com"
                    required
                    disabled={loggingIn}
                    className="h-11 w-full rounded-xl border border-[#B9E4CD] bg-white px-3.5 text-sm text-[#073B29] focus:border-[#0A8F5B] focus:outline-none focus:ring-2 focus:ring-[#0A8F5B]/20"
                  />
                </div>
              </>
            )}

            <div>
              <label htmlFor="simple-password" className="block text-xs font-semibold text-[#073B29] mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  id="simple-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => onPasswordChange(e.target.value)}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  placeholder={mode === "login" ? "Enter your password" : "8–128 characters"}
                  required
                  disabled={loggingIn}
                  className="h-11 w-full rounded-xl border border-[#B9E4CD] bg-white pl-3.5 pr-10 text-sm text-[#073B29] focus:border-[#0A8F5B] focus:outline-none focus:ring-2 focus:ring-[#0A8F5B]/20"
                />
                <button
                  type="button"
                  onClick={onTogglePassword}
                  className="absolute inset-y-0 right-0 grid w-10 place-items-center text-[#073B29]/60 hover:text-[#073B29]"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {mode === "register" ? (
              <div>
                <label htmlFor="simple-confirm" className="block text-xs font-semibold text-[#073B29] mb-1">
                  Confirm password
                </label>
                <input
                  id="simple-confirm"
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => onConfirmPasswordChange(e.target.value)}
                  autoComplete="new-password"
                  placeholder="Re-enter your password"
                  required
                  disabled={loggingIn}
                  className="h-11 w-full rounded-xl border border-[#B9E4CD] bg-white px-3.5 text-sm text-[#073B29] focus:border-[#0A8F5B] focus:outline-none focus:ring-2 focus:ring-[#0A8F5B]/20"
                />
              </div>
            ) : null}

            <button
              type="submit"
              disabled={loggingIn}
              className="h-12 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0A8F5B] px-5 text-base font-bold text-white transition-colors hover:bg-[#08774b] disabled:opacity-60"
            >
              {loggingIn ? <LoaderCircle size={18} className="animate-spin" /> : null}
              <span>{mode === "login" ? "Sign in" : "Create account"}</span>
            </button>
          </form>
        </div>
      </div>
    )
  }

  return (
    <div className="sticky bottom-0 z-20 border-t border-[#B9E4CD] bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="mx-auto max-w-[560px] space-y-2.5">
        {currentStep ? (
          <form onSubmit={onStepSubmit} className="flex items-center gap-2" noValidate>
            <label htmlFor={`chat-input-${currentStep.key}`} className="sr-only">
              {currentStep.label}
            </label>
            <div className="relative flex-1">
              <input
                id={`chat-input-${currentStep.key}`}
                type={currentStep.isPassword && !showPassword ? "password" : currentStep.type}
                value={inputValue}
                onChange={(e) => onInputChange(e.target.value)}
                placeholder={currentStep.placeholder}
                autoComplete={currentStep.autoComplete}
                disabled={loggingIn}
                autoFocus
                className="h-12 w-full rounded-2xl border border-[#B9E4CD] bg-[#EAF7F0]/40 pl-4 pr-11 text-sm text-[#073B29] placeholder:text-[#073B29]/50 focus:border-[#0A8F5B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0A8F5B]/20"
              />
              {currentStep.isPassword ? (
                <button
                  type="button"
                  onClick={onTogglePassword}
                  className="absolute inset-y-0 right-1 grid w-10 place-items-center text-[#073B29]/60 hover:text-[#073B29]"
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
        ) : null}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onToggleSimpleForm}
            className="text-sm font-bold text-[#0A8F5B] hover:underline"
          >
            Use a simple form
          </button>
        </div>
      </div>
    </div>
  )
}
