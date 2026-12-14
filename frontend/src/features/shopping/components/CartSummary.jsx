export default function CartSummary({ cart, onClear, onCheckout, disabled }) {
  return (
    <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
      <h2 className="text-sm font-semibold text-slate-900">Cart Summary</h2>
      <div className="space-y-2 text-xs text-slate-600">
        <div className="flex justify-between">
          <span>Items ({cart.totalItems || 0})</span>
          <span>${Number(cart.subtotal || 0).toFixed(2)}</span>
        </div>
        <div className="border-t border-slate-100 pt-2 flex justify-between text-sm font-semibold text-slate-900">
          <span>Subtotal</span>
          <span>${Number(cart.subtotal || 0).toFixed(2)}</span>
        </div>
      </div>

      {cart.hasUnavailableItems && (
        <p className="text-xs text-rose-600">Some items exceed available stock. Adjust quantities before checkout.</p>
      )}

      {onCheckout && (
        <button
          type="button"
          disabled={disabled || !cart.items?.length || cart.hasUnavailableItems}
          onClick={onCheckout}
          className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          Proceed to Checkout
        </button>
      )}

      <button
        type="button"
        disabled={disabled || !cart.items?.length}
        onClick={onClear}
        className="w-full rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
      >
        Clear Cart
      </button>
    </aside>
  )
}
