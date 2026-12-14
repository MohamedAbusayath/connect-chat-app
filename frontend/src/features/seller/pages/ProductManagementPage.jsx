import { useCallback, useEffect, useState } from "react"
import { Edit2, Image as ImageIcon, LoaderCircle, Plus, Search, Trash2, X } from "lucide-react"
import { useAuth } from "../../../context/AuthContext"
import {
  createProductRequest,
  deleteProductRequest,
  listProductsRequest,
  updateProductRequest,
} from "../services/productApi"

const EMPTY_FORM = {
  name: "",
  description: "",
  category: "groceries",
  brand: "",
  sku: "",
  basePrice: "",
  compareAtPrice: "",
  status: "draft",
  images: [],
  variants: [],
}

export default function ProductManagementPage() {
  const { authenticatedFetch } = useAuth()
  const [items, setItems] = useState([])
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const [search, setSearch] = useState("")
  const [categoryFilter, setCategoryFilter] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [page, setPage] = useState(1)

  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [imageUrlInput, setImageUrlInput] = useState("")
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState("")

  const loadProducts = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const data = await listProductsRequest(authenticatedFetch, {
        page,
        limit: 10,
        search: search.trim(),
        category: categoryFilter,
        status: statusFilter,
      })
      setItems(data.items || [])
      setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 })
    } catch (err) {
      setError(err.message || "Unable to load products")
    } finally {
      setLoading(false)
    }
  }, [authenticatedFetch, page, search, categoryFilter, statusFilter])

  useEffect(() => {
    loadProducts()
  }, [loadProducts])

  function openAddForm() {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setImageUrlInput("")
    setFormError("")
    setFormOpen(true)
  }

  function openEditForm(product) {
    setEditingId(product.id)
    setForm({
      name: product.name || "",
      description: product.description || "",
      category: product.category || "groceries",
      brand: product.brand || "",
      sku: product.sku || "",
      basePrice: String(product.basePrice ?? ""),
      compareAtPrice: product.compareAtPrice != null ? String(product.compareAtPrice) : "",
      status: product.status || "draft",
      images: product.images || [],
      variants: (product.variants || []).map((v) => ({
        name: v.name || "",
        sku: v.sku || "",
        priceOverride: v.priceOverride != null ? String(v.priceOverride) : "",
        attributes: {
          size: v.attributes?.size || "",
          colour: v.attributes?.colour || "",
          weight: v.attributes?.weight || "",
        },
        imageUrl: v.imageUrl || "",
      })),
    })
    setImageUrlInput("")
    setFormError("")
    setFormOpen(true)
  }

  function addImage() {
    const url = imageUrlInput.trim()
    if (!url) return
    setForm((prev) => ({
      ...prev,
      images: [...prev.images, { url, alt: prev.name || "Product image" }],
    }))
    setImageUrlInput("")
  }

  function removeImage(index) {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
    }))
  }

  function addVariant() {
    setForm((prev) => ({
      ...prev,
      variants: [
        ...prev.variants,
        { name: "", sku: "", priceOverride: "", attributes: { size: "", colour: "", weight: "" }, imageUrl: "" },
      ],
    }))
  }

  function updateVariant(index, field, value) {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.map((v, i) => (i === index ? { ...v, [field]: value } : v)),
    }))
  }

  function updateVariantAttr(index, attr, value) {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.map((v, i) => (
        i === index ? { ...v, attributes: { ...v.attributes, [attr]: value } } : v
      )),
    }))
  }

  function removeVariant(index) {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.filter((_, i) => i !== index),
    }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setFormError("")
    setSaving(true)
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        category: form.category.trim(),
        brand: form.brand.trim(),
        sku: form.sku.trim().toUpperCase(),
        basePrice: Number(form.basePrice),
        compareAtPrice: form.compareAtPrice !== "" ? Number(form.compareAtPrice) : null,
        status: form.status,
        images: form.images,
        variants: form.variants.map((v) => ({
          name: v.name.trim(),
          sku: v.sku.trim().toUpperCase(),
          priceOverride: v.priceOverride !== "" ? Number(v.priceOverride) : null,
          attributes: v.attributes,
          imageUrl: v.imageUrl || "",
        })),
      }
      if (editingId) {
        await updateProductRequest(authenticatedFetch, editingId, payload)
      } else {
        await createProductRequest(authenticatedFetch, payload)
      }
      setFormOpen(false)
      await loadProducts()
    } catch (err) {
      setFormError(err.message || "Unable to save product")
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(productId) {
    try {
      await deleteProductRequest(authenticatedFetch, productId)
      await loadProducts()
    } catch (err) {
      setError(err.message || "Unable to delete product")
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Products</h1>
          <p className="text-xs text-slate-500">{pagination.total} total products</p>
        </div>
        <button
          type="button"
          onClick={openAddForm}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
        >
          <Plus size={15} />
          Add Product
        </button>
      </header>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setPage(1); setSearch(e.target.value) }}
            placeholder="Search by name, SKU, or brand..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => { setPage(1); setCategoryFilter(e.target.value) }}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Categories</option>
          <option value="groceries">Groceries</option>
          <option value="textiles">Textiles</option>
          <option value="restaurants">Restaurants</option>
          <option value="electronics">Electronics</option>
          <option value="other">Other</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => { setPage(1); setStatusFilter(e.target.value) }}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="active">Active</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 flex justify-center text-sm text-slate-500 gap-2">
          <LoaderCircle size={18} className="animate-spin text-emerald-600" />
          <span>Loading products...</span>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No products found. Click "Add Product" to create your first listing.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((product) => (
            <div key={product.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex gap-4">
              <div className="h-16 w-16 shrink-0 rounded-xl bg-slate-100 overflow-hidden grid place-items-center text-slate-400">
                {product.images?.[0]?.url ? (
                  <img src={product.images[0].url} alt={product.name} className="h-full w-full object-cover" />
                ) : (
                  <ImageIcon size={20} />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="truncate text-sm font-semibold text-slate-900">{product.name}</p>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium capitalize text-slate-700">
                    {product.status}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">SKU: {product.sku} · {product.category}</p>
                <div className="mt-2 flex items-center justify-between">
                  <p className="text-sm font-semibold text-emerald-700">${Number(product.basePrice).toFixed(2)}</p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditForm(product)}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                      aria-label={`Edit ${product.name}`}
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(product.id)}
                      className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                      aria-label={`Delete ${product.name}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-end gap-2 text-xs">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 disabled:opacity-50"
          >
            Previous
          </button>
          <span className="text-slate-600">Page {pagination.page} of {pagination.totalPages}</span>
          <button
            type="button"
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}

      {formOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={handleSubmit} className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">{editingId ? "Edit Product" : "Add Product"}</h2>
              <button type="button" onClick={() => setFormOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>

            {formError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Product Name *</label>
                <input required minLength={2} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">SKU *</label>
                <input required minLength={2} value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Category *</label>
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white">
                  <option value="groceries">Groceries</option>
                  <option value="textiles">Textiles</option>
                  <option value="restaurants">Restaurants</option>
                  <option value="electronics">Electronics</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Base Price *</label>
                <input required type="number" step="0.01" min="0" value={form.basePrice} onChange={(e) => setForm({ ...form, basePrice: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Compare-at Price</label>
                <input type="number" step="0.01" min="0" value={form.compareAtPrice} onChange={(e) => setForm({ ...form, compareAtPrice: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Brand</label>
                <input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white">
                  <option value="draft">Draft</option>
                  <option value="active">Active</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Description *</label>
                <textarea required minLength={5} rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700">Product Images (URL)</label>
              <div className="flex gap-2">
                <input type="url" value={imageUrlInput} onChange={(e) => setImageUrlInput(e.target.value)} placeholder="https://example.com/product.jpg" className="flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-sm" />
                <button type="button" onClick={addImage} className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium hover:bg-slate-50">Add</button>
              </div>
              {form.images.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {form.images.map((img, idx) => (
                    <span key={idx} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-xs text-slate-700">
                      <span className="max-w-[160px] truncate">{img.url}</span>
                      <button type="button" onClick={() => removeImage(idx)} className="text-slate-400 hover:text-rose-600"><X size={12} /></button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-700">Variants</label>
                <button type="button" onClick={addVariant} className="text-xs font-medium text-emerald-600 hover:text-emerald-700">+ Add Variant</button>
              </div>
              {form.variants.map((v, idx) => (
                <div key={idx} className="rounded-xl border border-slate-200 p-3 space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input required placeholder="Variant name" value={v.name} onChange={(e) => updateVariant(idx, "name", e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" />
                    <input required placeholder="Variant SKU" value={v.sku} onChange={(e) => updateVariant(idx, "sku", e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" />
                    <input type="number" step="0.01" min="0" placeholder="Price override" value={v.priceOverride} onChange={(e) => updateVariant(idx, "priceOverride", e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input placeholder="Size" value={v.attributes.size} onChange={(e) => updateVariantAttr(idx, "size", e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" />
                    <input placeholder="Colour" value={v.attributes.colour} onChange={(e) => updateVariantAttr(idx, "colour", e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" />
                    <div className="flex gap-1">
                      <input placeholder="Weight" value={v.attributes.weight} onChange={(e) => updateVariantAttr(idx, "weight", e.target.value)} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" />
                      <button type="button" onClick={() => removeVariant(idx)} className="text-rose-500 px-1"><X size={14} /></button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setFormOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600">Cancel</button>
              <button type="submit" disabled={saving} className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-60">
                {saving ? "Saving..." : editingId ? "Save Changes" : "Create Product"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
