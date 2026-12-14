import { useEffect, useState } from "react"
import { ArrowLeft, CheckCircle2, LoaderCircle, Rocket, Store } from "lucide-react"
import { useAuth } from "../../../context/AuthContext"
import {
  createShopRequest,
  getMyShopRequest,
  publishShopRequest,
  updateShopRequest,
} from "../services/sellerApi"

const CATEGORIES = [
  { value: "groceries", label: "Groceries & Daily Needs" },
  { value: "textiles", label: "Textiles & Apparel" },
  { value: "restaurants", label: "Restaurants & Food" },
  { value: "electronics", label: "Electronics & Gadgets" },
  { value: "other", label: "Other Retail Business" },
]

function slugify(value = "") {
  return String(value)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
}

export default function SellerOnboardingPage({ onBack, onOpenDashboard }) {
  const { authenticatedFetch } = useAuth()
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [step, setStep] = useState(1) // 1: Become a Seller, 2: Create, 3: Customize, 4: Review, 5: Published Dashboard
  const [shop, setShop] = useState(null)
  const [slugEdited, setSlugEdited] = useState(false)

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
    postalCode: "",
  })

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      setError("")
      try {
        const data = await getMyShopRequest(authenticatedFetch)
        if (!active) return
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
            postalCode: data.shop.postalCode || "",
          })
          setSlugEdited(true)
          setStep(data.shop.status === "published" ? 5 : 2)
        }
      } catch (err) {
        if (active) setError(err.message || "Unable to load seller status")
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [authenticatedFetch])

  function updateField(field, value) {
    setForm((prev) => {
      const next = { ...prev, [field]: value }
      if (field === "name" && !slugEdited) {
        next.slug = slugify(value)
      }
      return next
    })
  }

  async function handleSaveBasicDetails(e) {
    e.preventDefault()
    setError("")
    setSubmitting(true)
    try {
      const payload = {
        name: form.name.trim(),
        slug: form.slug.trim().toLowerCase(),
        category: form.category,
        description: form.description.trim(),
        businessEmail: form.businessEmail.trim(),
        contactNumber: form.contactNumber.trim(),
      }
      const data = shop
        ? await updateShopRequest(authenticatedFetch, shop.id, payload)
        : await createShopRequest(authenticatedFetch, payload)
      setShop(data.shop)
      setStep(3)
    } catch (err) {
      setError(err.message || "Could not save shop details")
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSaveCustomization(e) {
    e.preventDefault()
    if (!shop) return
    setError("")
    setSubmitting(true)
    try {
      const data = await updateShopRequest(authenticatedFetch, shop.id, {
        logoUrl: form.logoUrl.trim(),
        bannerUrl: form.bannerUrl.trim(),
        address: form.address.trim(),
        city: form.city.trim(),
        postalCode: form.postalCode.trim(),
      })
      setShop(data.shop)
      setStep(4)
    } catch (err) {
      setError(err.message || "Could not save customization")
    } finally {
      setSubmitting(false)
    }
  }

  async function handlePublish() {
    if (!shop) return
    setError("")
    setSubmitting(true)
    try {
      const data = await publishShopRequest(authenticatedFetch, shop.id)
      setShop(data.shop)
      setStep(5)
    } catch (err) {
      setError(err.message || "Could not publish shop")
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <main className="flex-1 h-full grid place-items-center bg-slate-50/70 p-6">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <LoaderCircle size={18} className="animate-spin text-emerald-600" />
          <span>Checking seller status...</span>
        </div>
      </main>
    )
  }

  return (
    <main className="flex-1 h-full overflow-y-auto bg-slate-50/70 p-5 md:p-10">
      <div className="mx-auto max-w-2xl space-y-6">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft size={16} />
            Back
          </button>
        )}

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        {step === 1 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
            <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
              <Store size={24} />
            </div>
            <h1 className="text-2xl font-semibold text-slate-900">Become a Seller on Connect</h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Open your own storefront using your existing Connect account. You keep all your customer
              chats and orders while managing one dedicated shop.
            </p>
            <ul className="mt-5 space-y-2 text-sm text-slate-600">
              <li className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                <span>Custom shop URL and category listing</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                <span>Direct customer messaging with your existing account</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                <span>Review your details before publishing</span>
              </li>
            </ul>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="mt-6 w-full sm:w-auto rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-700"
            >
              Get Started
            </button>
          </section>
        )}

        {step >= 2 && step <= 4 && (
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            {[
              { num: 2, label: "1. Create Shop" },
              { num: 3, label: "2. Customize" },
              { num: 4, label: "3. Review & Publish" },
            ].map((item) => (
              <span
                key={item.num}
                className={`rounded-full px-3 py-1 ${
                  step === item.num
                    ? "bg-emerald-600 text-white"
                    : step > item.num
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-200/70 text-slate-500"
                }`}
              >
                {item.label}
              </span>
            ))}
          </div>
        )}

        {step === 2 && (
          <form onSubmit={handleSaveBasicDetails} className="rounded-2xl border border-slate-200 bg-white p-6 md:p-8 shadow-sm space-y-4">
            <h2 className="text-xl font-semibold text-slate-900">Create Your Shop</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Shop Name *</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={form.name}
                  onChange={(e) => updateField("name", e.target.value)}
                  placeholder="e.g. Green Valley Grocers"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Shop URL Slug *</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={60}
                  pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"
                  title="Lowercase letters, numbers, and hyphens only (min 3 characters)"
                  value={form.slug}
                  onChange={(e) => {
                    setSlugEdited(true)
                    updateField("slug", e.target.value.toLowerCase())
                  }}
                  placeholder="green-valley-grocers"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Category *</label>
                <select
                  value={form.category}
                  onChange={(e) => updateField("category", e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-emerald-500 focus:outline-none bg-white"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Short Description *</label>
                <textarea
                  required
                  minLength={10}
                  maxLength={500}
                  rows={3}
                  value={form.description}
                  onChange={(e) => updateField("description", e.target.value)}
                  placeholder="Describe what your store offers..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Business Email *</label>
                <input
                  type="email"
                  required
                  value={form.businessEmail}
                  onChange={(e) => updateField("businessEmail", e.target.value)}
                  placeholder="shop@example.com"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Contact Number *</label>
                <input
                  type="text"
                  required
                  minLength={5}
                  maxLength={30}
                  value={form.contactNumber}
                  onChange={(e) => updateField("contactNumber", e.target.value)}
                  placeholder="+1 555 0100"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>
            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:opacity-60"
              >
                {submitting ? "Saving..." : "Save & Continue"}
              </button>
            </div>
          </form>
        )}

        {step === 3 && (
          <form onSubmit={handleSaveCustomization} className="rounded-2xl border border-slate-200 bg-white p-6 md:p-8 shadow-sm space-y-4">
            <h2 className="text-xl font-semibold text-slate-900">Customize Your Shop</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Shop Logo URL (optional)</label>
                <input
                  type="url"
                  value={form.logoUrl}
                  onChange={(e) => updateField("logoUrl", e.target.value)}
                  placeholder="https://example.com/logo.png"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Shop Banner URL (optional)</label>
                <input
                  type="url"
                  value={form.bannerUrl}
                  onChange={(e) => updateField("bannerUrl", e.target.value)}
                  placeholder="https://example.com/banner.jpg"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Shop Address (optional)</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => updateField("address", e.target.value)}
                  placeholder="123 Market Street"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">City (optional)</label>
                <input
                  type="text"
                  value={form.city}
                  onChange={(e) => updateField("city", e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Postal Code (optional)</label>
                <input
                  type="text"
                  value={form.postalCode}
                  onChange={(e) => updateField("postalCode", e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>
            <div className="pt-2 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:opacity-60"
              >
                {submitting ? "Saving..." : "Review & Continue"}
              </button>
            </div>
          </form>
        )}

        {step === 4 && shop && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 md:p-8 shadow-sm space-y-5">
            <h2 className="text-xl font-semibold text-slate-900">Review and Publish</h2>
            <dl className="divide-y divide-slate-100 text-sm">
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">Shop Name</dt>
                <dd className="font-medium text-slate-900">{shop.name}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">Slug</dt>
                <dd className="font-medium text-slate-900">/{shop.slug}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">Category</dt>
                <dd className="font-medium capitalize text-slate-900">{shop.category}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">Business Email</dt>
                <dd className="font-medium text-slate-900">{shop.businessEmail}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">Contact Number</dt>
                <dd className="font-medium text-slate-900">{shop.contactNumber}</dd>
              </div>
              {shop.city && (
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500">Location</dt>
                  <dd className="font-medium text-slate-900">{[shop.address, shop.city, shop.postalCode].filter(Boolean).join(", ")}</dd>
                </div>
              )}
            </dl>
            <div className="pt-2 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Back to Edit
              </button>
              <button
                type="button"
                onClick={handlePublish}
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:opacity-60"
              >
                <Rocket size={16} />
                {submitting ? "Publishing..." : "Publish Shop"}
              </button>
            </div>
          </section>
        )}

        {step === 5 && shop && (
          <section className="rounded-2xl border border-emerald-200 bg-white p-8 shadow-sm text-center">
            <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 size={28} />
            </div>
            <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
              Published
            </span>
            <h1 className="mt-3 text-2xl font-semibold text-slate-900">{shop.name}</h1>
            <p className="mt-1 text-sm text-slate-500">Public slug: /{shop.slug}</p>
            <p className="mt-4 text-sm text-slate-600">
              Your shop is now live and discoverable.
            </p>
            {onOpenDashboard && (
              <button
                type="button"
                onClick={onOpenDashboard}
                className="mt-6 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-700"
              >
                Go to Seller Dashboard
              </button>
            )}
          </section>
        )}
      </div>
    </main>
  )
}
