'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { KeyRound, AlertCircle } from 'lucide-react'

// Landing page for password-reset emails. The one-time token is only used
// when the person taps the button, so email apps that pre-open links to scan
// them can no longer use the token up before the user gets there.
export default function ConfirmResetPage({
  searchParams,
}: {
  searchParams: { token_hash?: string }
}) {
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle')
  const router = useRouter()
  const tokenHash = searchParams.token_hash

  async function handleContinue() {
    if (!tokenHash) return
    setStatus('loading')
    const supabase = createClient()
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' })
    if (error) { setStatus('error'); return }
    router.push('/auth/reset-password')
  }

  const bad = !tokenHash || status === 'error'

  return (
    <div className="min-h-screen bg-[#fdf8f4] flex items-center justify-center p-4">
      <div className="relative w-full max-w-md">
        <div className="text-center mb-8">
          <span className="text-2xl">💍</span>
          <h1 className="font-serif text-2xl text-stone-800 tracking-tight mt-1">NemiPlanner</h1>
        </div>
        <div className="bg-white rounded-3xl shadow-sm shadow-rose-100 border border-rose-50 p-8 sm:p-10 text-center">
          {bad ? (
            <>
              <div className="w-16 h-16 rounded-full bg-amber-50 border border-amber-100 flex items-center justify-center mx-auto mb-6">
                <AlertCircle className="w-8 h-8 text-amber-400" strokeWidth={1.5} />
              </div>
              <h2 className="font-serif text-2xl text-stone-800 mb-2">Link expired</h2>
              <p className="text-sm text-stone-400 leading-relaxed mb-8">
                This reset link has expired or was already used. Request a new one and use the latest email.
              </p>
              <a href="/auth/forgot-password" className="block w-full py-3.5 bg-rose-500 hover:bg-rose-600 text-white text-sm font-semibold rounded-xl transition-colors">
                Send a new link
              </a>
            </>
          ) : (
            <>
              <div className="w-16 h-16 rounded-full bg-rose-50 border border-rose-100 flex items-center justify-center mx-auto mb-6">
                <KeyRound className="w-8 h-8 text-rose-400" strokeWidth={1.5} />
              </div>
              <h2 className="font-serif text-2xl text-stone-800 mb-2">Reset your password</h2>
              <p className="text-sm text-stone-400 leading-relaxed mb-8">Tap below to choose a new password for your account.</p>
              <button
                onClick={handleContinue}
                disabled={status === 'loading'}
                className="block w-full py-3.5 bg-rose-500 hover:bg-rose-600 active:scale-[0.98] text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-60"
              >
                {status === 'loading' ? 'Checking…' : 'Set a new password'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
