'use client'

import Script from 'next/script'
import { useEffect } from 'react'

const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY

/** Put inside a <form>. Pass the form state so a used token gets replaced. */
export default function Turnstile({ resetOn }: { resetOn?: unknown }) {
  useEffect(() => {
    ;(window as unknown as { turnstile?: { reset: () => void } }).turnstile?.reset()
  }, [resetOn])

  if (!siteKey) return null
  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="afterInteractive" />
      <div className="cf-turnstile" data-sitekey={siteKey} data-size="flexible" />
    </>
  )
}
