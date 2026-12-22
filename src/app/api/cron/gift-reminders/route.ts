import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'
import { getWeddingEntitlements } from '@/lib/subscription'
import { FIRST_DAY, SECOND_DAY, DAILY_LIMIT, daysUntil, lagosDayStart, giftReminderContent, buildGiftReminderEmail } from '@/lib/giftReminders'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// Last 10 digits, so +234801… and 0801… match
const tail = (phone: string | null) => (phone ?? '').replace(/\D/g, '').slice(-10)

// Run daily by Vercel Cron (see vercel.json). Add ?dryRun=1 to count without sending.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const dryRun = new URL(request.url).searchParams.has('dryRun')
  // Never reuse a cached answer: Next can cache fetch GETs, which made the job
  // see an old, empty list of reminders already sent and retry the same guests.
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
  })
  const resend = new Resend(process.env.RESEND_API_KEY)

  const { data: weddings, error } = await sb.from('weddings')
    .select('id, user_id, slug, wedding_date, cover_image_url, dress_code')
    .eq('gift_reminders', true)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // The allowance is per day, so count what earlier runs today already used
  const used = await sb.from('gift_reminder_sends')
    .select('guest_id', { count: 'exact', head: true })
    .gte('sent_at', lagosDayStart())
  if (used.error) return NextResponse.json({ error: used.error.message }, { status: 500 })
  let allowance = Math.max(0, DAILY_LIMIT - (used.count ?? 0))
  console.log('[Gift reminder] allowance', { limit: DAILY_LIMIT, usedToday: used.count, since: lagosDayStart(), allowance, dryRun })

  const report: { slug: string; days: number; sent: number; failed: number; waiting: number }[] = []

  // Nearest wedding first
  const upcoming = (weddings ?? [])
    .map(w => ({ ...w, days: w.wedding_date ? daysUntil(w.wedding_date) : -1 }))
    .filter(w => w.days >= 1 && w.days <= FIRST_DAY)
    .sort((a, b) => a.days - b.days)

  for (const wedding of upcoming) {
    const days = wedding.days
    // Only weddings on a plan that includes gift reminders
    if (!(await getWeddingEntitlements(wedding.id)).hasGiftReminders) continue

    const content = await giftReminderContent(wedding)
    if (!content.items.length && !content.accounts.length) continue

    const [guests, claims, receipts, sent] = await Promise.all([
      // Earliest RSVPs first
      sb.from('guests').select('id, full_name, email, phone').eq('wedding_id', wedding.id).eq('is_removed', false)
        .order('rsvp_date', { ascending: true }).order('id'),
      sb.from('gift_claims').select('guest_id, phone, registry_items!inner(wedding_id)').eq('registry_items.wedding_id', wedding.id),
      sb.from('cash_gift_receipts').select('phone').eq('wedding_id', wedding.id),
      sb.from('gift_reminder_sends').select('guest_id, days_before, sent_at, guests!inner(wedding_id)').eq('guests.wedding_id', wedding.id),
    ])
    const failure = guests.error ?? claims.error ?? receipts.error ?? sent.error
    if (failure) return NextResponse.json({ error: failure.message, report }, { status: 500 })

    // Leave out anyone who has already claimed or sent a gift
    const gaveIds = new Set((claims.data ?? []).map(c => c.guest_id).filter(Boolean))
    const gavePhones = new Set([...(claims.data ?? []), ...(receipts.data ?? [])].map(c => tail(c.phone)).filter(Boolean))
    const eligible = (guests.data ?? []).filter(g =>
      g.email && !gaveIds.has(g.id) && !gavePhones.has(tail(g.phone)))

    // Everyone gets a first reminder, spread over the days left. A second one
    // goes only when the whole list fits inside a single day's allowance.
    const reminded = new Set((sent.data ?? []).map(r => r.guest_id))
    let slot = FIRST_DAY
    let waiting = eligible.filter(g => !reminded.has(g.id))
    if (!waiting.length && days <= SECOND_DAY && eligible.length <= DAILY_LIMIT) {
      slot = SECOND_DAY
      const had = new Set((sent.data ?? [])
        .filter(r => r.days_before === SECOND_DAY || r.sent_at >= lagosDayStart())
        .map(r => r.guest_id))
      waiting = eligible.filter(g => !had.has(g.id))
    }
    const due = waiting.slice(0, allowance)
    console.log('[Gift reminder] plan', { slug: wedding.slug, eligible: eligible.length, reminded: reminded.size, waiting: waiting.length, due: due.length, slot })
    allowance -= due.length

    const row = { slug: wedding.slug, days, sent: 0, failed: 0, waiting: waiting.length - due.length }
    report.push(row)
    if (dryRun) { row.sent = due.length; continue }

    for (let i = 0; i < due.length; i += 100) {
      const batch = due.slice(i, i + 100)
      // Record first: a second run at the same moment then skips these guests
      const claimed = await sb.from('gift_reminder_sends')
        .upsert(batch.map(g => ({ guest_id: g.id, days_before: slot })), { onConflict: 'guest_id,days_before', ignoreDuplicates: true })
        .select('guest_id')
      if (claimed.error) return NextResponse.json({ error: claimed.error.message, report }, { status: 500 })
      const mine = new Set((claimed.data ?? []).map(r => r.guest_id))
      const sending = batch.filter(g => mine.has(g.id))
      if (!sending.length) continue

      const { error: sendError } = await resend.batch.send(sending.map(g => ({
        from: 'NemiPlanner <hello@nemiplanner.xyz>',
        to: g.email as string,
        subject: `${days === 1 ? '1 day' : `${days} days`} to go: a gift idea for ${content.brideName} & ${content.groomName}`,
        html: buildGiftReminderEmail({ ...content, daysToGo: days, guestName: g.full_name.trim().split(/\s+/)[0] }),
      })))
      if (sendError) {
        console.error('[Gift reminder] batch failed', wedding.slug, sendError)
        // Forget these so a re-run tries them again
        await sb.from('gift_reminder_sends').delete().eq('days_before', slot).in('guest_id', sending.map(g => g.id))
        row.failed += sending.length
      } else {
        row.sent += sending.length
      }
      await new Promise(r => setTimeout(r, 600))
    }
  }

  return NextResponse.json({ dryRun, report })
}
