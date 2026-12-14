import { CheckCircle2, Clock, XCircle } from "lucide-react"

export default function PaymentResultPage({ status, order, onBack, onRetry }) {
  const isPaid = status === "paid"
  const isFailed = status === "failed"

  return (
    <main className="flex-1 h-full grid place-items-center bg-slate-50/70 p-6">
      <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm space-y-3">
        <div className={`mx-auto grid h-12 w-12 place-items-center rounded-2xl ${
          isPaid ? "bg-emerald-50 text-emerald-600" : isFailed ? "bg-rose-50 text-rose-600" : "bg-amber-50 text-amber-600"
        }`}>
          {isPaid ? <CheckCircle2 size={26} /> : isFailed ? <XCircle size={26} /> : <Clock size={26} />}
        </div>
        <h1 className="text-xl font-semibold text-slate-900">
          {isPaid ? "Payment Confirmed" : isFailed ? "Payment Failed" : "Payment Pending"}
        </h1>
        <p className="text-xs text-slate-500">Order: {order?.orderNumber}</p>
        <p className="text-sm text-slate-600">
          {isPaid
            ? "Your payment has been verified."
            : isFailed
              ? "Your payment was not completed. You can retry below."
              : "Payment is still processing. You can re-check status shortly."}
        </p>
        <div className="flex justify-center gap-2 pt-2">
          {!isPaid && onRetry && (
            <button type="button" onClick={onRetry} className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700">
              Retry Payment
            </button>
          )}
          {onBack && (
            <button type="button" onClick={onBack} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50">
              Back to Store
            </button>
          )}
        </div>
      </div>
    </main>
  )
}
