export default function CheckoutSummary({ summary, paymentMethod, onConfirm, submitting, disabled }) {
  return (
    <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
      <h2 className="text-sm font-semibold text-slate-900">Order Summary</h2>
      <div className="space-y-1.5 text-xs text-slate-600">
        {(summary?.items || []).map((item) => (
          <div key={item.id} className="flex justify-between gap-2">
            <span className="truncate">{item.productName} × {item.quantity}</span>
            <span className="font-medium">${Number(item.lineTotal).toFixed(2)}</span>
          </div>
        ))}
        <div className="border-t border-slate-100 pt-2 flex justify-between">
          <span>Subtotal</span>
          <span>${Number(summary?.subtotal || 0).toFixed(2)}</span>
        </div>
        <div className="flex justify-between">
          <span>Shipping</span>
          <span>${Number(summary?.shippingFee || 0).toFixed(2)}</span>
        </div>
        <div className="border-t border-slate-100 pt-2 flex justify-between text-sm font-semibold text-slate-900">
          <span>Total ({paymentMethod.toUpperCase()})</span>
          <span>${Number(summary?.totalAmount || 0).toFixed(2)}</span>
        </div>
      </div>

      <button
        type="button"
        disabled={disabled || submitting || summary?.hasUnavailableItems}
        onClick={onConfirm}
        className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
      >
        {submitting ? "Placing Order..." : "Confirm Order"}
      </button>
    </aside>
  )
}
