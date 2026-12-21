import { useEffect, useState } from "react"
import { AlertCircle, Check, CreditCard, Download, FileText, LoaderCircle, Truck, X } from "lucide-react"
import { useAuth } from "../../../context/AuthContext"

const API_URL = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:5000" : "")).replace(/\/+$/, "")

const TIMELINE_STEPS = [
  { id: "pending", label: "Order Placed" },
  { id: "confirmed", label: "Confirmed" },
  { id: "processing", label: "Processing" },
  { id: "shipped", label: "Shipped" },
  { id: "delivered", label: "Delivered" },
]

function formatINR(amount) {
  const num = Number(amount || 0)
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: Number.isInteger(num) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(num)
}

export default function OrderTrackingModal({ orderId, onClose }) {
  const { authenticatedFetch } = useAuth()
  const [tracking, setTracking] = useState(null)
  const [invoice, setInvoice] = useState(null)
  const [invoiceStatusMsg, setInvoiceStatusMsg] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!orderId) return
    let active = true
    async function load() {
      setLoading(true)
      setError("")
      setInvoice(null)
      setInvoiceStatusMsg("")
      try {
        const res = await authenticatedFetch(`${API_URL}/api/orders/${encodeURIComponent(orderId)}/tracking`)
        const data = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(data.message || "Unable to load order tracking")
        if (active) setTracking(data.data?.tracking || null)

        const invRes = await authenticatedFetch(`${API_URL}/api/invoices/order/${encodeURIComponent(orderId)}`)
        const invData = await invRes.json().catch(() => ({}))
        if (invRes.ok && invData.data?.invoice) {
          if (active) setInvoice(invData.data.invoice)
        } else if (active) {
          setInvoiceStatusMsg(invData.message || "Invoice is not finalized yet")
        }
      } catch (err) {
        if (active) setError(err.message || "Unable to load order tracking")
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [orderId, authenticatedFetch])

  async function handleDownloadPdf() {
    const res = await authenticatedFetch(`${API_URL}/api/invoices/order/${encodeURIComponent(orderId)}/pdf`)
    if (!res.ok) return
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${invoice?.invoiceNumber || "invoice"}.pdf`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (!orderId) return null

  const isCancelledOrReturned = tracking && ["cancelled", "returned"].includes(tracking.orderStatus)
  const currentStepIdx = tracking ? TIMELINE_STEPS.findIndex((s) => s.id === tracking.orderStatus) : -1

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center sm:p-4">
      <div className="w-full sm:max-w-2xl h-[92vh] sm:h-auto sm:max-h-[90vh] rounded-t-2xl sm:rounded-2xl bg-white shadow-xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 shrink-0">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Order Tracking</h2>
            {tracking && <p className="text-xs text-slate-500">{tracking.orderNumber}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close tracking" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
          {loading ? (
            <div className="py-14 flex justify-center text-sm text-slate-500 gap-2">
              <LoaderCircle size={18} className="animate-spin text-emerald-600" />
              <span>Loading order details...</span>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">{error}</div>
          ) : tracking && (
            <>
              {isCancelledOrReturned ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 flex items-center gap-3 text-rose-800">
                  <AlertCircle size={18} className="shrink-0" />
                  <div>
                    <p className="font-semibold capitalize">Order {tracking.orderStatus}</p>
                    <p className="text-[11px] text-rose-700 mt-0.5">
                      Updated {new Date(tracking.updatedAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              ) : (
                <section className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                  <p className="font-semibold text-slate-800 mb-3">Order Progress</p>
                  <div className="grid grid-cols-5 gap-2">
                    {TIMELINE_STEPS.map((step, idx) => {
                      const completed = currentStepIdx > idx || (currentStepIdx === idx && step.id === "delivered")
                      const current = currentStepIdx === idx && !completed
                      return (
                        <div key={step.id} className="flex flex-col items-center text-center gap-1.5">
                          <div className={`grid h-7 w-7 place-items-center rounded-full border text-[11px] font-semibold ${
                            completed
                              ? "border-emerald-600 bg-emerald-600 text-white"
                              : current
                                ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                                : "border-slate-200 bg-white text-slate-400"
                          }`}>
                            {completed ? <Check size={13} /> : idx + 1}
                          </div>
                          <span className={`text-[11px] leading-tight ${completed || current ? "font-medium text-slate-900" : "text-slate-400"}`}>
                            {step.label}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </section>
              )}

              <section className="rounded-xl border border-slate-200 p-4 space-y-1.5">
                <p className="font-semibold text-slate-800 flex items-center gap-1.5">
                  <Truck size={14} className="text-emerald-600" />
                  Shipment Details
                </p>
                {tracking.tracking?.trackingNumber ? (
                  <div className="text-slate-600 space-y-0.5">
                    <p>Carrier: <span className="font-medium text-slate-900">{tracking.tracking.carrier || "—"}</span></p>
                    <p>Tracking Reference: <span className="font-medium text-slate-900">{tracking.tracking.trackingNumber}</span></p>
                    {tracking.tracking.estimatedDelivery && (
                      <p>Estimated Delivery: <span className="font-medium text-slate-900">{tracking.tracking.estimatedDelivery}</span></p>
                    )}
                  </div>
                ) : (
                  <p className="text-slate-500">Shipment tracking details will appear here once the seller dispatches your order.</p>
                )}
              </section>

              <section className="rounded-xl border border-slate-200 p-4 space-y-2">
                <p className="font-semibold text-slate-800">Items & Pricing</p>
                <div className="divide-y divide-slate-100">
                  {(tracking.items || []).map((item, idx) => (
                    <div key={idx} className="py-2 flex justify-between gap-3">
                      <span className="text-slate-700">{item.productName} × {item.quantity} ({formatINR(item.unitPrice)})</span>
                      <span className="font-medium text-slate-900">{formatINR(item.lineTotal)}</span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-slate-100 pt-2 flex justify-between text-sm font-semibold text-slate-900">
                  <span>Total</span>
                  <span className="text-emerald-700">{formatINR(tracking.totalAmount)}</span>
                </div>
              </section>

              <section className="rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-slate-700">
                  <CreditCard size={14} className="text-emerald-600" />
                  <span>Payment: <strong className="uppercase">{tracking.paymentMethod}</strong> · <span className="capitalize">{tracking.paymentStatus}</span></span>
                </div>
                <span className="font-semibold text-slate-900">{formatINR(tracking.totalAmount)}</span>
              </section>

              <section className="rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <FileText size={14} className="text-emerald-600" />
                  {invoice ? (
                    <div>
                      <p className="font-semibold text-slate-900">Invoice {invoice.invoiceNumber}</p>
                      {invoice.finalizedAt && (
                        <p className="text-[11px] text-slate-500">Finalized {new Date(invoice.finalizedAt).toLocaleDateString()}</p>
                      )}
                    </div>
                  ) : (
                    <div>
                      <p className="font-medium text-slate-800">Invoice Pending</p>
                      <p className="text-[11px] text-slate-500">{invoiceStatusMsg || "The seller has not finalized this invoice yet."}</p>
                    </div>
                  )}
                </div>
                {invoice && (
                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 font-medium text-white hover:bg-emerald-700"
                  >
                    <Download size={13} />
                    Download PDF
                  </button>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
