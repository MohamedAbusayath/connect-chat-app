import { MapPin, MessageCircle, Package, ShoppingBag, Store } from "lucide-react"

export default function LivingNeighbourhood() {
  return (
    <div className="relative w-full space-y-5 select-none" aria-hidden="true">
      {/* Top contextual chat & delivery strip */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="auth-float-slow inline-flex items-center gap-2 rounded-2xl rounded-tl-sm border border-[#B9E4CD] bg-white px-4 py-2.5 text-sm font-medium text-[#073B29] shadow-sm">
          <MessageCircle size={16} className="text-[#0A8F5B]" />
          <span>“Fresh loaves ready!”</span>
        </div>
        <div
          className="auth-float-slow inline-flex items-center gap-2 rounded-full border border-[#B9E4CD] bg-[#EAF7F0] px-3.5 py-2 text-xs font-bold text-[#073B29] shadow-xs"
          style={{ animationDelay: "1.2s" }}
        >
          <Package size={14} className="text-[#0A8F5B]" />
          <span>Order on the way</span>
        </div>
      </div>

      {/* Rich 3-storefront neighbourhood scene */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {/* Store 1: Local Bakery */}
        <div className="auth-bubble-in rounded-2xl border border-[#B9E4CD] bg-white overflow-hidden shadow-sm transition-transform duration-200 hover:-translate-y-1">
          <div className="h-3 bg-[#0A8F5B]" />
          <div className="p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#073B29]">Local Bakery</span>
              <span className="h-2 w-2 rounded-full bg-[#0A8F5B]" />
            </div>
            <div className="rounded-xl bg-[#EAF7F0] p-2.5 flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#073B29]">Sourdough</span>
              <span className="text-xs font-bold text-[#0A8F5B]">₹180</span>
            </div>
          </div>
        </div>

        {/* Store 2: Central Local Store */}
        <div
          className="auth-bubble-in rounded-2xl border border-[#0A8F5B]/40 bg-white overflow-hidden shadow-md transition-transform duration-200 hover:-translate-y-1"
          style={{ animationDelay: "80ms" }}
        >
          <div className="h-3 bg-[#073B29]" />
          <div className="p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#073B29]">Green Market</span>
              <MapPin size={13} className="text-[#0A8F5B]" />
            </div>
            <div className="rounded-xl bg-[#EAF7F0] p-2.5 flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#073B29]">Fresh Greens</span>
              <ShoppingBag size={13} className="text-[#0A8F5B]" />
            </div>
          </div>
        </div>

        {/* Store 3: Bloom & Co. */}
        <div
          className="auth-bubble-in rounded-2xl border border-[#B9E4CD] bg-white overflow-hidden shadow-sm transition-transform duration-200 hover:-translate-y-1"
          style={{ animationDelay: "160ms" }}
        >
          <div className="h-3 bg-[#0A8F5B]" />
          <div className="p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#073B29]">Bloom &amp; Co.</span>
              <Store size={13} className="text-[#0A8F5B]" />
            </div>
            <div className="rounded-xl bg-[#EAF7F0] p-2.5 flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#073B29]">Bouquets</span>
              <span className="text-xs font-bold text-[#0A8F5B]">Open</span>
            </div>
          </div>
        </div>
      </div>

      {/* Street & moving delivery scooter */}
      <div className="relative rounded-2xl border border-[#B9E4CD] bg-[#EAF7F0]/70 px-4 py-3 overflow-hidden">
        <div className="flex items-center justify-between text-xs font-semibold text-[#073B29]">
          <span className="inline-flex items-center gap-1.5">
            <MapPin size={14} className="text-[#0A8F5B]" />
            Neighbourhood Delivery Active
          </span>
          <span className="auth-scooter-move inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 border border-[#B9E4CD] text-[#0A8F5B]">
            <Package size={13} />
            <span>15 min</span>
          </span>
        </div>
      </div>
    </div>
  )
}
