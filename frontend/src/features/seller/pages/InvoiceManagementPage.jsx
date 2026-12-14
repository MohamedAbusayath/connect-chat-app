import { useCallback, useEffect, useState } from "react"
import { CheckCircle2, Download, Eye, LoaderCircle, Search, X } from "lucide-react"
import { useAuth } from "../../../context/AuthContext"
import {
  downloadInvoicePdfRequest,
  finalizeInvoiceRequest,
  listInvoicesRequest,
  updateDraftInvoiceRequest,
} from "../services/invoiceApi"

export default function InvoiceManagementPage() {
  const { authenticatedFetch } = useAuth()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("")

  const [selected, setSelected] = useState(null)
  const [discount, setDiscount] = useState("")
  const [shippingFee, setShippingFee] = useState("")
  const [taxLabel, setTaxLabel] = useState("Tax")
  const [taxRate, setTaxRate] = useState("0")
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState("")

  const loadInvoices = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const data = await listInvoicesRequest(authenticatedFetch, {
        search: search.trim(),
        status: statusFilter,
      })
      setItems(data.items || [])
    } catch (err) {
      setError(err.message || "Unable to load invoices")
    } finally {
      setLoading(false)
    }
  }, [authenticatedFetch, search, statusFilter])

  useEffect(() => {
    loadInvoices()
  }, [loadInvoices])

  function openInvoice(inv) {
    setSelected(inv)
    setDiscount(String(inv.discount ?? 0))
    setShippingFee(String(inv.shippingFee ?? 0))
    setTaxLabel(inv.taxBreakdown?.[0]?.label || "Tax")
    setTaxRate(String(inv.taxBreakdown?.[0]?.ratePercent ?? 0))
    setActionError("")
  }

  async function handleSaveDraft(e) {
    e.preventDefault()
    if (!selected || selected.status !== "draft") return
    setActionError("")
    setSaving(true)
    try {
      const rate = Number(taxRate) || 0
      const payload = {
        discount: Number(discount) || 0,
        shippingFee: Number(shippingFee) || 0,
        taxBreakdown: rate > 0 ? [{ label: taxLabel.trim() || "Tax", ratePercent: rate }] : [],
      }
      const data = await updateDraftInvoiceRequest(authenticatedFetch, selected.id, payload)
      setSelected(data.invoice)
      await loadInvoices()
    } catch (err) {
      setActionError(err.message || "Unable to update draft invoice")
    } finally {
      setSaving(false)
    }
  }

  async function handleFinalize() {
    if (!selected) return
    setActionError("")
    setSaving(true)
    try {
      const data = await finalizeInvoiceRequest(authenticatedFetch, selected.id)
      setSelected(data.invoice)
      await loadInvoices()
    } catch (err) {
      setActionError(err.message || "Unable to finalize invoice")
    } finally {
      setSaving(false)
    }
  }

  async function handleDownload(inv) {
    try {
      await downloadInvoicePdfRequest(authenticatedFetch, inv.id, `${inv.invoiceNumber}.pdf`)
    } catch (err) {
      setActionError(err.message || "Unable to download PDF")
    }
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-xl font-semibold text-slate-900">Invoices</h1>
        <p className="text-xs text-slate-500">Manage draft invoices, finalize records, and download PDFs.</p>
      </header>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by invoice number or order ID..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
          <option value="">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="finalized">Finalized</option>
          <option value="void">Void</option>
        </select>
      </div>

      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      {loading ? (
        <div className="py-12 flex justify-center text-sm text-slate-500 gap-2">
          <LoaderCircle size={18} className="animate-spin text-emerald-600" />
          <span>Loading invoices...</span>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No invoices yet. Invoices are generated automatically when orders are confirmed.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((inv) => (
            <div key={inv.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">{inv.invoiceNumber}</p>
                <p className="text-xs text-slate-500">Order: {inv.orderId} · {new Date(inv.issueDate).toLocaleDateString()}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-semibold text-emerald-700">${Number(inv.totalAmount).toFixed(2)}</span>
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ${
                  inv.status === "finalized" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                }`}>
                  {inv.status}
                </span>
                <button type="button" onClick={() => openInvoice(inv)} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                  <Eye size={13} />
                  Preview
                </button>
                <button type="button" onClick={() => handleDownload(inv)} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                  <Download size={13} />
                  PDF
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">{selected.invoiceNumber}</h2>
                <p className="text-xs text-slate-500 capitalize">Status: {selected.status} · Order: {selected.orderId}</p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="text-slate-400 hover:text-slate-700"><X size={18} /></button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="font-semibold text-slate-800">Seller</p>
                <p className="mt-1 text-slate-600">{selected.sellerSnapshot?.name}</p>
                <p className="text-slate-500">{selected.sellerSnapshot?.businessEmail}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="font-semibold text-slate-800">Customer</p>
                <p className="mt-1 text-slate-600">{selected.customerSnapshot?.fullName || selected.customerSnapshot?.customerId}</p>
                <p className="text-slate-500">{selected.customerSnapshot?.city}</p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-100 p-3 text-xs space-y-1.5">
              {(selected.itemSnapshots || []).map((item, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>{item.description} × {item.quantity}</span>
                  <span>${Number(item.lineTotal).toFixed(2)}</span>
                </div>
              ))}
              <div className="border-t border-slate-100 pt-2 space-y-1 text-slate-600">
                <div className="flex justify-between"><span>Subtotal</span><span>${Number(selected.subtotal).toFixed(2)}</span></div>
                <div className="flex justify-between"><span>Discount</span><span>-${Number(selected.discount || 0).toFixed(2)}</span></div>
                {(selected.taxBreakdown || []).map((t, idx) => (
                  <div key={idx} className="flex justify-between"><span>{t.label} ({t.ratePercent}%)</span><span>${Number(t.amount).toFixed(2)}</span></div>
                ))}
                <div className="flex justify-between"><span>Shipping</span><span>${Number(selected.shippingFee || 0).toFixed(2)}</span></div>
                <div className="flex justify-between font-semibold text-slate-900 text-sm pt-1 border-t border-slate-100">
                  <span>Total</span>
                  <span>${Number(selected.totalAmount).toFixed(2)}</span>
                </div>
              </div>
            </div>

            {actionError && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{actionError}</div>}

            {selected.status === "draft" && (
              <form onSubmit={handleSaveDraft} className="space-y-3 border-t border-slate-100 pt-3">
                <p className="text-xs font-semibold text-slate-900">Edit Draft Charges & Tax</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <input type="number" step="0.01" min="0" placeholder="Discount" value={discount} onChange={(e) => setDiscount(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs" />
                  <input type="number" step="0.01" min="0" placeholder="Shipping" value={shippingFee} onChange={(e) => setShippingFee(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs" />
                  <input placeholder="Tax Label" value={taxLabel} onChange={(e) => setTaxLabel(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs" />
                  <input type="number" step="0.01" min="0" max="100" placeholder="Tax %" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs" />
                </div>
                <div className="flex justify-end gap-2">
                  <button type="submit" disabled={saving} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
                    Save Draft
                  </button>
                  <button type="button" onClick={handleFinalize} disabled={saving} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700">
                    <CheckCircle2 size={14} />
                    Finalize Invoice
                  </button>
                </div>
              </form>
            )}

            <div className="flex justify-end pt-2">
              <button type="button" onClick={() => handleDownload(selected)} className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800">
                <Download size={14} />
                Download PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
