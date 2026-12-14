import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'
import { REMINDER_DAYS, daysUntil, giftReminderContent, buildGiftReminderEmail } from '@/lib/giftReminders'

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
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  const resend = new Resend(process.env.RESEND_API_KEY)

  const { data: weddings, error } = await sb.from('weddings')
    .select('id, user_id, slug, wedding_date, cover_image_url, dress_code')
    .eq('gift_reminders', true)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const report: { slug: string; days: number; sent: number; failed: number }[] = []

  for (const wedding of weddings ?? []) {
    const days = wedding.wedding_date ? daysUntil(wedding.wedding_date) : null
    if (days === null || !REMINDER_DAYS.includes(days)) continue

    const content = await giftReminderContent(wedding)
    if (!content.items.length && !content.accounts.length) continue

    const [guests, claims, receipts, sent] = await Promise.all([
      sb.from('guests').select('id, full_name, email, phone').eq('wedding_id', wedding.id).eq('is_removed', false),
      sb.from('gift_claims').select('guest_id, phone, registry_items!inner(wedding_id)').eq('registry_items.wedding_id', wedding.id),
      sb.from('cash_gift_receipts').select('phone').eq('wedding_id', wedding.id),
      sb.from('gift_reminder_sends').select('guest_id, guests!inner(wedding_id)').eq('days_before', days).eq('guests.wedding_id', wedding.id),
    ])
    const failure = guests.error ?? claims.error ?? receipts.error ?? sent.error
    if (failure) return NextResponse.json({ error: failure.message, report }, { status: 500 })

    // Leave out anyone who has already claimed or sent a gift
    const gaveIds = new Set((claims.data ?? []).map(c => c.guest_id).filter(Boolean))
    const gavePhones = new Set([...(claims.data ?? []), ...(receipts.data ?? [])].map(c => tail(c.phone)).filter(Boolean))
    const done = new Set((sent.data ?? []).map(s => s.guest_id))
    const due = (guests.data ?? []).filter(g =>
      g.email && !done.has(g.id) && !gaveIds.has(g.id) && !gavePhones.has(tail(g.phone)))

    const row = { slug: wedding.slug, days, sent: 0, failed: 0 }
    report.push(row)
    if (dryRun) { row.sent = due.length; continue }

    for (let i = 0; i < due.length; i += 100) {
      const batch = due.slice(i, i + 100)
      // Record first: a second run at the same moment then skips these guests
      const claimed = await sb.from('gift_reminder_sends')
        .upsert(batch.map(g => ({ guest_id: g.id, days_before: days })), { onConflict: 'guest_id,days_before', ignoreDuplicates: true })
        .select('guest_id')
      if (claimed.error) return NextResponse.json({ error: claimed.error.message, report }, { status: 500 })
      const mine = new Set((claimed.data ?? []).map(r => r.guest_id))
      const sending = batch.filter(g => mine.has(g.id))
      if (!sending.length) continue

      const { error: sendError } = await resend.batch.send(sending.map(g => ({
        from: 'NemiPlanner <hello@nemiplanner.xyz>',
        to: g.email as string,
        subject: `${days} days to go: a gift idea for ${content.brideName} & ${content.groomName}`,
        html: buildGiftReminderEmail({ ...content, daysToGo: days, guestName: g.full_name.trim().split(/\s+/)[0] }),
      })))
      if (sendError) {
        console.error('[Gift reminder] batch failed', wedding.slug, sendError)
        // Forget these so a re-run tries them again
        await sb.from('gift_reminder_sends').delete().eq('days_before', days).in('guest_id', sending.map(g => g.id))
        row.failed += sending.length
      } else {
        row.sent += sending.length
      }
      await new Promise(r => setTimeout(r, 600))
    }
  }

  return NextResponse.json({ dryRun, report })
}
