// Sliding-window request limiter kept in memory. Each server instance keeps
// its own counts, so this is best effort: it stops scripted bursts (password
// guessing, RSVP / gift-claim / upload spam) without needing an extra service.
const buckets = new Map<string, number[]>()
let lastSweep = 0

export function rateLimited(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now()
  if (now - lastSweep > 60_000) {
    lastSweep = now
    buckets.forEach((hits, k) => {
      if (!hits.length || now - hits[hits.length - 1] > windowMs) buckets.delete(k)
    })
  }
  const hits = (buckets.get(key) ?? []).filter(t => now - t < windowMs)
  if (hits.length >= limit) { buckets.set(key, hits); return true }
  hits.push(now)
  buckets.set(key, hits)
  return false
}
