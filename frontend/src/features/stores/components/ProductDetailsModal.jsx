import { useState } from "react"
import { Image as ImageIcon, X } from "lucide-react"

export default function ProductDetailsModal({ product, onClose, onAddToCart }) {
  const variants = product?.variants || []
  const [selectedVariantId, setSelectedVariantId] = useState(variants[0]?.id || "")

  if (!product) return null

  const activeVariant = variants.find((v) => v.id === selectedVariantId) || null
  const displayPrice = activeVariant?.priceOverride != null ? activeVariant.priceOverride : product.basePrice

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{product.name}</h2>
            <p className="text-xs text-slate-500">SKU: {activeVariant ? activeVariant.sku : product.sku} · {product.category}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close product details" className="text-slate-400 hover:text-slate-700">
            <X size={18} />
          </button>
        </div>

        <div className="h-52 w-full rounded-xl bg-slate-100 overflow-hidden grid place-items-center text-slate-400">
          {product.images?.[0]?.url ? (
            <img src={product.images[0].url} alt={product.name} className="h-full w-full object-cover" />
          ) : (
            <ImageIcon size={28} />
          )}
        </div>

        <p className="text-sm leading-relaxed text-slate-600">{product.description}</p>

        {variants.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-800">Select Variant</p>
            <div className="flex flex-wrap gap-2">
              {variants.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedVariantId(v.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-medium border transition ${
                    v.id === selectedVariantId
                      ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {v.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-slate-100 pt-3">
          <span className="text-lg font-semibold text-emerald-700">${Number(displayPrice).toFixed(2)}</span>
          {onAddToCart ? (
            <button
              type="button"
              onClick={() => onAddToCart(product, activeVariant?.id || null)}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
            >
              Add to Cart
            </button>
          ) : (
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">Active</span>
          )}
        </div>
      </div>
    </div>
  )
}
