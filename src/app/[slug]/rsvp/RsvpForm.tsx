'use client'

import { useEffect, useRef } from 'react'
import { useFormState, useFormStatus } from 'react-dom'
import PhoneInput from './PhoneInput'
import Turnstile from '@/components/Turnstile'
import SideAndCategory from './SideAndCategory'
import type { RsvpState } from './actions'
import type { RelationshipCategory, RelationshipSubcategory } from '@/lib/supabase/database.types'

export type ExistingRsvp = {
  full_name: string
  phone: string
  email: string | null
  side: 'bride' | 'groom' | 'both'
  category_id: string | null
  subcategory_id: string | null
}

type Props = {
  action: (prev: RsvpState, formData: FormData) => Promise<RsvpState>
  brideCategories: RelationshipCategory[]
  groomCategories: RelationshipCategory[]
  subcategories: RelationshipSubcategory[]
  existing: ExistingRsvp | null
}

function SubmitButton({ editing }: { editing: boolean }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full py-4 bg-rose-600 hover:bg-rose-700 text-white font-medium rounded-2xl transition-colors mt-2 disabled:opacity-60"
    >
      {pending ? 'Saving…' : editing ? 'Save my changes' : 'Confirm my attendance'}
    </button>
  )
}

export default function RsvpForm({ action, brideCategories, groomCategories, subcategories, existing }: Props) {
  const [state, formAction] = useFormState(action, { error: null })
  const messageRef = useRef<HTMLDivElement>(null)

  // On a phone the button is far below the message, so bring it into view
  useEffect(() => {
    if (state.error || state.saved) messageRef.current?.focus()
  }, [state])

  return (
    <>
      {state.error && (
        <div
          ref={messageRef}
          role="alert"
          tabIndex={-1}
          className="mb-5 p-3.5 bg-red-50 border border-red-100 rounded-xl text-sm text-red-600 scroll-mt-4 focus:outline-none"
        >
          {state.error}
        </div>
      )}
      {state.saved && (
        <div
          ref={messageRef}
          role="status"
          tabIndex={-1}
          className="mb-5 p-3.5 bg-emerald-50 border border-emerald-100 rounded-xl text-sm text-emerald-700 scroll-mt-4 focus:outline-none"
        >
          Your changes are saved. The couple will see them on their guest list.
        </div>
      )}

      <div className="bg-white rounded-3xl border border-rose-50 shadow-sm p-7">
        <form action={formAction} className="space-y-5">
          <div>
            <label htmlFor="full_name" className="block text-sm font-medium text-stone-700 mb-1">
              Full name <span className="text-red-500" aria-hidden="true">*</span>
            </label>
            <input
              id="full_name" name="full_name" type="text" required maxLength={120} autoComplete="name"
              defaultValue={existing?.full_name} placeholder="Emeka Obi" className="input"
            />
          </div>

          <PhoneInput defaultValue={existing?.phone} />

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-stone-700 mb-1">
              Email address <span className="text-red-500" aria-hidden="true">*</span>
            </label>
            <input
              id="email" name="email" type="email" required maxLength={254} autoComplete="email" inputMode="email"
              defaultValue={existing?.email ?? undefined} placeholder="emeka@example.com" className="input"
            />
          </div>

          <SideAndCategory
            brideCategories={brideCategories}
            groomCategories={groomCategories}
            subcategories={subcategories}
            initial={existing}
          />

          <Turnstile resetOn={state} />

          <SubmitButton editing={!!existing} />

          <p className="text-center text-xs leading-relaxed text-stone-500">
            Your details are shared with the couple to plan their day and send you wedding emails.{' '}
            <a href="/privacy" className="underline underline-offset-2">Privacy policy</a>
          </p>
        </form>
      </div>
    </>
  )
}
