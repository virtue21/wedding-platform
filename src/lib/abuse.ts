import { headers } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/admin'

export const TOO_MANY = 'Too many attempts. Please wait a while and try again.'

export function clientIp(): string {
  const h = headers()
  return h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown'
}

/**
 * Counts an attempt in the database, so the limit holds across server
 * instances. Lets the request through if the counter itself is unavailable.
 */
export async function withinLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .rpc('hit_rate_limit' as never, { p_key: key, p_limit: limit, p_window_seconds: windowSeconds } as never)
  if (error) {
    console.error('[rate limit]', error.message)
    return true
  }
  return data !== false
}

/** Names are copied into emails, so they mustn't carry links. */
export const hasLink = (v: string) =>
  /(:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|ng|xyz|io|co|ly|me|link|top|info|ru)\b)/i.test(v)

/** Cloudflare Turnstile. Off until both keys are set. */
export async function passedCaptcha(token: FormDataEntryValue | null): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret || !process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) return true
  if (typeof token !== 'string' || !token) return false
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: new URLSearchParams({ secret, response: token, remoteip: clientIp() }),
      cache: 'no-store',
    })
    return (await res.json()).success === true
  } catch (err) {
    console.error('[turnstile]', err)
    return true // an outage at Cloudflare shouldn't stop guests replying
  }
}
