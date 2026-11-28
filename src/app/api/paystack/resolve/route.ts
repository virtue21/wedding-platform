import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// Only signed-in couples (adding their own payout account) may look up
// account names, and only a few times a minute.
const hits = new Map<string, number[]>()

export async function GET(req: NextRequest) {
  const account_number = req.nextUrl.searchParams.get('account_number')
  const bank_code = req.nextUrl.searchParams.get('bank_code')

  const { data: { user } } = await createClient().auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  if (!account_number || !bank_code || !/^\d{10}$/.test(account_number) || !/^[0-9A-Za-z-]{2,10}$/.test(bank_code)) {
    return NextResponse.json({ error: 'Invalid account number or bank' }, { status: 400 })
  }

  const now = Date.now()
  const recent = (hits.get(user.id) ?? []).filter(t => now - t < 60_000)
  if (recent.length >= 10) return NextResponse.json({ error: 'Too many lookups, try again in a minute' }, { status: 429 })
  hits.set(user.id, [...recent, now])

  const res = await fetch(
    `https://api.paystack.co/bank/resolve?account_number=${account_number}&bank_code=${bank_code}`,
    { headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` } }
  )
  const json = await res.json()

  if (!json.status) {
    return NextResponse.json({ error: json.message ?? 'Could not verify account' }, { status: 422 })
  }

  return NextResponse.json({ account_name: json.data.account_name as string })
}
