import { ChevronDown } from 'lucide-react'

// Collapsible setup card. Uses native <details>, so it works without
// JavaScript and keeps form state when collapsed.
export default function SetupSection({
  title,
  subtitle,
  defaultOpen = false,
  children,
}: {
  title: string
  subtitle?: React.ReactNode
  defaultOpen?: boolean
  children: React.ReactNode
}) {
  return (
    <details open={defaultOpen} className="card group [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex items-start justify-between gap-4 cursor-pointer list-none select-none">
        <div>
          <h2 className="heading-serif text-2xl font-semibold mb-1">{title}</h2>
          {subtitle && <p className="text-sm text-stone-400">{subtitle}</p>}
        </div>
        <span className="mt-1.5 shrink-0 w-8 h-8 rounded-full bg-rose-50 text-rose-500 flex items-center justify-center transition-transform group-open:rotate-180">
          <ChevronDown size={18} />
        </span>
      </summary>
      <div className="mt-6">{children}</div>
    </details>
  )
}
