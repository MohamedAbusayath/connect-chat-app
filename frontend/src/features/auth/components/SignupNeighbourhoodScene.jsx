import {
  Apple,
  Bike,
  Croissant,
  Donut,
  LeafyGreen,
  MapPin,
  MessageCircle,
  Package,
  PackageCheck,
  ShoppingBag,
  Store,
  Wheat,
} from "lucide-react"

const FEATURES = [
  { icon: MessageCircle, title: "Real-time Chat", desc: "Message instantly." },
  { icon: Store, title: "Local Stores", desc: "Discover nearby shops." },
  { icon: ShoppingBag, title: "Shop in Chat", desc: "Browse & order easily." },
  { icon: PackageCheck, title: "Track Orders", desc: "Get live updates." },
]

export function BakerySidePanel() {
  return (
    <div className="flex flex-col items-center space-y-3 select-none" aria-hidden="true">
      <div className="auth-float-slow inline-flex items-center gap-2 rounded-2xl rounded-tl-sm border border-[#B9E4CD] bg-white px-3.5 py-2 text-xs font-semibold text-[#073B29] shadow-sm">
        <MessageCircle size={14} className="text-[#0A8F5B]" />
        <span>Fresh loaves ready!</span>
      </div>

      {/* Bakery Storefront */}
      <div className="auth-bubble-in w-full rounded-2xl border border-[#B9E4CD] bg-white overflow-hidden shadow-md transition-transform duration-200 hover:-translate-y-0.5">
        <div className="h-4 bg-[#0A8F5B]" />
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-[#073B29]">Local Bakery</span>
            <span className="rounded-full bg-[#EAF7F0] border border-[#B9E4CD] px-2 py-0.5 text-[11px] font-semibold text-[#0A8F5B]">
              Open
            </span>
          </div>
          <div className="rounded-xl bg-[#EAF7F0] border border-[#B9E4CD] p-3 grid grid-cols-3 gap-2 text-center">
            <div className="flex flex-col items-center gap-1 rounded-lg bg-white/80 py-2 px-1">
              <Croissant size={18} className="text-amber-600" />
              <span className="text-[10px] font-semibold text-[#073B29]">Croissant</span>
            </div>
            <div className="flex flex-col items-center gap-1 rounded-lg bg-white/80 py-2 px-1">
              <Wheat size={18} className="text-amber-700" />
              <span className="text-[10px] font-semibold text-[#073B29]">Bread</span>
            </div>
            <div className="flex flex-col items-center gap-1 rounded-lg bg-white/80 py-2 px-1">
              <Donut size={18} className="text-rose-500" />
              <span className="text-[10px] font-semibold text-[#073B29]">Doughnut</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export function GrocerySidePanel() {
  return (
    <div className="flex flex-col items-center space-y-3 select-none" aria-hidden="true">
      <div
        className="auth-float-slow inline-flex items-center gap-2 rounded-2xl rounded-tr-sm border border-[#B9E4CD] bg-[#EAF7F0] px-3.5 py-2 text-xs font-semibold text-[#073B29] shadow-sm"
        style={{ animationDelay: "1.2s" }}
      >
        <Package size={14} className="text-[#0A8F5B]" />
        <span>Order on the way!</span>
      </div>

      {/* Grocery Storefront */}
      <div
        className="auth-bubble-in w-full rounded-2xl border border-[#B9E4CD] bg-white overflow-hidden shadow-md transition-transform duration-200 hover:-translate-y-0.5"
        style={{ animationDelay: "100ms" }}
      >
        <div className="h-4 bg-[#073B29]" />
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-[#073B29]">Green Market</span>
            <MapPin size={15} className="text-[#0A8F5B]" />
          </div>
          <div className="rounded-xl bg-[#EAF7F0] border border-[#B9E4CD] p-3 grid grid-cols-3 gap-2 text-center">
            <div className="flex flex-col items-center gap-1 rounded-lg bg-white/80 py-2 px-1">
              <span className="h-4 w-4 rounded-full bg-red-500 inline-block mt-0.5" />
              <span className="text-[10px] font-semibold text-[#073B29]">Tomato</span>
            </div>
            <div className="flex flex-col items-center gap-1 rounded-lg bg-white/80 py-2 px-1">
              <LeafyGreen size={18} className="text-[#0A8F5B]" />
              <span className="text-[10px] font-semibold text-[#073B29]">Greens</span>
            </div>
            <div className="flex flex-col items-center gap-1 rounded-lg bg-white/80 py-2 px-1">
              <Apple size={18} className="text-rose-600" />
              <span className="text-[10px] font-semibold text-[#073B29]">Apple</span>
            </div>
          </div>
          <div className="auth-scooter-move flex items-center justify-center gap-1.5 text-xs font-semibold text-[#0A8F5B]">
            <Bike size={15} />
            <span>Delivery Rider</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export function SignupFeatureCards() {
  return (
    <div className="w-full max-w-5xl mx-auto grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
      {FEATURES.map(({ icon: Icon, title, desc }, idx) => (
        <div
          key={title}
          style={{ animationDelay: `${idx * 60}ms` }}
          className="auth-bubble-in rounded-2xl border border-[#B9E4CD] bg-white p-3.5 shadow-xs transition-transform duration-200 hover:-translate-y-0.5"
        >
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#EAF7F0] text-[#0A8F5B]">
              <Icon size={16} />
            </span>
            <div>
              <p className="text-xs font-bold text-[#073B29]">{title}</p>
              <p className="text-[11px] text-[#073B29]/75">{desc}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
