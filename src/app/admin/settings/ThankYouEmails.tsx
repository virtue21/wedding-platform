'use client'

import { useState } from 'react'
import Toggle from '@/components/Toggle'
import { saveThankYouEmails } from './actions'

export default function ThankYouEmails({ weddingId, initialOn }: { weddingId: string; initialOn: boolean }) {
  const [on, setOn] = useState(initialOn)
  const [saving, setSaving] = useState(false)

  async function toggle() {
    const next = !on
    setSaving(true)
    if (await saveThankYouEmails(weddingId, next)) setOn(next)
    setSaving(false)
  }

  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-stone-800 text-sm font-medium">Thank-you emails</p>
        <p className="text-stone-400 text-xs mt-1 max-w-md">
          After your wedding, thank every confirmed guest, invite them to add their photos to your Moments page, and remind them the registry is still open. Large guest lists are sent in daily batches, earliest RSVPs first.
        </p>
        <a href="/admin/settings/thank-you-preview" target="_blank" className="text-xs text-rose-500 underline mt-1 inline-block">
          Preview the email
        </a>
      </div>
      <Toggle
        checked={on}
        onChange={toggle}
        disabled={saving}
        label={on ? 'Turn thank-you emails off' : 'Turn thank-you emails on'}
      />
    </div>
  )
}
