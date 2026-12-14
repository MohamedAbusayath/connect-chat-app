import { useState } from "react"

export default function AddressForm({ initial, onSubmit, onCancel, saving }) {
  const [form, setForm] = useState({
    fullName: initial?.fullName || "",
    phone: initial?.phone || "",
    addressLine1: initial?.addressLine1 || "",
    addressLine2: initial?.addressLine2 || "",
    city: initial?.city || "",
    state: initial?.state || "",
    postalCode: initial?.postalCode || "",
    country: initial?.country || "",
    label: initial?.label || "Home",
    isDefault: Boolean(initial?.isDefault),
  })

  function handleSubmit(e) {
    e.preventDefault()
    onSubmit(form)
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-sm">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input required minLength={2} placeholder="Full Name *" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
        <input required minLength={5} placeholder="Phone Number *" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
        <input required minLength={3} placeholder="Address Line 1 *" value={form.addressLine1} onChange={(e) => setForm({ ...form, addressLine1: e.target.value })} className="sm:col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-sm" />
        <input placeholder="Address Line 2 (optional)" value={form.addressLine2} onChange={(e) => setForm({ ...form, addressLine2: e.target.value })} className="sm:col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-sm" />
        <input required minLength={2} placeholder="City *" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
        <input required minLength={2} placeholder="State *" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
        <input required minLength={2} placeholder="Postal Code *" value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
        <input required minLength={2} placeholder="Country *" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
        <select value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white">
          <option value="Home">Home</option>
          <option value="Work">Work</option>
          <option value="Other">Other</option>
        </select>
        <label className="flex items-center gap-2 text-xs text-slate-600">
          <input type="checkbox" checked={form.isDefault} onChange={(e) => setForm({ ...form, isDefault: e.target.checked })} />
          Set as default address
        </label>
      </div>
      <div className="flex justify-end gap-2 pt-1">
        {onCancel && (
          <button type="button" onClick={onCancel} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600">
            Cancel
          </button>
        )}
        <button type="submit" disabled={saving} className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-60">
          {saving ? "Saving..." : "Save Address"}
        </button>
      </div>
    </form>
  )
}
