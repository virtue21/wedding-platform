'use client'

import { useState } from 'react'
import { useFormStatus } from 'react-dom'

function ConfirmButton() {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} className="px-4 py-2.5 bg-stone-800 text-white text-sm font-medium rounded-xl disabled:opacity-60">
      {pending ? 'Removing…' : 'Yes, take me off the list'}
    </button>
  )
}

export default function CancelRsvp({ action }: { action: () => Promise<void> }) {
  const [asking, setAsking] = useState(false)

  if (!asking) {
    return (
      <div className="text-center mt-6">
        <button type="button" onClick={() => setAsking(true)} className="text-sm text-stone-600 underline underline-offset-4 py-2">
          I can&apos;t make it any more
        </button>
      </div>
    )
  }

  return (
    <form action={action} className="mt-6 bg-white rounded-3xl border border-stone-200 p-6 text-center">
      <p className="text-sm text-stone-700 mb-4">This frees up your seat for someone else. You can RSVP again while there&apos;s still space.</p>
      <div className="flex flex-wrap justify-center gap-2">
        <ConfirmButton />
        <button type="button" onClick={() => setAsking(false)} className="px-4 py-2.5 border border-stone-200 text-stone-600 text-sm font-medium rounded-xl">
          Keep my place
        </button>
      </div>
    </form>
  )
}
