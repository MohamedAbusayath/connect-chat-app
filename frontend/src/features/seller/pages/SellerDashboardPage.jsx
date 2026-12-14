import { useEffect, useState } from "react"
import {
  ArrowLeft, BarChart3, Boxes, ClipboardList, DollarSign, FileText, Globe,
  LayoutDashboard, LoaderCircle, Package, Settings, ShoppingBag, Star, Store,
} from "lucide-react"
import { useAuth } from "../../../context/AuthContext"
import { getSellerDashboardRequest } from "../services/sellerApi"
import ProductManagementPage from "./ProductManagementPage"
import InventoryManagementPage from "./InventoryManagementPage"
import OrderManagementPage from "./OrderManagementPage"
import InvoiceManagementPage from "./InvoiceManagementPage"
import SellerSettingsPage from "./SellerSettingsPage"
import SellerAnalyticsPage from "./SellerAnalyticsPage"
import SellerReviewsPage from "./SellerReviewsPage"

const SIDEBAR_ITEMS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "products", label: "Products", icon: ShoppingBag },
  { id: "inventory", label: "Inventory", icon: Boxes },
  { id: "orders", label: "Orders", icon: ClipboardList },
  { id: "invoices", label: "Invoices", icon: FileText },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "reviews", label: "Reviews", icon: Star },
  { id: "storefront", label: "Storefront", icon: Globe },
  { id: "settings", label: "Store Settings", icon: Settings },
]

