import { useCallback, useEffect, useState } from "react"
import { LoaderCircle, RefreshCw, Search, ShoppingCart } from "lucide-react"
import { useAuth } from "../../../context/AuthContext"
import { getPublicStoreRequest, listPublicStoreProductsRequest } from "../services/storesApi"
import {
  addCartItemRequest,
  clearCartRequest,
  getCartRequest,
  removeCartItemRequest,
  updateCartItemRequest,
} from "../../shopping/services/cartApi"
import StorefrontHeader from "../components/StorefrontHeader"
import ProductCard from "../components/ProductCard"
import ProductDetailsModal from "../components/ProductDetailsModal"
import CartPage from "../../shopping/pages/CartPage"
import CheckoutPage from "../../shopping/pages/CheckoutPage"

export default function StorefrontPage({ slug, onBack }) {
  const { authenticatedFetch } = useAuth()
  const [store, setStore] = useState(null)
  const [products, setProducts] = useState([])
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [selectedProduct, setSelectedProduct] = useState(null)
  const [cartOpen, setCartOpen] = useState(false)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [cart, setCart] = useState(null)
  const [cartBusy, setCartBusy] = useState(false)
  const [cartError, setCartError] = useState("")

  const loadStorefront = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const [storeData, productsData] = await Promise.all([
        getPublicStoreRequest(slug),
        listPublicStoreProductsRequest(slug, { search: search.trim(), page, limit: 12 }),
      ])
      setStore(storeData?.shop || null)
      setProducts(productsData?.items || [])
      setPagination(productsData?.pagination || { page: 1, totalPages: 1, total: 0 })
      if (storeData?.shop?.id) {
        getCartRequest(authenticatedFetch, storeData.shop.id)
          .then((c) => setCart(c?.cart || null))
          .catch(() => {})
      }
    } catch (err) {
      setError(err.message || "Unable to load storefront")
    } finally {
      setLoading(false)
    }
  }, [slug, search, page, authenticatedFetch])

  async function handleAddToCart(product, variantId = null) {
    if (!store?.id) return
    setCartError("")
    setCartBusy(true)
    try {
      const data = await addCartItemRequest(authenticatedFetch, store.id, {
        productId: product.id,
        variantId: variantId ?? product.variants?.[0]?.id ?? null,
        quantity: 1,
      })
      setCart(data.cart)
      setSelectedProduct(null)
    } catch (err) {
      setCartError(err.message || "Unable to add to cart")
    } finally {
      setCartBusy(false)
    }
  }

  async function handleUpdateQty(itemId, quantity) {
    if (!store?.id) return
    setCartBusy(true)
    setCartError("")
    try {
      const data = await updateCartItemRequest(authenticatedFetch, store.id, itemId, quantity)
      setCart(data.cart)
    } catch (err) {
      setCartError(err.message || "Unable to update quantity")
    } finally {
      setCartBusy(false)
    }
  }

  async function handleRemoveItem(itemId) {
    if (!store?.id) return
    setCartBusy(true)
    setCartError("")
    try {
      const data = await removeCartItemRequest(authenticatedFetch, store.id, itemId)
      setCart(data.cart)
    } catch (err) {
      setCartError(err.message || "Unable to remove item")
    } finally {
      setCartBusy(false)
    }
  }

  async function handleClearCart() {
    if (!store?.id) return
    setCartBusy(true)
    setCartError("")
    try {
      const data = await clearCartRequest(authenticatedFetch, store.id)
      setCart(data.cart)
    } catch (err) {
      setCartError(err.message || "Unable to clear cart")
    } finally {
      setCartBusy(false)
    }
  }

  useEffect(() => {
    loadStorefront()
  }, [loadStorefront])

  if (loading && !store) {
    return (
      <main className="flex-1 h-full grid place-items-center bg-slate-50/70 p-6">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <LoaderCircle size={18} className="animate-spin text-emerald-600" />
          <span>Loading storefront...</span>
        </div>
      </main>
    )
  }

  if (error && !store) {
    return (
      <main className="flex-1 h-full grid place-items-center bg-slate-50/70 p-6">
        <div className="max-w-md w-full rounded-2xl border border-rose-200 bg-white p-6 text-center space-y-3">
          <p className="text-sm text-rose-700">{error}</p>
          <div className="flex justify-center gap-2">
            <button type="button" onClick={loadStorefront} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-medium text-white">
              <RefreshCw size={13} />
              Retry
            </button>
            {onBack && (
              <button type="button" onClick={onBack} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600">
                Back to Stores
              </button>
            )}
          </div>
        </div>
      </main>
    )
  }

  if (checkoutOpen && store?.id) {
    return (
      <CheckoutPage
        shopId={store.id}
        onBack={() => setCheckoutOpen(false)}
        onOrderPlaced={() => {
          setCart(null)
          setCartOpen(false)
        }}
      />
    )
  }

  if (cartOpen) {
    return (
      <CartPage
        cart={cart}
        loading={false}
        error={cartError}
        busy={cartBusy}
        onUpdateQty={handleUpdateQty}
        onRemove={handleRemoveItem}
        onClear={handleClearCart}
        onCheckout={() => setCheckoutOpen(true)}
        onBack={() => setCartOpen(false)}
      />
    )
  }

  return (
    <main className="flex-1 h-full overflow-y-auto bg-slate-50/70 p-5 md:p-8 space-y-6">
      {store && <StorefrontHeader store={store} onBack={onBack} />}

      {cartError && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{cartError}</div>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setPage(1); setSearch(e.target.value) }}
            placeholder="Search products in this store..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-500">{pagination.total} products</span>
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700"
          >
            <ShoppingCart size={14} />
            Cart ({cart?.totalItems || 0})
          </button>
        </div>
      </div>

      {products.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No active products found in this store.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} onSelect={setSelectedProduct} onAddToCart={handleAddToCart} />
          ))}
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-end gap-2 text-xs">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 disabled:opacity-50">
            Previous
          </button>
          <span className="text-slate-600">Page {pagination.page} of {pagination.totalPages}</span>
          <button type="button" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 disabled:opacity-50">
            Next
          </button>
        </div>
      )}

      <ProductDetailsModal product={selectedProduct} onClose={() => setSelectedProduct(null)} onAddToCart={handleAddToCart} />
    </main>
  )
}
