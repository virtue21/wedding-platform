'use client'

import { useEffect, useRef, useState } from 'react'
import { ChevronDown, MapPin, Plus, Trash2 } from 'lucide-react'
import type { WeddingLocation } from '@/lib/supabase/database.types'
import { saveLocations, type LocationInput } from './actions'

const NIGERIA_STATES = [
  'Abia','Adamawa','Akwa Ibom','Anambra','Bauchi','Bayelsa','Benue','Borno',
  'Cross River','Delta','Ebonyi','Edo','Ekiti','Enugu','FCT — Abuja','Gombe',
  'Imo','Jigawa','Kaduna','Kano','Katsina','Kebbi','Kogi','Kwara','Lagos',
  'Nasarawa','Niger','Ogun','Ondo','Osun','Oyo','Plateau','Rivers','Sokoto',
  'Taraba','Yobe','Zamfara',
]

const LABEL_SUGGESTIONS = ['Church ceremony', 'Traditional wedding', 'Court wedding', 'Reception', 'After party']

type Suggestion = { place_id: number; display_name: string; lat: string; lon: string }

const blank = (label = ''): LocationInput => ({
  label, venue_name: '', venue_address: '', venue_state: '', venue_lat: null, venue_lng: null, time_label: '',
})

// Suggestions are a convenience only: OpenStreetMap has thin coverage of
// Nigerian churches and halls, so whatever the couple types is saved as
// the address even when no suggestion matches. Google Maps on the guest's
// phone resolves the typed text when they tap "Open in Maps".
function AddressField({ value, state, onChange }: {
  value: string
  state: string
  onChange: (address: string, lat: number | null, lng: number | null) => void
}) {
  const [results, setResults] = useState<Suggestion[]>([])
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function close(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  function type(v: string) {
    onChange(v, null, null)
    clearTimeout(timer.current)
    if (v.trim().length < 3) { setResults([]); setOpen(false); return }
    timer.current = setTimeout(async () => {
      setLoading(true)
      try {
        const region = state === 'FCT — Abuja' ? ', Abuja, Nigeria' : state ? `, ${state} State, Nigeria` : ', Nigeria'
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(v + region)}&format=json&limit=5&countrycodes=ng`,
          { headers: { 'Accept-Language': 'en' } }
        )
        const data: Suggestion[] = await res.json()
        setResults(data)
        setOpen(data.length > 0)
      } catch {
        setResults([])
      } finally {
        setLoading(false)
      }
    }, 500)
  }

  return (
    <div ref={wrapRef} className="relative">
      <input maxLength={300}
        type="text"
        value={value}
        onChange={e => type(e.target.value)}
        placeholder="e.g. 12 Church Street, Ipaja"
        className="input pr-8"
      />
      {loading && (
        <div className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 border-2 border-rose-300 border-t-transparent rounded-full animate-spin" />
      )}
      {open && results.length > 0 && (
        <ul className="absolute z-40 mt-1 w-full bg-white border border-rose-100 rounded-xl shadow-lg overflow-hidden">
          {results.map(r => (
            <li key={r.place_id}>
              <button
                type="button"
                onClick={() => { onChange(r.display_name, parseFloat(r.lat), parseFloat(r.lon)); setOpen(false) }}
                className="w-full text-left px-4 py-2.5 text-sm text-stone-700 hover:bg-rose-50 border-b border-rose-50 last:border-0 flex gap-2"
              >
                <MapPin size={14} className="text-rose-400 shrink-0 mt-0.5" />
                {r.display_name}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="text-[11px] text-stone-400 mt-1">Pick a suggestion or just type it.</p>
    </div>
  )
}

export default function LocationsEditor({ initial }: { initial: WeddingLocation[] }) {
  const [locations, setLocations] = useState<LocationInput[]>(
    initial.length
      ? initial.map(l => ({
          label: l.label, venue_name: l.venue_name ?? '', venue_address: l.venue_address ?? '',
          venue_state: l.venue_state ?? '', venue_lat: l.venue_lat, venue_lng: l.venue_lng, time_label: l.time_label ?? '',
        }))
      : [blank('Church ceremony')]
  )
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null)

  function update(i: number, patch: Partial<LocationInput>) {
    setStatus(null)
    setLocations(prev => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)))
  }

  async function save() {
    setSaving(true)
    setStatus(null)
    const res = await saveLocations(locations)
    setSaving(false)
    setStatus(res && 'error' in res && res.error ? { ok: false, msg: res.error } : { ok: true, msg: 'Locations saved' })
  }

  const label = 'block text-xs font-medium text-stone-400 uppercase tracking-wide mb-1.5'

  return (
    <div className="space-y-4">
      <datalist id="location-labels">
        {LABEL_SUGGESTIONS.map(s => <option key={s} value={s} />)}
      </datalist>

      {locations.map((loc, i) => (
        <div key={i} className="rounded-2xl border border-rose-100 bg-rose-50/30 p-4 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-rose-500 uppercase tracking-wide">Location {i + 1}</span>
            {locations.length > 1 && (
              <button
                type="button"
                onClick={() => setLocations(prev => prev.filter((_, idx) => idx !== i))}
                className="text-stone-300 hover:text-red-400 transition-colors"
                aria-label="Remove location"
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={label}>What is it?</label>
              <input maxLength={60}
                list="location-labels"
                value={loc.label}
                onChange={e => update(i, { label: e.target.value })}
                placeholder="Church ceremony"
                className="input"
              />
            </div>
            <div>
              <label className={label}>Time</label>
              <input maxLength={60}
                value={loc.time_label ?? ''}
                onChange={e => update(i, { time_label: e.target.value })}
                placeholder="10:00 am"
                className="input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
            <div>
              <label className={label}>Venue name</label>
              <input maxLength={150}
                value={loc.venue_name ?? ''}
                onChange={e => update(i, { venue_name: e.target.value })}
                placeholder="First African Church Mission"
                className="input"
              />
            </div>
            <div>
              <label className={label}>Address</label>
              <AddressField
                value={loc.venue_address ?? ''}
                state={loc.venue_state ?? ''}
                onChange={(address, lat, lng) => update(i, { venue_address: address, venue_lat: lat, venue_lng: lng })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={label}>State</label>
              <div className="relative">
                <select
                  value={loc.venue_state ?? ''}
                  onChange={e => update(i, { venue_state: e.target.value })}
                  className={`input appearance-none pr-10 cursor-pointer ${loc.venue_state ? 'text-stone-800' : 'text-stone-400'}`}
                >
                  <option value="">Select state</option>
                  {NIGERIA_STATES.map(s => <option key={s} value={s} className="text-stone-800">{s}</option>)}
                </select>
                <ChevronDown size={16} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
              </div>
            </div>
            <div>
              <label className={label}>Country</label>
              <input maxLength={300} value="Nigeria" readOnly className="input bg-stone-50 text-stone-400" />
            </div>
          </div>
        </div>
      ))}

      <button
        type="button"
        onClick={() => setLocations(prev => [...prev, blank(prev.length === 1 ? 'Reception' : '')])}
        className="flex items-center gap-2 text-sm text-rose-500 hover:text-rose-600 font-medium"
      >
        <Plus size={16} /> Add another location
      </button>

      <div className="flex items-center gap-3 pt-1">
        <button type="button" onClick={save} disabled={saving} className="btn-primary disabled:opacity-50">
          {saving ? 'Saving…' : 'Save locations'}
        </button>
        {status && (
          <span className={`text-sm ${status.ok ? 'text-emerald-600' : 'text-red-500'}`}>{status.msg}</span>
        )}
      </div>
    </div>
  )
}
