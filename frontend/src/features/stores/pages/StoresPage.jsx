import { Store } from "lucide-react"

export default function StoresPage() {
  return (
    <main className="flex-1 h-full overflow-y-auto bg-slate-50/70 p-6 md:p-10 flex items-center justify-center">
      <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
          <Store size={28} />
        </div>
        <h1 className="text-xl font-semibold text-slate-900">Stores</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          Store discovery and marketplace browsing will be available in a future update.
        </p>
      </div>
    </main>
  )
}
