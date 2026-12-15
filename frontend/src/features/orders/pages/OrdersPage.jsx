import { useCallback, useEffect, useState } from "react"
import { Package, RefreshCw, Store, Truck } from "lucide-react"
import { useAuth } from "../../../context/AuthContext"
import OrderTrackingModal from "../../chats/components/OrderTrackingModal"

const API_URL = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:5000" : "")).replace(/\/+$/, "")

export default function OrdersPage({ onBrowseStores }) {
  const { authenticatedFetch } = useAuth()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [trackingOrderId, setTrackingOrderId] = useState(null)

  const loadOrders = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const res = await authenticatedFetch(`${API_URL}/api/orders/mine`)
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || "Unable to load your orders")
      setItems(data.data?.items || [])
    } catch (err) {
      setError(err.message || "Unable to load your orders")
    } finally {
      setLoading(false)
    }
  }, [authenticatedFetch])

  useEffect(() => {
    loadOrders()
  }, [loadOrders])

  return (
    <main className="flex-1 h-full overflow-y-auto bg-slate-50/70 p-5 md:p-8 space-y-5">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">My Orders</h1>
          <p className="text-xs text-slate-500">Track your orders and download finalized invoices.</p>
        </div>
      </header>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex items-center justify-between gap-3">
          <p className="text-sm text-rose-700">{error}</p>
          <button
            type="button"
            onClick={loadOrders}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-medium text-rose-700 border border-rose-200 hover:bg-rose-100"
          >
            <RefreshCw size={13} />
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-28 rounded-2xl border border-slate-200 bg-white p-5 animate-pulse space-y-3">
              <div className="h-4 w-1/3 rounded bg-slate-200" />
              <div className="h-3 w-1/2 rounded bg-slate-200" />
              <div className="h-3 w-1/4 rounded bg-slate-200" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center max-w-md mx-auto shadow-sm">
          <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
            <Package size={28} />
          </div>
          <h2 className="text-lg font-semibold text-slate-900">No orders yet</h2>
          <p className="mt-1.5 text-xs text-slate-500">
            Once you place an order from a store, it will appear here.
          </p>
          {onBrowseStores && (
            <button
              type="button"
              onClick={onBrowseStores}
              className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
            >
              <Store size={14} />
              Browse Stores
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((order) => (
            <article key={order.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{order.orderNumber}</p>
                  <p className="text-xs text-slate-500">
                    {order.shopName || "Store"} · {new Date(order.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium capitalize text-slate-700">
                    {order.orderStatus}
                  </span>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium uppercase text-emerald-700">
                    {order.paymentMethod} · {order.paymentStatus}
                  </span>
                </div>
              </div>

              <ul className="text-xs text-slate-600 space-y-1">
                {(order.items || []).map((item, idx) => (
                  <li key={idx} className="flex justify-between">
                    <span>{item.productName} × {item.quantity}</span>
                    <span>${Number(item.lineTotal).toFixed(2)}</span>
                  </li>
                ))}
              </ul>

              <div className="border-t border-slate-100 pt-3 flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm font-semibold text-emerald-700">Total: ${Number(order.totalAmount).toFixed(2)}</span>
                <button
                  type="button"
                  onClick={() => setTrackingOrderId(order.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                >
                  <Truck size={13} />
                  Track & Invoice
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <OrderTrackingModal orderId={trackingOrderId} onClose={() => setTrackingOrderId(null)} />
    </main>
  )
}
