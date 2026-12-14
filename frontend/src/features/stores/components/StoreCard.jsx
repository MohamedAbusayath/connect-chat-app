import { Store } from "lucide-react"

export default function StoreCard({ store, onOpenStore }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-4">
      <div className="flex items-start gap-3.5">
        <div className="h-12 w-12 shrink-0 rounded-xl bg-emerald-50 overflow-hidden grid place-items-center text-emerald-600">
          {store.logoUrl ? (
            <img src={store.logoUrl} alt={`${store.name} logo`} className="h-full w-full object-cover" />
          ) : (
            <Store size={22} />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold text-slate-900">{store.name}</h3>
          <span className="mt-1 inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium capitalize text-slate-600">
            {store.category}
          </span>
        </div>
      </div>

      <p className="line-clamp-2 text-xs leading-relaxed text-slate-500">
        {store.description}
      </p>

      <button
        type="button"
        onClick={() => onOpenStore?.(store)}
        className="w-full rounded-xl bg-emerald-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-emerald-700"
      >
        Open Store
      </button>
    </article>
  )
}
