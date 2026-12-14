import { useCallback, useEffect, useState } from "react"
import { ArrowLeft, CheckCircle2, CreditCard, LoaderCircle } from "lucide-react"
import { useAuth } from "../../../context/AuthContext"
import { checkoutOrderRequest, getCheckoutSummaryRequest } from "../services/checkoutApi"
import AddressManagementPage from "./AddressManagementPage"
import CheckoutSummary from "../components/CheckoutSummary"
import PaymentPage from "./PaymentPage"

export default function CheckoutPage({ shopId, onBack, onOrderPlaced }) {
  const { authenticatedFetch } = useAuth()
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [addressId, setAddressId] = useState("")
  const [paymentMethod, setPaymentMethod] = useState("cod")
  const [submitting, setSubmitting] = useState(false)
  const [placedOrder, setPlacedOrder] = useState(null)
  const [idempotencyKey] = useState(() => `chk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`)

  const loadSummary = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const data = await getCheckoutSummaryRequest(authenticatedFetch, shopId)
      setSummary(data)
    } catch (err) {
      setError(err.message || "Unable to load checkout summary")
    } finally {
      setLoading(false)
    }
  }, [authenticatedFetch, shopId])

  useEffect(() => {
    loadSummary()
  }, [loadSummary])

  async function handleConfirm() {
    if (!addressId) {
      setError("Please select or add a delivery address")
      return
    }
    setError("")
    setSubmitting(true)
    try {
      const data = await checkoutOrderRequest(authenticatedFetch, {
        shopId,
        addressId,
        paymentMethod,
        idempotencyKey,
      })
      setPlacedOrder(data.order)
      onOrderPlaced?.(data.order)
    } catch (err) {
      setError(err.message || "Unable to place order")
    } finally {
      setSubmitting(false)
    }
  }

  if (placedOrder) {
    if (placedOrder.paymentMethod === "online" && placedOrder.paymentStatus === "pending") {
      return <PaymentPage order={placedOrder} onBack={onBack} />
    }
    return (
      <main className="flex-1 h-full grid place-items-center bg-slate-50/70 p-6">
        <div className="max-w-md w-full rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm space-y-3">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 size={26} />
          </div>
          <h1 className="text-xl font-semibold text-slate-900">Order Placed</h1>
          <p className="text-xs text-slate-500">Order Number: {placedOrder.orderNumber}</p>
          <p className="text-sm text-slate-600">
            Total: ${Number(placedOrder.totalAmount).toFixed(2)} ({placedOrder.paymentMethod.toUpperCase()} · {placedOrder.paymentStatus})
          </p>
          {onBack && (
            <button type="button" onClick={onBack} className="mt-2 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-medium text-white hover:bg-emerald-700">
              Back to Store
            </button>
          )}
        </div>
      </main>
    )
  }

  return (
    <main className="flex-1 h-full overflow-y-auto bg-slate-50/70 p-5 md:p-8 space-y-5">
      <header className="flex items-center gap-3">
        {onBack && (
          <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800">
            <ArrowLeft size={14} />
            Back to Cart
          </button>
        )}
        <h1 className="text-xl font-semibold text-slate-900">Checkout</h1>
      </header>

      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      {loading ? (
        <div className="py-12 flex justify-center text-sm text-slate-500 gap-2">
          <LoaderCircle size={18} className="animate-spin text-emerald-600" />
          <span>Validating cart...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2 space-y-6">
            <AddressManagementPage selectedId={addressId} onSelect={setAddressId} />

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
              <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                <CreditCard size={15} className="text-emerald-600" />
                Payment Method
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {[
                  { id: "cod", label: "Cash on Delivery (COD)", desc: "Pay upon delivery" },
                  { id: "online", label: "Online Payment", desc: "Remains pending until confirmed" },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id)}
                    className={`rounded-xl border p-3 text-left transition ${
                      paymentMethod === m.id ? "border-emerald-600 bg-emerald-50/50" : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <p className="font-semibold text-slate-900">{m.label}</p>
                    <p className="text-slate-500 mt-0.5">{m.desc}</p>
                  </button>
                ))}
              </div>
            </section>
          </div>

          <CheckoutSummary
            summary={summary}
            paymentMethod={paymentMethod}
            onConfirm={handleConfirm}
            submitting={submitting}
            disabled={!addressId}
          />
        </div>
      )}
    </main>
  )
}
