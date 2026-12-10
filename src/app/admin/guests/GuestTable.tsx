'use client'

import { useState, useTransition } from 'react'
import { Users } from 'lucide-react'
import { removeGuest, saveGuestNotes } from './actions'
import type { Guest, RelationshipCategory } from '@/lib/supabase/database.types'
import { track } from '@/lib/mixpanel'

type GuestWithCategory = Guest & {
  relationship_categories: Pick<RelationshipCategory, 'label'> | null
}

type Props = {
  guests: GuestWithCategory[]
}

function SideBadge({ side }: { side: string }) {
  const styles: Record<string, string> = {
    bride: 'bg-rose-50 text-rose-600 border-rose-100',
    groom: 'bg-blue-50 text-blue-600 border-blue-100',
    both:  'bg-purple-50 text-purple-600 border-purple-100',
  }
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium border capitalize ${styles[side] ?? ''}`}>
      {side}
    </span>
  )
}

function GuestRow({ guest }: { guest: GuestWithCategory }) {
  const [expanded, setExpanded] = useState(false)
  const [notes, setNotes] = useState(guest.notes ?? '')
  const [isPending, startTransition] = useTransition()

  return (
    <>
      <tr
        className="border-b border-rose-50 hover:bg-rose-50/40 cursor-pointer transition-colors"
        onClick={() => setExpanded(e => !e)}
      >
        <td className="py-3.5 px-4 text-sm font-medium text-stone-800 max-w-[220px] truncate" title={guest.full_name}>{guest.full_name}</td>
        <td className="py-3.5 px-4 text-sm text-stone-500">{guest.phone}</td>
        <td className="py-3.5 px-4 text-sm text-stone-400">{guest.email ?? '—'}</td>
        <td className="py-3.5 px-4"><SideBadge side={guest.side} /></td>
        <td className="py-3.5 px-4 text-sm text-stone-500">{guest.relationship_categories?.label ?? '—'}</td>
        <td className="py-3.5 px-4 text-xs text-stone-400">
          {new Date(guest.rsvp_date).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}
        </td>
        <td className="py-3.5 px-4 text-right">
          <span className="text-stone-300 text-xs">{expanded ? '▲' : '▼'}</span>
        </td>
      </tr>

      {expanded && (
        <tr className="bg-rose-50/30 border-b border-rose-50">
          <td colSpan={7} className="px-4 py-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1">
                <label className="block text-xs font-medium text-stone-400 uppercase tracking-wide mb-1.5">
                  Private notes <span className="normal-case font-normal text-stone-300">— only you can see this, never the guest</span>
                </label>
                <textarea maxLength={2000}
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  rows={2}
                  placeholder="e.g. Uncle from Enugu, needs hotel info"
                  className="w-full px-3 py-2 text-sm text-stone-700 border border-rose-100 rounded-xl bg-white placeholder:text-stone-300 focus:outline-none focus:ring-2 focus:ring-rose-200 resize-none"
                />
                <button
                  onClick={() => startTransition(() => saveGuestNotes(guest.id, notes))}
                  disabled={isPending}
                  className="mt-2 px-3 py-1.5 text-xs bg-rose-500 hover:bg-rose-600 text-white rounded-lg transition-colors disabled:opacity-50"
                >
                  {isPending ? 'Saving…' : 'Save note'}
                </button>
              </div>
              <div className="shrink-0">
                <button
                  onClick={() => {
                    if (confirm(`Remove ${guest.full_name} from the guest list?`)) {
                      track('guest_removed')
                      startTransition(() => removeGuest(guest.id))
                    }
                  }}
                  disabled={isPending}
                  className="px-3 py-1.5 text-xs text-red-500 hover:text-red-700 border border-red-100 hover:border-red-200 rounded-lg transition-colors"
                >
                  Remove guest
                </button>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  )
}

const PAGE_SIZE = 20

export default function GuestTable({ guests }: Props) {
  const [search, setSearch] = useState('')
  const [sideFilter, setSideFilter] = useState<'all' | 'bride' | 'groom' | 'both'>('all')
  const [page, setPage] = useState(1)

  const filtered = guests.filter(g => {
    const matchSearch = !search || g.full_name.toLowerCase().includes(search.toLowerCase()) || g.phone.includes(search)
    const matchSide = sideFilter === 'all' || g.side === sideFilter
    return matchSearch && matchSide
  })

  // Clamped so removing the last guest on a page doesn't leave it empty
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, pageCount)
  const start = (current - 1) * PAGE_SIZE
  const visible = filtered.slice(start, start + PAGE_SIZE)

  return (
    <div>
      {/* Filters */}
      <div className="flex gap-2 mb-4">
        <input maxLength={100}
          type="search"
          placeholder="Search name or phone…"
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1) }}
          className="flex-1 min-w-0 px-3.5 py-2.5 border border-rose-100 rounded-xl text-sm text-stone-800 placeholder:text-stone-400 bg-white focus:outline-none focus:ring-2 focus:ring-rose-200"
        />
        <select
          value={sideFilter}
          onChange={e => { setSideFilter(e.target.value as typeof sideFilter); setPage(1) }}
          aria-label="Filter by side"
          className="shrink-0 w-[7.5rem] sm:w-36 px-3 py-2.5 border border-rose-100 rounded-xl text-sm text-stone-700 bg-white focus:outline-none focus:ring-2 focus:ring-rose-200"
        >
          <option value="all">All sides</option>
          <option value="bride">Bride</option>
          <option value="groom">Groom</option>
          <option value="both">Both</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-rose-50">
          <Users size={30} className="mx-auto mb-3 text-stone-300" />
          <p className="font-serif text-lg text-stone-600 mb-1">
            {search || sideFilter !== 'all' ? 'No guests match your filters' : 'No guests yet'}
          </p>
          <p className="text-stone-400 text-sm">
            {search || sideFilter !== 'all' ? 'Try adjusting your search or filter.' : 'Share your wedding link to start receiving RSVPs.'}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-rose-50 shadow-sm overflow-x-auto">
          <table className="w-full min-w-[640px]">
            <thead>
              <tr className="border-b border-rose-50 bg-rose-50/50">
                <th className="text-left py-3 px-4 text-xs font-medium text-stone-400 uppercase tracking-wide">Name</th>
                <th className="text-left py-3 px-4 text-xs font-medium text-stone-400 uppercase tracking-wide">Phone</th>
                <th className="text-left py-3 px-4 text-xs font-medium text-stone-400 uppercase tracking-wide">Email</th>
                <th className="text-left py-3 px-4 text-xs font-medium text-stone-400 uppercase tracking-wide">Side</th>
                <th className="text-left py-3 px-4 text-xs font-medium text-stone-400 uppercase tracking-wide">Category</th>
                <th className="text-left py-3 px-4 text-xs font-medium text-stone-400 uppercase tracking-wide">RSVP&apos;d</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {visible.map(g => <GuestRow key={g.id} guest={g} />)}
            </tbody>
          </table>
        </div>
      )}

      {pageCount > 1 && (
        <div className="flex items-center justify-between gap-2 mt-4">
          <p className="text-xs text-stone-400">
            {start + 1}–{start + visible.length} of {filtered.length}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage(current - 1)}
              disabled={current === 1}
              className="px-3 py-1.5 text-xs border border-rose-100 bg-white text-stone-600 rounded-lg hover:bg-rose-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Previous
            </button>
            <span className="text-xs text-stone-500">{current} / {pageCount}</span>
            <button
              type="button"
              onClick={() => setPage(current + 1)}
              disabled={current === pageCount}
              className="px-3 py-1.5 text-xs border border-rose-100 bg-white text-stone-600 rounded-lg hover:bg-rose-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
