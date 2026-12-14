import { Image as ImageIcon, Minus, Plus, Trash2 } from "lucide-react"

export default function CartItem({ item, onUpdateQty, onRemove, disabled }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <div className="h-14 w-14 shrink-0 rounded-xl bg-slate-100 overflow-hidden grid place-items-center text-slate-400">
          {item.imageUrl ? (
            <img src={item.imageUrl} alt={item.productName} className="h-full w-full object-cover" />
          ) : (
            <ImageIcon size={18} />
          )}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">{item.productName}</p>
          {item.variantName && <p className="text-xs text-slate-500">{item.variantName}</p>}
          <p className="text-xs font-medium text-emerald-700 mt-0.5">${Number(item.unitPrice).toFixed(2)}</p>
          {!item.isAvailable && (
            <p className="text-[11px] font-medium text-rose-600 mt-0.5">Unavailable or exceeds stock ({item.availableQuantity} left)</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex items-center rounded-xl border border-slate-200">
          <button
            type="button"
            disabled={disabled || item.quantity <= 1}
            onClick={() => onUpdateQty(item.id, item.quantity - 1)}
            className="p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            aria-label="Decrease quantity"
          >
            <Minus size={13} />
          </button>
          <span className="px-3 text-xs font-semibold text-slate-900">{item.quantity}</span>
          <button
            type="button"
            disabled={disabled || item.quantity >= item.availableQuantity}
            onClick={() => onUpdateQty(item.id, item.quantity + 1)}
            className="p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            aria-label="Increase quantity"
          >
            <Plus size={13} />
          </button>
        </div>
        <span className="w-16 text-right text-sm font-semibold text-slate-900">${Number(item.lineTotal).toFixed(2)}</span>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onRemove(item.id)}
          className="rounded-lg border border-rose-200 p-2 text-rose-600 hover:bg-rose-50 disabled:opacity-40"
          aria-label="Remove item"
        >
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  )
}
