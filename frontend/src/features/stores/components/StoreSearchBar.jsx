import { Search, X } from "lucide-react"

export default function StoreSearchBar({ value, onChange, onClear, suggestions = [], onSelectSuggestion }) {
  return (
    <div className="relative w-full">
      <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search stores by name or category..."
        aria-label="Search stores"
        className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-9 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
      />
      {value && (
        <button
          type="button"
          onClick={onClear}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X size={15} />
        </button>
      )}
      {value.trim().length > 0 && suggestions.length > 0 && (
        <ul className="absolute z-20 mt-1.5 w-full rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
          {suggestions.map((s) => (
            <li key={s.id || s.label}>
              <button
                type="button"
                onClick={() => onSelectSuggestion(s)}
                className="flex w-full items-center justify-between px-3.5 py-2 text-left text-xs hover:bg-slate-50"
              >
                <span className="font-medium text-slate-800">{s.label}</span>
                {s.meta && <span className="capitalize text-slate-400">{s.meta}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
