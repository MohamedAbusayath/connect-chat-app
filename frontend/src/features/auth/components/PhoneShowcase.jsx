import { Check, ShoppingBag, Store } from "lucide-react"

export default function PhoneShowcase() {
  return (
    <div
      className="hidden md:block rounded-3xl border border-stone-200/90 bg-white p-3.5 shadow-md max-w-sm mx-auto lg:mx-0"
      aria-hidden="true"
    >
      {/* Phone Top Notch / Status */}
      <div className="flex items-center justify-between border-b border-stone-100 pb-2.5 px-1">
        <div className="flex items-center gap-2.5">
          <div className="grid h-8 w-8 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
            <Store size={15} />
          </div>
          <div>
            <p className="text-xs font-semibold text-stone-900 leading-tight">Kora Bakery</p>
            <p className="text-[10px] font-medium text-emerald-700 flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Active now
            </p>
          </div>
        </div>
        <span className="text-[10px] text-stone-400">10:24 AM</span>
      </div>

      {/* Chat Thread */}
      <div className="space-y-2.5 pt-3 text-xs">
        {/* Incoming Bubble */}
        <div className="flex justify-start">
          <span className="rounded-2xl rounded-tl-sm bg-stone-100 px-3 py-2 text-stone-700 max-w-[85%]">
            Morning! Fresh sourdough loaves are out of the oven.
          </span>
        </div>

        {/* Embedded Product Card */}
        <div className="rounded-2xl border border-stone-200 bg-stone-50/80 p-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-800">
              <ShoppingBag size={18} />
            </div>
            <div>
              <p className="font-semibold text-stone-900 leading-tight">Country Sourdough</p>
              <p className="text-[11px] font-bold text-emerald-700 mt-0.5">₹180</p>
            </div>
          </div>
          <span className="shrink-0 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-[10px] font-semibold text-white">
            Add to Cart
          </span>
        </div>

        {/* Outgoing Bubble */}
        <div className="flex justify-end">
          <span className="rounded-2xl rounded-tr-sm bg-emerald-700 px-3 py-1.5 text-white">
            Added 1 loaf, placing order now!
          </span>
        </div>

        {/* Order Confirmation Card */}
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/90 px-3 py-2 flex items-center justify-between">
          <div className="flex items-center gap-2 text-emerald-900">
            <span className="grid h-5 w-5 place-items-center rounded-full bg-emerald-600 text-white">
              <Check size={11} strokeWidth={2.5} />
            </span>
            <span className="font-semibold text-[11px]">Order #ORD-204 confirmed</span>
          </div>
          <span className="text-[10px] font-medium text-emerald-700">Paid</span>
        </div>
      </div>
    </div>
  )
}
