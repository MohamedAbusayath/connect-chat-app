import OrderSummaryCard from "./OrderSummaryCard"

export default function OrderEventMessage({ message, onViewOrders, onTrackOrder }) {
  const snapshot = message?.orderEvent?.snapshot
  const label = String(message?.orderEvent?.eventType || "order_event").replace(/_/g, " ")

  return (
    <div className="mx-auto my-2 max-w-md rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-center">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">{label}</p>
      <p className="mt-0.5 text-xs text-slate-700">{message.content}</p>
      <OrderSummaryCard
        snapshot={snapshot}
        onViewOrders={onViewOrders}
        onTrackOrder={message?.orderEvent?.orderId ? () => onTrackOrder?.(message.orderEvent.orderId) : undefined}
      />
    </div>
  )
}
