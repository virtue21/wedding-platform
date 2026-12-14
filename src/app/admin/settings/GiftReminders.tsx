'use client'

import { useState } from 'react'
import Toggle from '@/components/Toggle'
import { saveGiftReminders } from './actions'

export default function GiftReminders({ weddingId, initialOn }: { weddingId: string; initialOn: boolean }) {
  const [on, setOn] = useState(initialOn)
  const [saving, setSaving] = useState(false)

  async function toggle() {
    const next = !on
    setSaving(true)
    if (await saveGiftReminders(weddingId, next)) setOn(next)
    setSaving(false)
  }

  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-stone-800 text-sm font-medium">Gift reminder emails</p>
        <p className="text-stone-400 text-xs mt-1 max-w-md">
          Email confirmed guests in the 5 days before your wedding, with the gifts still unclaimed and your account details. Large guest lists are sent in daily batches, earliest RSVPs first.
        </p>
        <a href="/admin/settings/gift-reminder-preview" target="_blank" className="text-xs text-rose-500 underline mt-1 inline-block">
          Preview the email
        </a>
      </div>
      <Toggle
        checked={on}
        onChange={toggle}
        disabled={saving}
        label={on ? 'Turn gift reminders off' : 'Turn gift reminders on'}
      />
    </div>
  )
}
