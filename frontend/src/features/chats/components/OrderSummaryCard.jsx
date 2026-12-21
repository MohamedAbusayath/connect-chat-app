import { Package } from "lucide-react"

export default function OrderSummaryCard({ snapshot, onViewOrders, onTrackOrder }) {
  if (!snapshot) return null
  return (
    <div className="mt-2 rounded-xl border border-emerald-200 bg-white p-3 text-xs text-slate-700 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
          <Package size={13} className="text-emerald-600" />
          {snapshot.orderNumber}
        </span>
        <span className="font-semibold text-emerald-700">
          {new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(snapshot.totalAmount || 0))}
        </span>
      </div>
      {snapshot.firstItemName && (
        <p className="text-slate-500">
          {snapshot.firstItemName}{snapshot.itemCount > 1 ? ` (+${snapshot.itemCount - 1} more)` : ""}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <span className="capitalize text-[11px] text-slate-500">
          Status: {snapshot.orderStatus} · {String(snapshot.paymentMethod || "").toUpperCase()} ({snapshot.paymentStatus})
        </span>
        <div className="flex items-center gap-3">
          {onTrackOrder && (
            <button type="button" onClick={onTrackOrder} className="text-[11px] font-medium text-emerald-600 hover:underline">
              Track & Invoice
            </button>
          )}
          {onViewOrders && (
            <button type="button" onClick={onViewOrders} className="text-[11px] font-medium text-slate-600 hover:underline">
              View Orders
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
