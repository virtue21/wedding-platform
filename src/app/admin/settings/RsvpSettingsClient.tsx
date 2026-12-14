'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Toggle from '@/components/Toggle'
import { saveRsvpSettings } from './actions'

type Props = {
  weddingId: string
  initialEnabled: boolean
  initialLimit: number | null
  initialDeadline: string | null
  currentCount: number
  hasActivePlan?: boolean
  guestCap: number | null
}

export default function RsvpSettingsClient({ weddingId, initialEnabled, initialLimit, initialDeadline, currentCount, hasActivePlan, guestCap }: Props) {
  const [enabled, setEnabled] = useState(initialEnabled)
  const [limit, setLimit] = useState<number | null>(
    guestCap !== null && initialLimit !== null ? Math.min(initialLimit, guestCap) : initialLimit
  )
  const [deadline, setDeadline] = useState<string | null>(initialDeadline)
  const [saving, setSaving] = useState(false)
  const router = useRouter()

  // What guests actually see. The switch can be on while RSVP has closed by
  // itself; judged on saved values, not on what is still being typed.
  const [saved, setSaved] = useState({ limit, deadline })
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date())
  const caps = [saved.limit, guestCap].filter((n): n is number => n !== null)
  const closedReason =
    saved.deadline && today > saved.deadline ? 'The closing date has passed. Change or clear the date below to reopen.'
    : caps.length > 0 && currentCount >= Math.min(...caps) ? 'The guest limit has been reached. Raise the limit below to reopen.'
    : null
  const live = enabled && !closedReason

  async function handleEnable() {
    setSaving(true)
    await saveRsvpSettings(weddingId, true, limit, deadline)
    setEnabled(true)
    setSaving(false)
  }

  async function handleDisable() {
    setSaving(true)
    await saveRsvpSettings(weddingId, false, limit, deadline)
    setEnabled(false)
    setSaving(false)
  }

  async function handleSaveLimit() {
    setSaving(true)
    await saveRsvpSettings(weddingId, enabled, limit, deadline)
    setSaved({ limit, deadline })
    setSaving(false)
  }

  return (
    <div className="space-y-4">
      {/* RSVP Toggle card */}
      <div className="bg-white rounded-2xl border border-rose-50 shadow-sm p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h2 className="font-medium text-stone-800">RSVP</h2>
              <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium ${
                live
                  ? 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                  : enabled
                  ? 'bg-amber-50 text-amber-600 border border-amber-100'
                  : 'bg-stone-100 text-stone-400 border border-stone-200'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${live ? 'bg-emerald-400' : enabled ? 'bg-amber-400' : 'bg-stone-300'}`} />
                {live ? 'Active' : enabled ? 'Closed' : 'Inactive'}
              </span>
            </div>
            <p className="text-sm text-stone-400">Allow guests to confirm their attendance via your wedding page.</p>
            {enabled && currentCount > 0 && (
              <p className="text-xs text-emerald-600 mt-2">{currentCount} guests confirmed so far</p>
            )}
            {enabled && closedReason && (
              <p className="text-xs text-amber-600 mt-2">{closedReason}</p>
            )}
            {!enabled && !hasActivePlan && (
              <p className="text-xs text-amber-500 mt-2">
                Subscribe to a plan to turn RSVP on — see <a href="/admin/plans" className="underline">Plans</a>.
              </p>
            )}
            {!enabled && hasActivePlan && (
              <p className="text-xs text-amber-500 mt-2">RSVP is disabled. Guests can only view the registry.</p>
            )}
          </div>
          <Toggle
            checked={enabled}
            onChange={() => enabled ? handleDisable() : (hasActivePlan ? handleEnable() : router.push('/admin/plans'))}
            disabled={saving}
            label={enabled ? 'Disable RSVP' : 'Enable RSVP'}
          />
        </div>

        {/* RSVP Limit + Deadline */}
        {enabled && (
          <div className="mt-5 pt-5 border-t border-rose-50 space-y-4">
            <div>
              <label className="block text-xs font-medium text-stone-400 uppercase tracking-wide mb-2">
                RSVP Limit (optional){guestCap !== null && <span className="normal-case font-normal text-stone-400"> — up to {guestCap} on your plan</span>}
              </label>
              <div className="flex gap-3 items-center">
                <div className="relative w-32">
                  <input
                    type="number"
                    min={1}
                    max={guestCap ?? undefined}
                    value={limit ?? ''}
                    onChange={e => {
                      if (!e.target.value) { setLimit(null); return }
                      const parsed = parseInt(e.target.value)
                      setLimit(guestCap !== null ? Math.min(parsed, guestCap) : parsed)
                    }}
                    placeholder="No limit"
                    className="w-32 px-3 py-2 border border-stone-200 rounded-xl text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-rose-200"
                  />
                </div>
                <button
                  onClick={handleSaveLimit}
                  disabled={saving}
                  className="px-4 py-2 bg-rose-500 hover:bg-rose-600 text-white text-sm font-medium rounded-xl disabled:opacity-50 transition-colors"
                >
                  {saving ? 'Saving…' : 'Save'}
                </button>
              </div>
              <p className="text-xs text-stone-400 mt-1.5">
                {limit
                  ? `RSVP will close after ${limit} confirmations. Currently ${currentCount}/${limit} used.`
                  : guestCap !== null
                  ? `Guests can RSVP up to your plan's limit of ${guestCap}.`
                  : 'Guests can RSVP without limit.'}
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-400 uppercase tracking-wide mb-2">RSVP Closing Date (optional)</label>
              <div className="flex gap-3 items-center">
                <input
                  type="date"
                  value={deadline ?? ''}
                  onChange={e => setDeadline(e.target.value || null)}
                  className="px-3 py-2 border border-stone-200 rounded-xl text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-rose-200"
                />
                <button
                  onClick={handleSaveLimit}
                  disabled={saving}
                  className="px-4 py-2 bg-rose-500 hover:bg-rose-600 text-white text-sm font-medium rounded-xl disabled:opacity-50 transition-colors"
                >
                  {saving ? 'Saving…' : 'Save'}
                </button>
              </div>
              <p className="text-xs text-stone-400 mt-1.5">
                {deadline
                  ? `Replies close on ${new Date(deadline).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}.`
                  : 'No closing date set — guests can RSVP any time.'}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
