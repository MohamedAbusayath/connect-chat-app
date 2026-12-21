import { useCallback, useEffect, useMemo, useState } from "react"
import { Image as ImageIcon, Package, RefreshCw, Search, Store, Truck, X } from "lucide-react"
import { useAuth } from "../../../context/AuthContext"
import OrderTrackingModal from "../../chats/components/OrderTrackingModal"

const API_URL = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:5000" : "")).replace(/\/+$/, "")

const STATUS_TABS = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "confirmed", label: "Confirmed" },
  { id: "processing", label: "Processing" },
  { id: "shipped", label: "Shipped" },
  { id: "delivered", label: "Delivered" },
  { id: "cancelled", label: "Cancelled" },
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

function statusBadgeClass(status) {
  switch (status) {
    case "delivered":
      return "bg-emerald-50 text-emerald-700 border-emerald-200"
    case "shipped":
    case "processing":
    case "confirmed":
      return "bg-teal-50 text-teal-700 border-teal-200"
    case "cancelled":
    case "returned":
      return "bg-rose-50 text-rose-700 border-rose-200"
    default:
      return "bg-amber-50 text-amber-700 border-amber-200"
  }
}

export default function OrdersPage({ onBrowseStores }) {
  const { authenticatedFetch } = useAuth()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return items.filter((order) => {
      if (statusFilter !== "all" && order.orderStatus !== statusFilter) return false
      if (!q) return true
      return (
        String(order.orderNumber || "").toLowerCase().includes(q) ||
        String(order.shopName || "").toLowerCase().includes(q)
      )
    })
  }, [items, search, statusFilter])

  const hasFilters = Boolean(search.trim()) || statusFilter !== "all"

  return (
    <main className="flex-1 h-full overflow-y-auto bg-slate-50/70">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur px-5 py-4 md:px-8 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">My Orders</h1>
            <p className="text-xs text-slate-500">
              Track, manage and review your purchases{!loading ? ` · ${items.length} ${items.length === 1 ? "order" : "orders"}` : ""}
            </p>
          </div>
          {hasFilters && (
            <button
              type="button"
              onClick={() => { setSearch(""); setStatusFilter("all") }}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Clear filters
            </button>
          )}
        </div>

        <div className="relative w-full max-w-md">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by order number or store name..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-8 py-2 text-sm focus:border-emerald-500 focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="Order status filters">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(tab.id)}
                className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>
      </header>

      <div className="p-5 md:p-8 space-y-4">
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
              <div key={n} className="h-36 rounded-2xl border border-slate-200 bg-white p-5 animate-pulse space-y-3">
                <div className="h-4 w-1/3 rounded bg-slate-200" />
                <div className="h-3 w-1/2 rounded bg-slate-200" />
                <div className="h-8 w-full rounded bg-slate-200" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center max-w-md mx-auto shadow-sm">
            <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
              <Package size={24} />
            </div>
            <h2 className="text-base font-semibold text-slate-900">
              {hasFilters ? "No matching orders" : "No orders yet"}
            </h2>
            <p className="mt-1.5 text-xs text-slate-500">
              {hasFilters
                ? "Try adjusting your search or status filter."
                : "Once you place an order from a store, it will appear here."}
            </p>
            {hasFilters ? (
              <button
                type="button"
                onClick={() => { setSearch(""); setStatusFilter("all") }}
                className="mt-4 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
              >
                Clear filters
              </button>
            ) : onBrowseStores && (
              <button
                type="button"
                onClick={onBrowseStores}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
              >
                <Store size={14} />
                Browse Stores
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((order) => (
              <article key={order.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-3">
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                      <Store size={18} />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{order.shopName || "Store"}</p>
                      <p className="text-xs text-slate-500">
                        {order.orderNumber} · {new Date(order.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${statusBadgeClass(order.orderStatus)}`}>
                      {order.orderStatus}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium uppercase text-slate-700">
                      {order.paymentMethod} · {order.paymentStatus}
                    </span>
                  </div>
                </div>

                <ul className="space-y-2">
                  {(order.items || []).map((item, idx) => (
                    <li key={idx} className="flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="h-9 w-9 shrink-0 rounded-lg bg-slate-100 overflow-hidden grid place-items-center text-slate-400">
                          {item.imageUrl ? (
                            <img src={item.imageUrl} alt={item.productName} className="h-full w-full object-cover" />
                          ) : (
                            <ImageIcon size={14} />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-800">{item.productName}</p>
                          <p className="text-slate-500">Qty: {item.quantity} × {formatINR(item.unitPrice)}</p>
                        </div>
                      </div>
                      <span className="font-medium text-slate-900 shrink-0">{formatINR(item.lineTotal)}</span>
                    </li>
                  ))}
                </ul>

                <div className="border-t border-slate-100 pt-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-500">Total Amount</p>
                    <p className="text-base font-semibold text-emerald-700">{formatINR(order.totalAmount)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTrackingOrderId(order.id)}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                  >
                    <Truck size={14} />
                    Track Order
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <OrderTrackingModal orderId={trackingOrderId} onClose={() => setTrackingOrderId(null)} />
    </main>
  )
}