export default function SellerDashboardPage({ onBackToChats, onOpenOnboarding }) {
  const { authenticatedFetch } = useAuth()
  const [activeTab, setActiveTab] = useState("overview")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [dashboard, setDashboard] = useState(null)

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      setError("")
      try {
        const data = await getSellerDashboardRequest(authenticatedFetch)
        if (active) setDashboard(data)
      } catch (err) {
        if (active) setError(err.message || "Unable to load seller dashboard")
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [authenticatedFetch])

  if (loading) {
    return (
      <main className="flex-1 h-full grid place-items-center bg-slate-50/70 p-6">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <LoaderCircle size={18} className="animate-spin text-emerald-600" />
          <span>Loading seller dashboard...</span>
        </div>
      </main>
    )
  }

  if (error) {
    return (
      <main className="flex-1 h-full grid place-items-center bg-slate-50/70 p-6">
        <div className="max-w-md w-full rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm">
          <p className="text-sm font-medium text-rose-700">{error}</p>
          {onBackToChats && (
            <button
              type="button"
              onClick={onBackToChats}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              <ArrowLeft size={14} />
              Back to Chats
            </button>
          )}
        </div>
      </main>
    )
  }

  const shop = dashboard?.shop
  const metrics = dashboard?.metrics || {
    totalRevenue: 0,
    totalOrders: 0,
    pendingOrders: 0,
    totalProducts: 0,
    activeProducts: 0,
    lowStockProducts: 0,
  }
  const recentOrders = dashboard?.recentOrders || []
  const topProducts = dashboard?.topProducts || []

  if (!dashboard?.hasShop || !shop) {
    return (
      <main className="flex-1 h-full grid place-items-center bg-slate-50/70 p-6">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
            <Store size={24} />
          </div>
          <h1 className="text-xl font-semibold text-slate-900">No Shop Found</h1>
          <p className="mt-2 text-sm text-slate-500">
            Create and publish your shop first to access your Seller Dashboard.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {onOpenOnboarding && (
              <button
                type="button"
                onClick={onOpenOnboarding}
                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-700"
              >
                Become a Seller
              </button>
            )}
            {onBackToChats && (
              <button
                type="button"
                onClick={onBackToChats}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Back to Chats
              </button>
            )}
          </div>
        </div>
      </main>
    )
  }

  return (
    <div className="flex-1 h-full flex flex-col md:flex-row overflow-hidden bg-slate-50/70">
      <aside className="w-full md:w-60 shrink-0 border-b md:border-b-0 md:border-r border-slate-200 bg-white flex flex-col">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{shop.name}</p>
            <span className={`mt-1 inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${
              shop.status === "published"
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-700"
            }`}>
              {shop.status === "published" ? "Published" : "Draft"}
            </span>
          </div>
        </div>

        <nav className="flex md:flex-col gap-1 p-2 overflow-x-auto" aria-label="Seller dashboard navigation">
          {SIDEBAR_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-medium transition ${
                  active
                    ? "bg-emerald-50 text-emerald-700"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <Icon size={16} />
                <span>{label}</span>
              </button>
            )
          })}
        </nav>

        {onBackToChats && (
          <div className="hidden md:block mt-auto p-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onBackToChats}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <ArrowLeft size={14} />
              Back to Chats
            </button>
          </div>
        )}
      </aside>

      <main className="flex-1 overflow-y-auto p-5 md:p-8 space-y-6">
        {shop.status !== "published" && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-amber-800">
              Your shop is currently a draft. Publish it so customers can discover it.
            </p>
            {onOpenOnboarding && (
              <button
                type="button"
                onClick={onOpenOnboarding}
                className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-medium text-white hover:bg-amber-700"
              >
                Complete & Publish
              </button>
            )}
          </div>
        )}

        {activeTab === "overview" ? (
          <>
            <header className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-semibold text-slate-900">Seller Overview</h1>
                <p className="text-xs text-slate-500">/{shop.slug} · {shop.category}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {onOpenOnboarding && (
                  <button
                    type="button"
                    onClick={onOpenOnboarding}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Edit Shop Details
                  </button>
                )}
                {onBackToChats && (
                  <button
                    type="button"
                    onClick={onBackToChats}
                    className="md:hidden rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                  >
                    Back to Chats
                  </button>
                )}
              </div>
            </header>

            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { label: "Total Revenue", value: `$${Number(metrics.totalRevenue || 0).toFixed(2)}`, icon: DollarSign },
                { label: "Total Orders", value: metrics.totalOrders, icon: ClipboardList },
                { label: "Pending Orders", value: metrics.pendingOrders, icon: Package },
                { label: "Total Products", value: metrics.totalProducts, icon: ShoppingBag },
                { label: "Active Products", value: metrics.activeProducts, icon: Store },
                { label: "Low-Stock Products", value: metrics.lowStockProducts, icon: Boxes },
              ].map(({ label, value, icon: Icon }) => (
                <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500">{label}</span>
                    <div className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-50 text-emerald-600">
                      <Icon size={16} />
                    </div>
                  </div>
                  <p className="mt-3 text-2xl font-semibold text-slate-900">{value}</p>
                </div>
              ))}
            </section>

            <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-sm font-semibold text-slate-900">Recent Orders</h2>
                {recentOrders.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500">No orders yet.</p>
                ) : activeTab === "products" ? (
          <ProductManagementPage />
        ) : activeTab === "inventory" ? (
          <InventoryManagementPage />
        ) : activeTab === "orders" ? (
          <OrderManagementPage />
        ) : activeTab === "invoices" ? (
          <InvoiceManagementPage />
        ) : activeTab === "analytics" ? (
          <SellerAnalyticsPage />
        ) : activeTab === "reviews" ? (
          <SellerReviewsPage />
        ) : activeTab === "settings" ? (
          <SellerSettingsPage onShopUpdated={(updated) => setDashboard((prev) => (prev ? { ...prev, shop: updated } : prev))} />
        ) : (
                  <ul className="mt-4 divide-y divide-slate-100 text-sm">
                    {recentOrders.map((order) => (
                      <li key={order.id} className="py-2.5 flex justify-between">
                        <span>{order.id}</span>
                        <span className="font-medium">{order.status}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-sm font-semibold text-slate-900">Top-Selling Products</h2>
                {topProducts.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500">No products yet.</p>
                ) : activeTab === "products" ? (
          <ProductManagementPage />
        ) : activeTab === "inventory" ? (
          <InventoryManagementPage />
        ) : activeTab === "orders" ? (
          <OrderManagementPage />
        ) : activeTab === "invoices" ? (
          <InvoiceManagementPage />
        ) : activeTab === "analytics" ? (
          <SellerAnalyticsPage />
        ) : activeTab === "reviews" ? (
          <SellerReviewsPage />
        ) : activeTab === "settings" ? (
          <SellerSettingsPage onShopUpdated={(updated) => setDashboard((prev) => (prev ? { ...prev, shop: updated } : prev))} />
        ) : (
                  <ul className="mt-4 divide-y divide-slate-100 text-sm">
                    {topProducts.map((product) => (
                      <li key={product.id} className="py-2.5 flex justify-between">
                        <span>{product.name}</span>
                        <span className="font-medium">{product.soldCount}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </>
        ) : activeTab === "products" ? (
          <ProductManagementPage />
        ) : activeTab === "inventory" ? (
          <InventoryManagementPage />
        ) : activeTab === "orders" ? (
          <OrderManagementPage />
        ) : activeTab === "invoices" ? (
          <InvoiceManagementPage />
        ) : activeTab === "analytics" ? (
          <SellerAnalyticsPage />
        ) : activeTab === "reviews" ? (
          <SellerReviewsPage />
        ) : activeTab === "settings" ? (
          <SellerSettingsPage onShopUpdated={(updated) => setDashboard((prev) => (prev ? { ...prev, shop: updated } : prev))} />
        ) : (
          <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <h2 className="text-lg font-semibold capitalize text-slate-900">{activeTab}</h2>
            <p className="mt-2 text-sm text-slate-500">
              This section will be available in an upcoming Module 2 phase.
            </p>
          </section>
        )}
      </main>
    </div>
  )
}
