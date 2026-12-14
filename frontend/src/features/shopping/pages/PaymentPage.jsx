import { useState } from "react"
import { CreditCard, LoaderCircle } from "lucide-react"
import { useAuth } from "../../../context/AuthContext"
import { createPaymentSessionRequest, loadCashfreeSdk, verifyPaymentRequest } from "../services/paymentApi"
import PaymentResultPage from "./PaymentResultPage"

export default function PaymentPage({ order, onBack }) {
  const { authenticatedFetch } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [verifiedStatus, setVerifiedStatus] = useState(null)

  async function handlePayNow() {
    setBusy(true)
    setError("")
    try {
      const session = await createPaymentSessionRequest(authenticatedFetch, order.id)
      const Cashfree = await loadCashfreeSdk()
      const cf = Cashfree({ mode: session.env === "PRODUCTION" ? "production" : "sandbox" })
      await cf.checkout({
        paymentSessionId: session.paymentSessionId,
        redirectTarget: "_modal",
      })
      const verification = await verifyPaymentRequest(authenticatedFetch, order.id)
      setVerifiedStatus(verification.paymentStatus)
    } catch (err) {
      setError(err.message || "Payment could not be completed")
    } finally {
      setBusy(false)
    }
  }

  if (verifiedStatus) {
    return (
      <PaymentResultPage
        status={verifiedStatus}
        order={order}
        onBack={onBack}
        onRetry={() => setVerifiedStatus(null)}
      />
    )
  }

  return (
    <main className="flex-1 h-full grid place-items-center bg-slate-50/70 p-6">
      <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-8 shadow-sm space-y-4 text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
          <CreditCard size={24} />
        </div>
        <h1 className="text-xl font-semibold text-slate-900">Complete Online Payment</h1>
        <p className="text-xs text-slate-500">Order {order.orderNumber} · ${Number(order.totalAmount).toFixed(2)}</p>
        {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>}
        <button
          type="button"
          disabled={busy}
          onClick={handlePayNow}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          {busy && <LoaderCircle size={14} className="animate-spin" />}
          {busy ? "Processing..." : "Pay with Cashfree (Test Mode)"}
        </button>
        {onBack && (
          <button type="button" onClick={onBack} className="w-full rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600">
            Pay Later / Back to Store
          </button>
        )}
      </div>
    </main>
  )
}
