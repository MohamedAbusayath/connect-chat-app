import { useCallback, useEffect, useState } from "react"
import { BarChart3, LoaderCircle } from "lucide-react"
import { useAuth } from "../../../context/AuthContext"
import {
  getAnalyticsSummaryRequest,
  getOrderBreakdownRequest,
  getSalesReportRequest,
  getTopProductsRequest,
} from "../services/analyticsApi"

export default function SellerAnalyticsPage() {
  const { authenticatedFetch } = useAuth()
  const [range, setRange] = useState("30d")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [summary, setSummary] = useState(null)
  const [series, setSeries] = useState([])
  const [topProducts, setTopProducts] = useState([])
  const [breakdown, setBreakdown] = useState({ byStatus: [], byPaymentMethod: [] })

  const loadAnalytics = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const now = new Date()
      let startDate = ""
      if (range === "today") {
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString()
      } else if (range === "7d") {
        startDate = new Date(now.getTime() - 7 * 86400000).toISOString()
      } else if (range === "30d") {
        startDate = new Date(now.getTime() - 30 * 86400000).toISOString()
      } else if (range === "month") {
        startDate = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
      }

      const [sum, sales, top, bd] = await Promise.all([
        getAnalyticsSummaryRequest(authenticatedFetch, { startDate }),
        getSalesReportRequest(authenticatedFetch, { startDate }),
        getTopProductsRequest(authenticatedFetch),
        getOrderBreakdownRequest(authenticatedFetch),
      ])
      setSummary(sum)
      setSeries(sales?.series || [])
      setTopProducts(top?.items || [])
      setBreakdown(bd || { byStatus: [], byPaymentMethod: [] })
    } catch (err) {
      setError(err.message || "Unable to load analytics")
    } finally {
      setLoading(false)
    }
  }, [authenticatedFetch, range])

  useEffect(() => {
    loadAnalytics()
  }, [loadAnalytics])

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Analytics & Sales</h1>
          <p className="text-xs text-slate-500">Gross sales exclude cancelled/returned orders; paid revenue counts confirmed paid orders.</p>
        </div>
        <select value={range} onChange={(e) => setRange(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium">
          <option value="today">Today</option>
          <option value="7d">Last 7 days</option>
          <option value="30d">Last 30 days</option>
          <option value="month">This month</option>
          <option value="all">All time</option>
        </select>
      </header>

      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      {loading ? (
        <div className="py-12 flex justify-center text-sm text-slate-500 gap-2">
          <LoaderCircle size={18} className="animate-spin text-emerald-600" />
          <span>Loading analytics...</span>
        </div>
      ) : (
        <>
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Gross Sales", value: `$${Number(summary?.totalRevenue || 0).toFixed(2)}` },
              { label: "Paid Revenue", value: `$${Number(summary?.paidRevenue || 0).toFixed(2)}` },
              { label: "Total Orders", value: summary?.totalOrders || 0 },
              { label: "Avg Order Value", value: `$${Number(summary?.averageOrderValue || 0).toFixed(2)}` },
            ].map((c) => (
              <div key={c.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs text-slate-500">{c.label}</p>
                <p className="mt-2 text-2xl font-semibold text-slate-900">{c.value}</p>
              </div>
            ))}
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                <BarChart3 size={15} className="text-emerald-600" />
                Sales Over Time
              </h2>
              {series.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">No sales data for this period.</p>
              ) : (
                <ul className="mt-4 divide-y divide-slate-100 text-xs">
                  {series.map((row) => (
                    <li key={row.date} className="py-2 flex justify-between">
                      <span className="text-slate-600">{row.date}</span>
                      <span className="font-medium text-slate-900">{row.orders} orders · ${Number(row.revenue).toFixed(2)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-semibold text-slate-900">Best-Selling Products</h2>
              {topProducts.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">No product sales yet.</p>
              ) : (
                <ul className="mt-4 divide-y divide-slate-100 text-xs">
                  {topProducts.map((p) => (
                    <li key={p.productId} className="py-2 flex justify-between">
                      <span className="text-slate-700">{p.productName}</span>
                      <span className="font-medium text-emerald-700">{p.unitsSold} sold · ${Number(p.revenue).toFixed(2)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-semibold text-slate-900">Orders by Status</h2>
              {breakdown.byStatus.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">No orders yet.</p>
              ) : (
                <ul className="mt-4 divide-y divide-slate-100 text-xs">
                  {breakdown.byStatus.map((s) => (
                    <li key={s.status} className="py-2 flex justify-between capitalize">
                      <span>{s.status}</span>
                      <span className="font-medium">{s.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-semibold text-slate-900">Payment Method Breakdown</h2>
              {breakdown.byPaymentMethod.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">No payment data yet.</p>
              ) : (
                <ul className="mt-4 divide-y divide-slate-100 text-xs">
                  {breakdown.byPaymentMethod.map((p) => (
                    <li key={p.paymentMethod} className="py-2 flex justify-between uppercase">
                      <span>{p.paymentMethod}</span>
                      <span className="font-medium">{p.count} · ${Number(p.total).toFixed(2)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
