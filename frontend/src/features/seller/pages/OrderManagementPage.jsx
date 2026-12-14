import { useCallback, useEffect, useState } from "react"
import { Eye, LoaderCircle, Search, Truck, X } from "lucide-react"
import { useAuth } from "../../../context/AuthContext"
import { listSellerOrdersRequest, updateOrderStatusRequest } from "../services/orderApi"

const ALLOWED_NEXT = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: ["returned"],
  cancelled: [],
  returned: [],
}

export default function OrderManagementPage() {
  const { authenticatedFetch } = useAuth()
  const [items, setItems] = useState([])
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [paymentFilter, setPaymentFilter] = useState("")
  const [page, setPage] = useState(1)

  const [selected, setSelected] = useState(null)
  const [nextStatus, setNextStatus] = useState("")
  const [reason, setReason] = useState("")
  const [carrier, setCarrier] = useState("")
  const [trackingNumber, setTrackingNumber] = useState("")
  const [trackingUrl, setTrackingUrl] = useState("")
  const [estimatedDelivery, setEstimatedDelivery] = useState("")
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState("")

  const loadOrders = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const data = await listSellerOrdersRequest(authenticatedFetch, {
        page,
        limit: 10,
        search: search.trim(),
        status: statusFilter,
        paymentStatus: paymentFilter,
      })
      setItems(data.items || [])
      setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 })
    } catch (err) {
      setError(err.message || "Unable to load orders")
    } finally {
      setLoading(false)
    }
  }, [authenticatedFetch, page, search, statusFilter, paymentFilter])

  useEffect(() => {
    loadOrders()
  }, [loadOrders])

  function openOrder(order) {
    setSelected(order)
    const allowed = ALLOWED_NEXT[order.orderStatus] || []
    setNextStatus(allowed[0] || "")
    setReason("")
    setCarrier(order.tracking?.carrier || "")
    setTrackingNumber(order.tracking?.trackingNumber || "")
    setTrackingUrl(order.tracking?.trackingUrl || "")
    setEstimatedDelivery(order.tracking?.estimatedDelivery || "")
    setActionError("")
  }

  async function handleStatusUpdate(e) {
    e.preventDefault()
    if (!selected || !nextStatus) return
    setActionError("")
    setSaving(true)
    try {
      const payload = { status: nextStatus, reason: reason.trim() }
      if (nextStatus === "shipped" || carrier || trackingNumber || trackingUrl || estimatedDelivery) {
        payload.tracking = { carrier, trackingNumber, trackingUrl, estimatedDelivery }
      }
      const data = await updateOrderStatusRequest(authenticatedFetch, selected.id, payload)
      setSelected(data.order)
      await loadOrders()
    } catch (err) {
      setActionError(err.message || "Unable to update order")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-xl font-semibold text-slate-900">Orders</h1>
        <p className="text-xs text-slate-500">{pagination.total} total orders</p>
      </header>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setPage(1); setSearch(e.target.value) }}
            placeholder="Search by order number or customer..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <select value={statusFilter} onChange={(e) => { setPage(1); setStatusFilter(e.target.value) }} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option>
          <option value="processing">Processing</option>
          <option value="shipped">Shipped</option>
          <option value="delivered">Delivered</option>
          <option value="cancelled">Cancelled</option>
          <option value="returned">Returned</option>
        </select>
        <select value={paymentFilter} onChange={(e) => { setPage(1); setPaymentFilter(e.target.value) }} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
          <option value="">All Payments</option>
          <option value="pending">Pending</option>
          <option value="paid">Paid</option>
          <option value="failed">Failed</option>
          <option value="refunded">Refunded</option>
        </select>
      </div>

      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      {loading ? (
        <div className="py-12 flex justify-center text-sm text-slate-500 gap-2">
          <LoaderCircle size={18} className="animate-spin text-emerald-600" />
          <span>Loading orders...</span>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No orders yet. Orders placed by customers will appear here.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((order) => (
            <div key={order.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">{order.orderNumber}</p>
                <p className="text-xs text-slate-500">Customer: {order.customerId} · {new Date(order.createdAt).toLocaleDateString()}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-semibold text-emerald-700">${Number(order.totalAmount).toFixed(2)}</span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium capitalize text-slate-700">{order.orderStatus}</span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium capitalize text-emerald-700">{order.paymentMethod} · {order.paymentStatus}</span>
                <button type="button" onClick={() => openOrder(order)} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                  <Eye size={13} />
                  Details
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">{selected.orderNumber}</h2>
                <p className="text-xs text-slate-500 capitalize">Status: {selected.orderStatus} · Payment: {selected.paymentMethod} ({selected.paymentStatus})</p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="text-slate-400 hover:text-slate-700"><X size={18} /></button>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs space-y-1">
              <p className="font-semibold text-slate-800">Items</p>
              {(selected.items || []).map((item, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>{item.productName} ({item.sku}) × {item.quantity}</span>
                  <span className="font-medium">${Number(item.lineTotal).toFixed(2)}</span>
                </div>
              ))}
              <div className="border-t border-slate-200 pt-1.5 flex justify-between font-semibold text-slate-900">
                <span>Total</span>
                <span>${Number(selected.totalAmount).toFixed(2)}</span>
              </div>
            </div>

            {(ALLOWED_NEXT[selected.orderStatus] || []).length > 0 && (
              <form onSubmit={handleStatusUpdate} className="space-y-3 border-t border-slate-100 pt-3">
                <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5"><Truck size={14} /> Update Status & Shipping</p>
                {actionError && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{actionError}</div>}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select value={nextStatus} onChange={(e) => setNextStatus(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white">
                    {(ALLOWED_NEXT[selected.orderStatus] || []).map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                  <input placeholder="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
                  <input placeholder="Carrier" value={carrier} onChange={(e) => setCarrier(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
                  <input placeholder="Tracking Number" value={trackingNumber} onChange={(e) => setTrackingNumber(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
                  <input placeholder="Tracking URL (https://...)" value={trackingUrl} onChange={(e) => setTrackingUrl(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
                  <input placeholder="Estimated Delivery" value={estimatedDelivery} onChange={(e) => setEstimatedDelivery(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
                </div>
                <div className="flex justify-end">
                  <button type="submit" disabled={saving} className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-60">
                    {saving ? "Updating..." : "Update Order"}
                  </button>
                </div>
              </form>
            )}

            <div className="border-t border-slate-100 pt-3">
              <p className="text-xs font-semibold text-slate-900 mb-2">Status History</p>
              <ul className="space-y-1.5 text-xs text-slate-600">
                {(selected.statusHistory || []).map((h, idx) => (
                  <li key={idx} className="flex justify-between">
                    <span>{h.previousStatus ? `${h.previousStatus} → ` : ""}{h.newStatus}{h.reason ? ` (${h.reason})` : ""}</span>
                    <span className="text-slate-400">{new Date(h.createdAt).toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
