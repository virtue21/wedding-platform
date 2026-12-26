import crypto from 'crypto'

// Time-based one-time codes (RFC 6238), as shown by authenticator apps.
function base32(s: string): Buffer {
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let bits = ''
  for (const c of s.toUpperCase().replace(/[^A-Z2-7]/g, '')) bits += abc.indexOf(c).toString(2).padStart(5, '0')
  return Buffer.from((bits.match(/.{8}/g) ?? []).map(b => parseInt(b, 2)))
}

export function totpAt(secret: string, time: number): string {
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(Math.floor(time / 30_000)))
  const h = crypto.createHmac('sha1', base32(secret)).update(counter).digest()
  const n = h.readUInt32BE(h[h.length - 1] & 15) & 0x7fffffff
  return String(n % 1_000_000).padStart(6, '0')
}

/** Accepts the current code and its neighbours, for clocks that drift. */
export function validTotp(secret: string, code: string, now = Date.now()): boolean {
  return [-1, 0, 1].some(step => {
    const want = totpAt(secret, now + step * 30_000)
    return code.length === 6 && crypto.timingSafeEqual(Buffer.from(want), Buffer.from(code))
  })
}
