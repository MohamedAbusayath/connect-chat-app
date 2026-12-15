import { useEffect, useState } from "react"
import { Download, LoaderCircle, Truck, X } from "lucide-react"
import { useAuth } from "../../../context/AuthContext"

const API_URL = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:5000" : "")).replace(/\/+$/, "")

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
          setInvoiceStatusMsg(invData.message || "Invoice pending finalization")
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

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-base font-semibold text-slate-900">Order Tracking & Invoice</h2>
          <button type="button" onClick={onClose} aria-label="Close tracking" className="text-slate-400 hover:text-slate-700">
            <X size={18} />
          </button>
        </div>

        {loading ? (
          <div className="py-10 flex justify-center text-sm text-slate-500 gap-2">
            <LoaderCircle size={18} className="animate-spin text-emerald-600" />
            <span>Loading order details...</span>
          </div>
        ) : error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>
        ) : tracking && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-sm text-slate-900">{tracking.orderNumber}</span>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-medium capitalize text-emerald-700">{tracking.orderStatus}</span>
            </div>

            {tracking.tracking?.trackingNumber && (
              <div className="rounded-xl bg-slate-50 p-3 space-y-1">
                <p className="font-semibold text-slate-800 flex items-center gap-1.5"><Truck size={14} /> Shipment</p>
                <p className="text-slate-600">Carrier: {tracking.tracking.carrier || "—"} · Tracking: {tracking.tracking.trackingNumber}</p>
                {tracking.tracking.estimatedDelivery && <p className="text-slate-500">ETA: {tracking.tracking.estimatedDelivery}</p>}
              </div>
            )}

            <div className="rounded-xl border border-slate-100 p-3 space-y-1.5">
              <p className="font-semibold text-slate-800">Status History</p>
              {(tracking.statusHistory || []).map((h, idx) => (
                <div key={idx} className="flex justify-between text-slate-600">
                  <span className="capitalize">{h.newStatus}</span>
                  <span className="text-slate-400">{new Date(h.createdAt).toLocaleString()}</span>
                </div>
              ))}
            </div>

            <div className="border-t border-slate-100 pt-3 flex items-center justify-between">
              {invoice ? (
                <>
                  <span className="text-slate-600">Invoice: <strong>{invoice.invoiceNumber}</strong></span>
                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 font-medium text-white hover:bg-emerald-700"
                  >
                    <Download size={13} />
                    Download Invoice PDF
                  </button>
                </>
              ) : (
                <span className="text-slate-500">{invoiceStatusMsg || "Invoice pending finalization"}</span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
