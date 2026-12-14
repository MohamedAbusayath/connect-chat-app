import { Image as ImageIcon } from "lucide-react"

export default function ProductCard({ product, onSelect, onAddToCart }) {
  const hasCompareAt = product.compareAtPrice != null && Number(product.compareAtPrice) > Number(product.basePrice)

  return (
    <article className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm flex flex-col justify-between">
      <div className="h-40 w-full bg-slate-100 overflow-hidden grid place-items-center text-slate-400">
        {product.images?.[0]?.url ? (
          <img src={product.images[0].url} alt={product.name} className="h-full w-full object-cover" />
        ) : (
          <ImageIcon size={24} />
        )}
      </div>
      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <h3 className="truncate text-sm font-semibold text-slate-900">{product.name}</h3>
          <p className="mt-1 line-clamp-2 text-xs text-slate-500">{product.description}</p>
        </div>

        <div className="space-y-2">
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-semibold text-emerald-700">${Number(product.basePrice).toFixed(2)}</span>
            {hasCompareAt && (
              <span className="text-xs text-slate-400 line-through">${Number(product.compareAtPrice).toFixed(2)}</span>
            )}
          </div>
          {product.variants?.length > 0 && (
            <p className="text-[11px] text-slate-500">{product.variants.length} variants available</p>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onSelect?.(product)}
              className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              View
            </button>
            {onAddToCart && (
              <button
                type="button"
                onClick={() => onAddToCart(product)}
                className="flex-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-emerald-700"
              >
                Add to Cart
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}
