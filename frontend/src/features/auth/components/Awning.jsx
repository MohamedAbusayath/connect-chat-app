import { MessageCircle } from "lucide-react"

export default function Awning({ mode, onSwitchMode }) {
  return (
    <header className="sticky top-0 z-20 w-full bg-white">
      <div className="bg-[#0A8F5B] text-white px-4 sm:px-8 py-3.5">
        <div className="w-full flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-white text-[#0A8F5B] shadow-xs">
              <MessageCircle size={19} strokeWidth={2.4} />
            </div>
            <div>
              <span className="auth-font-heading text-lg font-bold tracking-tight block leading-none">
                Connect
              </span>
              <span className="text-[11px] font-medium text-[#EAF7F0] block mt-0.5">
                Emerald Universe
              </span>
            </div>
          </div>

          <div
            className="inline-flex rounded-xl bg-[#073B29]/35 p-1 text-xs font-bold"
            role="tablist"
            aria-label="Authentication mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              onClick={() => onSwitchMode("login")}
              className={`rounded-lg px-3 py-1.5 transition-all active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A8F5B] ${
                mode === "login"
                  ? "bg-white text-[#073B29]"
                  : "text-white/90 hover:text-white"
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "register"}
              onClick={() => onSwitchMode("register")}
              className={`rounded-lg px-3 py-1.5 transition-all active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A8F5B] ${
                mode === "register"
                  ? "bg-white text-[#073B29]"
                  : "text-white/90 hover:text-white"
              }`}
            >
              Create account
            </button>
          </div>
        </div>
      </div>

      {/* Scalloped awning edge */}
      <div className="h-[18px] w-full auth-awning-scallops" aria-hidden="true" />
    </header>
  )
}
