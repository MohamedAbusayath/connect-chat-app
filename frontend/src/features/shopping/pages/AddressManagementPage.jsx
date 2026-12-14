import { useCallback, useEffect, useState } from "react"
import { MapPin, Plus, Trash2 } from "lucide-react"
import { useAuth } from "../../../context/AuthContext"
import {
  createAddressRequest,
  deleteAddressRequest,
  listAddressesRequest,
  setDefaultAddressRequest,
} from "../services/checkoutApi"
import AddressForm from "../components/AddressForm"

export default function AddressManagementPage({ selectedId, onSelect }) {
  const { authenticatedFetch } = useAuth()
  const [addresses, setAddresses] = useState([])
  const [adding, setAdding] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  const load = useCallback(async () => {
    try {
      const data = await listAddressesRequest(authenticatedFetch)
      const list = data?.items || []
      setAddresses(list)
      if (!selectedId && list.length > 0 && onSelect) {
        const def = list.find((a) => a.isDefault) || list[0]
        onSelect(def.id)
      }
    } catch (err) {
      setError(err.message || "Unable to load addresses")
    }
  }, [authenticatedFetch, selectedId, onSelect])

  useEffect(() => {
    load()
  }, [load])

  async function handleCreate(payload) {
    setSaving(true)
    setError("")
    try {
      const data = await createAddressRequest(authenticatedFetch, payload)
      setAdding(false)
      await load()
      if (data?.address?.id && onSelect) onSelect(data.address.id)
    } catch (err) {
      setError(err.message || "Unable to save address")
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id) {
    try {
      await deleteAddressRequest(authenticatedFetch, id)
      await load()
    } catch (err) {
      setError(err.message || "Unable to delete address")
    }
  }

  async function handleDefault(id) {
    try {
      await setDefaultAddressRequest(authenticatedFetch, id)
      await load()
    } catch (err) {
      setError(err.message || "Unable to set default")
    }
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
          <MapPin size={15} className="text-emerald-600" />
          Delivery Address
        </h2>
        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <Plus size={13} />
          Add Address
        </button>
      </div>

      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>}

      {adding && <AddressForm saving={saving} onSubmit={handleCreate} onCancel={() => setAdding(false)} />}

      <div className="space-y-2">
        {addresses.map((addr) => {
          const active = selectedId === addr.id
          return (
            <div
              key={addr.id}
              onClick={() => onSelect?.(addr.id)}
              className={`cursor-pointer rounded-2xl border p-4 transition flex items-start justify-between gap-3 ${
                active ? "border-emerald-600 bg-emerald-50/40" : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <div className="text-xs space-y-0.5">
                <p className="font-semibold text-slate-900">
                  {addr.fullName} · <span className="text-slate-500">{addr.label}</span>
                  {addr.isDefault && <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] text-emerald-700">Default</span>}
                </p>
                <p className="text-slate-600">{addr.addressLine1}{addr.addressLine2 ? `, ${addr.addressLine2}` : ""}</p>
                <p className="text-slate-500">{addr.city}, {addr.state} {addr.postalCode}, {addr.country}</p>
                <p className="text-slate-500">{addr.phone}</p>
              </div>
              <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                {!addr.isDefault && (
                  <button type="button" onClick={() => handleDefault(addr.id)} className="text-[11px] text-emerald-600 hover:underline">
                    Set default
                  </button>
                )}
                <button type="button" onClick={() => handleDelete(addr.id)} className="text-rose-500 hover:text-rose-700" aria-label="Delete address">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
