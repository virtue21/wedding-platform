import { NextResponse } from 'next/server'

// Run per request, not at build time: otherwise a Paystack outage fails the
// whole deployment. The upstream answer is still cached for an hour.
export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const res = await fetch('https://api.paystack.co/bank?currency=NGN&perPage=100', {
      headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` },
      next: { revalidate: 3600 },
    })
    const json = await res.json()
    if (!json.status) return NextResponse.json({ banks: [] })
    // Return just id, name, code
    const banks = (json.data as { id: number; name: string; code: string }[]).map(b => ({
      id: b.id,
      name: b.name,
      code: b.code,
    }))
    return NextResponse.json({ banks })
  } catch (err) {
    console.error('[Paystack banks]', err)
    return NextResponse.json({ banks: [] }, { status: 502 })
  }
}
