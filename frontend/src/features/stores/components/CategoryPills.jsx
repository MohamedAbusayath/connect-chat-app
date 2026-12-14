const STORE_CATEGORIES = [
  { id: "all", label: "All" },
  { id: "groceries", label: "Grocery" },
  { id: "textiles", label: "Fashion & Textiles" },
  { id: "electronics", label: "Electronics" },
  { id: "restaurants", label: "Restaurants & Food" },
  { id: "other", label: "Other" },
]

export default function CategoryPills({ selected, onSelect }) {
  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Store categories">
      {STORE_CATEGORIES.map((cat) => {
        const active = selected === cat.id
        return (
          <button
            key={cat.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(cat.id)}
            className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              active
                ? "bg-emerald-600 text-white shadow-sm"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {cat.label}
          </button>
        )
      })}
    </div>
  )
}
