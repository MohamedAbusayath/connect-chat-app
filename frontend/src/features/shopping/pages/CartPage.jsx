import { ArrowLeft, LoaderCircle, ShoppingCart } from "lucide-react"
import CartItem from "../components/CartItem"
import CartSummary from "../components/CartSummary"

export default function CartPage({ cart, loading, error, busy, onUpdateQty, onRemove, onClear, onCheckout, onBack }) {
  return (
    <main className="flex-1 h-full overflow-y-auto bg-slate-50/70 p-5 md:p-8 space-y-5">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {onBack && (
            <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800">
              <ArrowLeft size={14} />
              Back to Store
            </button>
          )}
          <h1 className="text-xl font-semibold text-slate-900">Shopping Cart</h1>
        </div>
      </header>

      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      {loading ? (
        <div className="py-12 flex justify-center text-sm text-slate-500 gap-2">
          <LoaderCircle size={18} className="animate-spin text-emerald-600" />
          <span>Loading cart...</span>
        </div>
      ) : !cart || !cart.items?.length ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center max-w-md mx-auto">
          <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
            <ShoppingCart size={24} />
          </div>
          <h2 className="text-base font-semibold text-slate-900">Your cart is empty</h2>
          <p className="mt-1 text-xs text-slate-500">Add products from the storefront to see them here.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          <div className="lg:col-span-2 space-y-3">
            {cart.items.map((item) => (
              <CartItem key={item.id} item={item} disabled={busy} onUpdateQty={onUpdateQty} onRemove={onRemove} />
            ))}
          </div>
          <CartSummary cart={cart} disabled={busy} onClear={onClear} onCheckout={onCheckout} />
        </div>
      )}
    </main>
  )
}
