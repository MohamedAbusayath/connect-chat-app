import { MessageCircle, PackageCheck, ShoppingBag, Store } from "lucide-react"

const FEATURES = [
  { icon: MessageCircle, label: "Real-time Chat" },
  { icon: Store, label: "Local Stores" },
  { icon: ShoppingBag, label: "Shop in Chat" },
  { icon: PackageCheck, label: "Track Orders" },
]

export default function AuthBrandSection() {
  return (
    <div className="space-y-5">
      {/* Logo & Wordmark */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-700 text-white shadow-sm">
            <MessageCircle size={20} strokeWidth={2.2} />
          </div>
          <span className="text-xl font-bold tracking-tight text-stone-900">Connect</span>
        </div>

        {/* Navigation-style Branding */}
        <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/80 px-3 py-1 text-[11px] font-medium text-emerald-800">
          <span>Chat</span>
          <span className="text-emerald-400">·</span>
          <span>Shop</span>
          <span className="text-emerald-400">·</span>
          <span>Local Stores</span>
        </div>
      </div>

      {/* Headline & Supporting Description */}
      <div className="space-y-2.5">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-stone-900 leading-tight">
          Chat, Discover &amp; Shop with Local Stores
        </h1>
        <p className="text-sm leading-relaxed text-stone-600 max-w-md">
          Message friends, explore neighbourhood businesses, and place orders directly inside your conversations.
        </p>
      </div>

      {/* Four Feature Highlights */}
      <div className="grid grid-cols-2 gap-2.5 pt-1">
        {FEATURES.map(({ icon: Icon, label }) => (
          <div
            key={label}
            className="flex items-center gap-2.5 rounded-xl border border-stone-200/80 bg-white/80 px-3 py-2 text-xs font-medium text-stone-700 shadow-2xs"
          >
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-emerald-50 text-emerald-700">
              <Icon size={14} />
            </span>
            <span>{label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
