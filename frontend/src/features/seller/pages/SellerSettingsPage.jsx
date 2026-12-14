import { useCallback, useEffect, useState } from "react"
import { Eye, Globe, LoaderCircle, Save, Store } from "lucide-react"
import { useAuth } from "../../../context/AuthContext"
import {
  getMyShopRequest,
  publishShopRequest,
  unpublishShopRequest,
  updateShopRequest,
} from "../services/sellerApi"

export default function SellerSettingsPage({ onShopUpdated }) {
  const { authenticatedFetch } = useAuth()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [shop, setShop] = useState(null)
  const [previewOpen, setPreviewOpen] = useState(false)

  const [form, setForm] = useState({
    name: "",
    slug: "",
    category: "groceries",
    description: "",
    businessEmail: "",
    contactNumber: "",
    logoUrl: "",
    bannerUrl: "",
    address: "",
    city: "",
    state: "",
    postalCode: "",
    country: "",
  })

  const loadShop = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const data = await getMyShopRequest(authenticatedFetch)
      if (data?.hasShop && data.shop) {
        setShop(data.shop)
        setForm({
          name: data.shop.name || "",
          slug: data.shop.slug || "",
          category: data.shop.category || "groceries",
          description: data.shop.description || "",
          businessEmail: data.shop.businessEmail || "",
          contactNumber: data.shop.contactNumber || "",
          logoUrl: data.shop.logoUrl || "",
          bannerUrl: data.shop.bannerUrl || "",
          address: data.shop.address || "",
          city: data.shop.city || "",
          state: data.shop.state || "",
          postalCode: data.shop.postalCode || "",
          country: data.shop.country || "",
        })
      }
    } catch (err) {
      setError(err.message || "Unable to load store settings")
    } finally {
      setLoading(false)
    }
  }, [authenticatedFetch])

  useEffect(() => {
    loadShop()
  }, [loadShop])

  async function handleSave(e) {
    e.preventDefault()
    if (!shop) return
    setError("")
    setSuccess("")
    setSaving(true)
    try {
      const data = await updateShopRequest(authenticatedFetch, shop.id, {
        name: form.name.trim(),
        slug: form.slug.trim().toLowerCase(),
        category: form.category,
        description: form.description.trim(),
        businessEmail: form.businessEmail.trim(),
        contactNumber: form.contactNumber.trim(),
        logoUrl: form.logoUrl.trim(),
        bannerUrl: form.bannerUrl.trim(),
        address: form.address.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        postalCode: form.postalCode.trim(),
        country: form.country.trim(),
      })
      setShop(data.shop)
      setSuccess("Store settings saved.")
      if (onShopUpdated) onShopUpdated(data.shop)
    } catch (err) {
      setError(err.message || "Unable to save store settings")
    } finally {
      setSaving(false)
    }
  }

  async function handleToggleVisibility() {
    if (!shop) return
    const isPublished = shop.status === "published"
    const confirmed = window.confirm(
      isPublished
        ? "Unpublish your store? Customers will no longer be able to discover it publicly, but all your products and orders remain safe."
        : "Publish your store? Customers will be able to discover it via your public store URL.",
    )
    if (!confirmed) return

    setError("")
    setSuccess("")
    setSaving(true)
    try {
      const data = isPublished
        ? await unpublishShopRequest(authenticatedFetch, shop.id)
        : await publishShopRequest(authenticatedFetch, shop.id)
      setShop(data.shop)
      setSuccess(isPublished ? "Store unpublished." : "Store published.")
      if (onShopUpdated) onShopUpdated(data.shop)
    } catch (err) {
      setError(err.message || "Unable to update store visibility")
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="py-12 flex justify-center text-sm text-slate-500 gap-2">
        <LoaderCircle size={18} className="animate-spin text-emerald-600" />
        <span>Loading store settings...</span>
      </div>
    )
  }

  if (!shop) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        No shop found. Complete Seller Onboarding first.
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Store Settings</h1>
          <p className="text-xs text-slate-500">Manage your store profile, branding, address, and visibility.</p>
        </div>
        <button
          type="button"
          onClick={() => setPreviewOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <Eye size={14} />
          {previewOpen ? "Hide Preview" : "Preview Store"}
        </button>
      </header>

      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
      {success && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{success}</div>}

      {previewOpen && (
        <section className="rounded-2xl border border-emerald-200 bg-white overflow-hidden shadow-sm">
          {form.bannerUrl && (
            <img src={form.bannerUrl} alt="Store banner preview" className="h-32 w-full object-cover" />
          )}
          <div className="p-5 flex items-start gap-4">
            <div className="h-14 w-14 shrink-0 rounded-xl bg-emerald-50 overflow-hidden grid place-items-center text-emerald-600">
              {form.logoUrl ? <img src={form.logoUrl} alt="Store logo preview" className="h-full w-full object-cover" /> : <Store size={22} />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900">{form.name}</h2>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium capitalize text-emerald-700">{shop.status}</span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">/{form.slug} · {form.category}</p>
              <p className="text-xs text-slate-600 mt-2">{form.description}</p>
            </div>
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
            <Globe size={15} className="text-emerald-600" />
            Store Visibility
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {shop.status === "published"
              ? "Your store is published and discoverable by customers."
              : "Your store is currently a draft and hidden from public discovery."}
          </p>
        </div>
        <button
          type="button"
          onClick={handleToggleVisibility}
          disabled={saving}
          className={`rounded-xl px-4 py-2 text-xs font-medium transition disabled:opacity-60 ${
            shop.status === "published"
              ? "border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
              : "bg-emerald-600 text-white hover:bg-emerald-700"
          }`}
        >
          {shop.status === "published" ? "Unpublish Store" : "Publish Store"}
        </button>
      </section>

      <form onSubmit={handleSave} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        <h2 className="text-sm font-semibold text-slate-900">Store Information & URL</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Shop Name *</label>
            <input required minLength={2} maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Public Store Slug *</label>
            <input required minLength={3} maxLength={60} pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase() })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <p className="mt-1 text-[11px] text-slate-400">Public URL: /api/stores/public/{form.slug}</p>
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
            <label className="block text-xs font-medium text-slate-700 mb-1">Business Email *</label>
            <input required type="email" value={form.businessEmail} onChange={(e) => setForm({ ...form, businessEmail: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Contact Number *</label>
            <input required minLength={5} maxLength={30} value={form.contactNumber} onChange={(e) => setForm({ ...form, contactNumber: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Description *</label>
            <textarea required minLength={10} maxLength={500} rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          </div>
        </div>

        <h2 className="text-sm font-semibold text-slate-900 pt-2 border-t border-slate-100">Store Branding (Image URLs)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Logo URL</label>
            <input type="url" value={form.logoUrl} onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} placeholder="https://..." className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Banner URL</label>
            <input type="url" value={form.bannerUrl} onChange={(e) => setForm({ ...form, bannerUrl: e.target.value })} placeholder="https://..." className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          </div>
        </div>

        <h2 className="text-sm font-semibold text-slate-900 pt-2 border-t border-slate-100">Business Address</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Street Address</label>
            <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
            <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">State / Province</label>
            <input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Postal Code</label>
            <input value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Country</label>
            <input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            <Save size={14} />
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </form>
    </div>
  )
}
