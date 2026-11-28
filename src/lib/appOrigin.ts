// Origins Paystack may send a payer back to. Never trust the request's Host
// header on its own: only an origin on this list is used, anything else
// falls back to production.
const PROD = 'https://nemiplanner.xyz'

function allowed(): Set<string> {
  const list = [PROD, 'https://www.nemiplanner.xyz']
  for (const v of [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL]) {
    if (v) list.push(`https://${v}`)
  }
  for (const v of (process.env.ALLOWED_ORIGINS ?? '').split(',')) {
    if (v.trim()) list.push(v.trim().replace(/\/$/, ''))
  }
  return new Set(list)
}

export function trustedOrigin(requestOrigin: string): string {
  const isLocal = requestOrigin.includes('localhost') || requestOrigin.includes('127.0.0.1')
  if (isLocal) return process.env.PAYSTACK_CALLBACK_BASE_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? PROD
  return allowed().has(requestOrigin) ? requestOrigin : PROD
}
