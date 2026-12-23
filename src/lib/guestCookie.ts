import crypto from 'crypto'
import { cookies } from 'next/headers'

/**
 * Proof that this browser is the one that sent the RSVP. The value is
 * `<guest id>.<hmac>`, so knowing a guest's id is not enough to change or
 * cancel their reply. Server-side only.
 *
 * The older `nemi_guest_<wedding>` cookie is unsigned. It still decides
 * whether the home page greets someone, but never grants access.
 */
const name = (weddingId: string) => `nemi_rsvp_${weddingId}`

function sign(weddingId: string, guestId: string): string {
  return crypto
    .createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY!)
    .update(`guest-cookie:${weddingId}:${guestId}`)
    .digest('hex')
}

export function setGuestCookies(weddingId: string, guestId: string) {
  const base = { maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' as const, path: '/' }
  cookies().set(`nemi_guest_${weddingId}`, guestId, base)
  cookies().set(name(weddingId), `${guestId}.${sign(weddingId, guestId)}`, {
    ...base, httpOnly: true, secure: process.env.NODE_ENV === 'production',
  })
}

export function clearGuestCookies(weddingId: string) {
  cookies().delete(`nemi_guest_${weddingId}`)
  cookies().delete(name(weddingId))
}

/** The verified guest id for this wedding, or null. */
export function readGuestCookie(weddingId: string): string | null {
  const [guestId, sig] = (cookies().get(name(weddingId))?.value ?? '').split('.')
  if (!guestId || !sig) return null
  const expected = sign(weddingId, guestId)
  return sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
    ? guestId : null
}
