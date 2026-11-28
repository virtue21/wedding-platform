// Compact KPI tile: the figure sits on the left, the label (and optional
// note) wraps in a column beside it. No visible divider between the two.
export default function Kpi({ value, label, sub, valueClass = 'text-stone-800', className = '' }: {
  value: React.ReactNode
  label: React.ReactNode
  sub?: React.ReactNode
  valueClass?: string
  className?: string
}) {
  return (
    <div className={`bg-white rounded-2xl border border-rose-50 shadow-sm px-3.5 py-3 sm:px-4 sm:py-3.5 flex items-center gap-3 min-w-0 h-full ${className}`}>
      <p className={`font-serif text-2xl sm:text-[1.75rem] leading-none font-semibold shrink-0 tabular-nums ${valueClass}`}>{value}</p>
      <div className="min-w-0">
        <p className="text-[11px] sm:text-xs font-medium text-stone-500 leading-tight">{label}</p>
        {sub && <p className="text-[11px] text-stone-400 leading-tight mt-0.5">{sub}</p>}
      </div>
    </div>
  )
}
