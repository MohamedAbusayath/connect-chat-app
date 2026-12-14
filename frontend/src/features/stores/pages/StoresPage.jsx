import { useCallback, useEffect, useMemo, useState } from "react"
import { RefreshCw, Store } from "lucide-react"
import { listPublicStoresRequest } from "../services/storesApi"
import StoreSearchBar from "../components/StoreSearchBar"
import CategoryPills from "../components/CategoryPills"
import StoreCard from "../components/StoreCard"

export default function StoresPage({ onOpenStore }) {
  const [items, setItems] = useState([])
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [category, setCategory] = useState("all")
  const [page, setPage] = useState(1)

  const loadStores = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const data = await listPublicStoresRequest({
        search: search.trim(),
        category,
        page,
        limit: 12,
      })
      setItems((data?.items || []).filter((s) => s.status === "published"))
      setPagination(data?.pagination || { page: 1, totalPages: 1, total: 0 })
    } catch (err) {
      setError(err.message || "Unable to load stores")
    } finally {
      setLoading(false)
    }
  }, [search, category, page])

  useEffect(() => {
    loadStores()
  }, [loadStores])

  const suggestions = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return []
    return items
      .filter((s) => s.name.toLowerCase().includes(q))
      .slice(0, 5)
      .map((s) => ({ id: s.id, label: s.name, meta: s.category }))
  }, [items, search])

  const hasFilters = Boolean(search.trim()) || category !== "all"

  function clearFilters() {
    setSearch("")
    setCategory("all")
    setPage(1)
  }

  return (
    <main className="flex-1 h-full overflow-y-auto bg-slate-50/70">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur px-5 py-4 md:px-8 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">Stores</h1>
            <p className="text-xs text-slate-500">
              {loading ? "Loading stores..." : `${pagination.total} published ${pagination.total === 1 ? "store" : "stores"}`}
            </p>
          </div>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Clear filters
            </button>
          )}
        </div>

        <StoreSearchBar
          value={search}
          onChange={(val) => { setPage(1); setSearch(val) }}
          onClear={() => { setPage(1); setSearch("") }}
          suggestions={suggestions}
          onSelectSuggestion={(s) => { setPage(1); setSearch(s.label) }}
        />

        <CategoryPills
          selected={category}
          onSelect={(cat) => { setPage(1); setCategory(cat) }}
        />
      </header>

      <div className="p-5 md:p-8 space-y-6">
        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex items-center justify-between gap-3">
            <p className="text-sm text-rose-700">{error}</p>
            <button
              type="button"
              onClick={loadStores}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-medium text-rose-700 border border-rose-200 hover:bg-rose-100"
            >
              <RefreshCw size={13} />
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-44 rounded-2xl border border-slate-200 bg-white p-5 animate-pulse space-y-3">
                <div className="flex gap-3">
                  <div className="h-12 w-12 rounded-xl bg-slate-200" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-2/3 rounded bg-slate-200" />
                    <div className="h-3 w-1/3 rounded bg-slate-200" />
                  </div>
                </div>
                <div className="h-3 w-full rounded bg-slate-200" />
                <div className="h-8 w-full rounded-xl bg-slate-200" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center max-w-md mx-auto">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
              <Store size={24} />
            </div>
            <h2 className="text-base font-semibold text-slate-900">
              {hasFilters ? "No matching stores" : "No published stores yet"}
            </h2>
            <p className="mt-1.5 text-xs text-slate-500">
              {hasFilters
                ? "Try adjusting your search or category filter."
                : "Published stores will appear here as sellers open their storefronts."}
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-800">
              {hasFilters ? "Search Results" : "Recently Added Stores"}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {items.map((store) => (
                <StoreCard key={store.id} store={store} onOpenStore={onOpenStore} />
              ))}
            </div>
          </section>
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
      </div>
    </main>
  )
}
