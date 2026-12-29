import { LoaderCircle, ReceiptText } from "lucide-react"

export default function OrderSlip({ name, email, loggingIn, onSubmit }) {
  return (
    <div className="auth-bubble-in rounded-2xl border-2 border-dashed border-[#B9E4CD] bg-white p-5 shadow-xs space-y-4">
      <div className="flex items-center justify-between border-b border-[#B9E4CD] pb-3">
        <div className="flex items-center gap-2 text-[#073B29]">
          <ReceiptText size={18} className="text-[#0A8F5B]" />
          <h2 className="auth-font-heading text-base font-bold">Connect · Account Summary</h2>
        </div>
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0A8F5B]">
          New Account
        </span>
      </div>

      <dl className="space-y-2 text-sm text-[#073B29]">
        <div className="flex justify-between gap-4">
          <dt className="text-[#073B29]/70">Name</dt>
          <dd className="font-semibold text-right break-all">{name}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-[#073B29]/70">Email</dt>
          <dd className="font-semibold text-right break-all">{email}</dd>
        </div>
      </dl>

      <button
        type="button"
        onClick={onSubmit}
        disabled={loggingIn}
        className="w-full h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-[#0A8F5B] px-5 text-base font-bold text-white transition-colors hover:bg-[#08774b] disabled:opacity-60"
      >
        {loggingIn ? <LoaderCircle size={18} className="animate-spin" /> : null}
        <span>{loggingIn ? "Creating account..." : "Create account"}</span>
      </button>
    </div>
  )
}
