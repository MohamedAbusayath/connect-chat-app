import { useCallback, useEffect, useState } from "react"
import { History, Image as ImageIcon, LoaderCircle, Search, SlidersHorizontal, X } from "lucide-react"
import { useAuth } from "../../../context/AuthContext"
import {
  adjustInventoryRequest,
  getInventoryHistoryRequest,
  getInventorySummaryRequest,
  listInventoryRequest,
} from "../services/inventoryApi"

export default function InventoryManagementPage() {
  const { authenticatedFetch } = useAuth()
  const [items, setItems] = useState([])
  const [summary, setSummary] = useState({ totalProducts: 0, totalAvailableStock: 0, lowStockProducts: 0, outOfStockProducts: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("")

  const [adjustTarget, setAdjustTarget] = useState(null)
  const [delta, setDelta] = useState("")
  const [reason, setReason] = useState("")
  const [threshold, setThreshold] = useState("")
  const [saving, setSaving] = useState(false)
  const [adjustError, setAdjustError] = useState("")

  const [historyTarget, setHistoryTarget] = useState(null)
  const [historyItems, setHistoryItems] = useState([])
  const [historyLoading, setHistoryLoading] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const [listData, summaryData] = await Promise.all([
        listInventoryRequest(authenticatedFetch, { search: search.trim(), status: statusFilter }),
        getInventorySummaryRequest(authenticatedFetch),
      ])
      setItems(listData.items || [])
      if (summaryData) setSummary(summaryData)
    } catch (err) {
      setError(err.message || "Unable to load inventory")
    } finally {
      setLoading(false)
    }
  }, [authenticatedFetch, search, statusFilter])

  useEffect(() => {
    loadData()
  }, [loadData])

  function openAdjust(item) {
    setAdjustTarget(item)
    setDelta("")
    setReason("")
    setThreshold(String(item.lowStockThreshold ?? 5))
    setAdjustError("")
  }

  async function handleAdjustSubmit(e) {
    e.preventDefault()
    if (!adjustTarget) return
    setAdjustError("")
    setSaving(true)
    try {
      const payload = {
        variantId: adjustTarget.variantId || null,
        quantityChange: Number(delta),
        reason: reason.trim(),
      }
      if (threshold !== "") payload.lowStockThreshold = Number(threshold)
      await adjustInventoryRequest(authenticatedFetch, adjustTarget.productId, payload)
      setAdjustTarget(null)
      await loadData()
    } catch (err) {
      setAdjustError(err.message || "Unable to adjust stock")
    } finally {
      setSaving(false)
    }
  }

  async function openHistory(item) {
    setHistoryTarget(item)
    setHistoryItems([])
    setHistoryLoading(true)
    try {
      const data = await getInventoryHistoryRequest(authenticatedFetch, item.productId)
      setHistoryItems(data.items || [])
    } catch {
      setHistoryItems([])
    } finally {
      setHistoryLoading(false)
    }
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-xl font-semibold text-slate-900">Inventory</h1>
        <p className="text-xs text-slate-500">Track stock levels, thresholds, and movement history.</p>
      </header>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Tracked SKUs", value: summary.totalProducts },
          { label: "Total Available", value: summary.totalAvailableStock },
          { label: "Low Stock", value: summary.lowStockProducts },
          { label: "Out of Stock", value: summary.outOfStockProducts },
        ].map((card) => (
          <div key={card.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-slate-500">{card.label}</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">{card.value}</p>
          </div>
        ))}
      </section>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by product, SKU, or variant..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Stock Statuses</option>
          <option value="in_stock">In Stock</option>
          <option value="low_stock">Low Stock</option>
          <option value="out_of_stock">Out of Stock</option>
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
          <span>Loading inventory...</span>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No inventory items found. Add products first to manage their stock.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div key={`${item.productId}-${item.variantId || "base"}`} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-12 w-12 shrink-0 rounded-xl bg-slate-100 overflow-hidden grid place-items-center text-slate-400">
                  {item.productImage ? (
                    <img src={item.productImage} alt={item.productName} className="h-full w-full object-cover" />
                  ) : (
                    <ImageIcon size={18} />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {item.productName}{item.variantName ? ` — ${item.variantName}` : ""}
                  </p>
                  <p className="text-xs text-slate-500">SKU: {item.sku} · Threshold: {item.lowStockThreshold}</p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="text-right">
                  <p className="text-sm font-semibold text-slate-900">{item.availableQuantity} avail</p>
                  <p className="text-[11px] text-slate-500">{item.reservedQuantity} reserved</p>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  item.stockStatus === "out_of_stock"
                    ? "bg-rose-50 text-rose-700"
                    : item.stockStatus === "low_stock"
                      ? "bg-amber-50 text-amber-700"
                      : "bg-emerald-50 text-emerald-700"
                }`}>
                  {item.stockStatus.replace(/_/g, " ")}
                </span>
                <button
                  type="button"
                  onClick={() => openAdjust(item)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <SlidersHorizontal size={13} />
                  Adjust
                </button>
                <button
                  type="button"
                  onClick={() => openHistory(item)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <History size={13} />
                  History
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {adjustTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={handleAdjustSubmit} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Adjust Stock</h2>
              <button type="button" onClick={() => setAdjustTarget(null)} className="text-slate-400 hover:text-slate-700"><X size={18} /></button>
            </div>
            <p className="text-xs text-slate-500">{adjustTarget.productName} ({adjustTarget.sku}) · Current: {adjustTarget.availableQuantity}</p>
            {adjustError && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{adjustError}</div>}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Quantity Change (+ to add, - to reduce) *</label>
              <input required type="number" step="1" value={delta} onChange={(e) => setDelta(e.target.value)} placeholder="e.g. 10 or -2" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Reason *</label>
              <input required minLength={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Restock shipment / Damaged item" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Low-Stock Threshold</label>
              <input type="number" min="0" step="1" value={threshold} onChange={(e) => setThreshold(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAdjustTarget(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600">Cancel</button>
              <button type="submit" disabled={saving} className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-60">
                {saving ? "Saving..." : "Confirm Adjustment"}
              </button>
            </div>
          </form>
        </div>
      )}

      {historyTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Movement History — {historyTarget.productName}</h2>
              <button type="button" onClick={() => setHistoryTarget(null)} className="text-slate-400 hover:text-slate-700"><X size={18} /></button>
            </div>
            {historyLoading ? (
              <p className="text-sm text-slate-500">Loading history...</p>
            ) : historyItems.length === 0 ? (
              <p className="text-sm text-slate-500">No stock movements recorded yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100 text-xs">
                {historyItems.map((m, idx) => (
                  <li key={m._id || m.id || idx} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-medium text-slate-900 capitalize">{m.movementType.replace(/_/g, " ")} ({m.quantityChange > 0 ? `+${m.quantityChange}` : m.quantityChange})</p>
                      <p className="text-slate-500">{m.reason} · {m.previousQuantity} → {m.newQuantity}</p>
                    </div>
                    <span className="text-slate-400 shrink-0">{new Date(m.createdAt).toLocaleDateString()}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
