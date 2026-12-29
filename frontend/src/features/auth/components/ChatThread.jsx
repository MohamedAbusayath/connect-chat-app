import { AlertCircle, Pencil, Store } from "lucide-react"

export default function ChatThread({ messages, onEditStep }) {
  return (
    <div className="space-y-4" role="log" aria-live="polite" aria-label="Account registration conversation">
      {messages.map((msg) => {
        if (msg.sender === "shop") {
          return (
            <div key={msg.id} className="auth-bubble-in flex items-start gap-2.5">
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#EAF7F0] border border-[#B9E4CD] text-[#0A8F5B]">
                <Store size={15} />
              </div>
              <div
                className={`max-w-[85%] rounded-2xl rounded-tl-sm border px-4 py-2.5 text-sm leading-relaxed ${
                  msg.isError
                    ? "border-red-300 bg-red-50 text-red-900"
                    : "border-[#B9E4CD] bg-[#EAF7F0] text-[#073B29]"
                }`}
              >
                {msg.isError ? (
                  <div className="flex items-start gap-2">
                    <AlertCircle size={16} className="shrink-0 mt-0.5 text-red-600" />
                    <span>{msg.text}</span>
                  </div>
                ) : (
                  <p>{msg.text}</p>
                )}
              </div>
            </div>
          )
        }

        return (
          <div key={msg.id} className="auth-bubble-in flex justify-end">
            <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#0A8F5B] px-4 py-2.5 text-sm text-white shadow-2xs flex items-center gap-3">
              <span className="break-all font-medium">{msg.isPassword ? "••••••••" : msg.text}</span>
              {msg.editStep !== undefined ? (
                <button
                  type="button"
                  onClick={() => onEditStep(msg.editStep)}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/20 px-2 py-1 text-xs font-bold text-white hover:bg-white/30 transition-colors shrink-0"
                  aria-label={`Edit ${msg.label || "answer"}`}
                >
                  <Pencil size={11} />
                  <span>Edit</span>
                </button>
              ) : null}
            </div>
          </div>
        )
      })}
    </div>
  )
}
