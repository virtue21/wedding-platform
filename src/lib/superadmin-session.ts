/**
 * Superadmin session helpers.
 * The cookie holds `<expiry>.<hmac>` — an HMAC-SHA256 of the expiry time
 * keyed with SUPERADMIN_SESSION_SECRET. The secret itself never leaves the
 * server, and tokens expire on their own. Uses Web Crypto so it also runs
 * in middleware (edge runtime).
 */

export const SUPERADMIN_COOKIE = 'sa_session'
export const SUPERADMIN_COOKIE_MAX_AGE = 60 * 60 * 8 // 8 hours

function getSessionSecret(): string {
  const s = process.env.SUPERADMIN_SESSION_SECRET
  if (!s) throw new Error('SUPERADMIN_SESSION_SECRET is not set')
  return s
}

async function sign(payload: string): Promise<string> {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', enc.encode(getSessionSecret()), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload))
  return Array.from(new Uint8Array(sig), b => b.toString(16).padStart(2, '0')).join('')
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export async function createSessionToken(): Promise<string> {
  const exp = String(Date.now() + SUPERADMIN_COOKIE_MAX_AGE * 1000)
  return `${exp}.${await sign(exp)}`
}

export async function isValidSession(cookieValue: string | undefined): Promise<boolean> {
  if (!cookieValue) return false
  const [exp, sig] = cookieValue.split('.')
  if (!exp || !sig || !/^\d+$/.test(exp) || Number(exp) < Date.now()) return false
  try {
    return safeEqual(sig, await sign(exp))
  } catch {
    return false
  }
}

/** Password accepted, one-time code still to come. Valid for five minutes. */
export async function createPendingToken(): Promise<string> {
  const exp = String(Date.now() + 5 * 60 * 1000)
  return `${exp}.${await sign(`pending:${exp}`)}`
}

export async function isValidPending(cookieValue: string | undefined): Promise<boolean> {
  const [exp, sig] = (cookieValue ?? '').split('.')
  if (!exp || !sig || !/^\d+$/.test(exp) || Number(exp) < Date.now()) return false
  return safeEqual(sig, await sign(`pending:${exp}`))
}
