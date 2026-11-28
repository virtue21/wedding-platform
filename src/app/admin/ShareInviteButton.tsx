'use client'

import { useState } from 'react'
import { Check, Link2, Share2 } from 'lucide-react'

// Compact invite-link control that sits beside the page title. On phones it
// opens the share sheet (WhatsApp, etc.); elsewhere it copies the link.
export default function ShareInviteButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try { await navigator.clipboard.writeText(url) } catch { return }
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  async function share() {
    const touch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
    if (touch && navigator.share) {
      try { await navigator.share({ title: 'Our wedding', text: 'You’re invited! RSVP here:', url }); return } catch { /* cancelled */ return }
    }
    copy()
  }

  return (
    <div className="flex items-center gap-1.5 shrink-0">
      <button
        type="button"
        onClick={copy}
        aria-label="Copy invite link"
        className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-100 bg-white text-stone-600 hover:border-rose-200 text-xs sm:text-sm font-medium transition-colors"
      >
        {copied ? <Check size={14} className="text-emerald-500" /> : <Link2 size={14} />}
        {copied ? 'Copied' : 'Copy link'}
      </button>
      <button
        type="button"
        onClick={share}
        aria-label="Share invite link"
        className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-500 hover:bg-rose-600 text-white text-xs sm:text-sm font-medium transition-colors"
      >
        <Share2 size={14} />
        Share
      </button>
    </div>
  )
}
