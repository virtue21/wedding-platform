'use client'

import { useRef } from 'react'
import { signUp } from '../actions'
import { track } from '@/lib/mixpanel'
import PasswordInput from '@/components/PasswordInput'

export default function SignupForm() {
  const startedRef = useRef(false)

  function handleFocus() {
    if (!startedRef.current) {
      startedRef.current = true
      track('signup_started')
    }
  }

  // Couples' names are personal data and stay out of analytics
  function handleSubmit() {
    track('signup_completed')
  }

  return (
    <form action={signUp} onSubmit={handleSubmit} onFocus={handleFocus} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-stone-500 mb-1.5 uppercase tracking-wide">
            Bride&apos;s name
          </label>
          <input name="bride_name" type="text" required placeholder="Ada" className="input" />
        </div>
        <div>
          <label className="block text-xs font-medium text-stone-500 mb-1.5 uppercase tracking-wide">
            Groom&apos;s name
          </label>
          <input name="groom_name" type="text" required placeholder="Chike" className="input" />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-stone-500 mb-1.5 uppercase tracking-wide">
          Email address
        </label>
        <input name="email" type="email" required placeholder="ada@example.com" className="input" />
      </div>

      <div>
        <label className="block text-xs font-medium text-stone-500 mb-1.5 uppercase tracking-wide">
          Password
        </label>
        <PasswordInput name="password" required minLength={8} placeholder="At least 8 characters" autoComplete="new-password" />
      </div>

      <button type="submit" className="w-full py-3.5 bg-rose-500 hover:bg-rose-600 text-white text-sm font-semibold rounded-xl transition-colors mt-2 shadow-lg shadow-rose-200">
        Create account →
      </button>
    </form>
  )
}
