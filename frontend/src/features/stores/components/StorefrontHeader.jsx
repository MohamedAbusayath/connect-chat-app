import { ArrowLeft, Mail, MapPin, Phone, Store } from "lucide-react"

export default function StorefrontHeader({ store, onBack }) {
  const location = [store.address, store.city, store.state, store.country].filter(Boolean).join(", ")

  return (
    <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
      {store.bannerUrl && (
        <img src={store.bannerUrl} alt={`${store.name} banner`} className="h-36 md:h-48 w-full object-cover" />
      )}
      <div className="p-5 md:p-6 space-y-4">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft size={14} />
            Back to Stores
          </button>
        )}

        <div className="flex flex-wrap items-start gap-4">
          <div className="h-16 w-16 shrink-0 rounded-2xl bg-emerald-50 overflow-hidden grid place-items-center text-emerald-600">
            {store.logoUrl ? (
              <img src={store.logoUrl} alt={`${store.name} logo`} className="h-full w-full object-cover" />
            ) : (
              <Store size={28} />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold text-slate-900">{store.name}</h1>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium capitalize text-emerald-700">
                {store.category}
              </span>
            </div>
            <p className="mt-1.5 text-sm text-slate-600">{store.description}</p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-slate-500">
              {store.businessEmail && (
                <span className="inline-flex items-center gap-1.5">
                  <Mail size={13} className="text-slate-400" />
                  {store.businessEmail}
                </span>
              )}
              {store.contactNumber && (
                <span className="inline-flex items-center gap-1.5">
                  <Phone size={13} className="text-slate-400" />
                  {store.contactNumber}
                </span>
              )}
              {location && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin size={13} className="text-slate-400" />
                  {location}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
