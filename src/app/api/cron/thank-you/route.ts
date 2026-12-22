import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'
import { getWeddingEntitlements } from '@/lib/subscription'
import { DAILY_LIMIT, daysUntil, lagosDayStart } from '@/lib/giftReminders'
import { THANK_YOU_WINDOW_DAYS, thankYouContent, buildThankYouEmail } from '@/lib/thankYou'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// Run daily by Vercel Cron (see vercel.json). Add ?dryRun=1 to count without sending.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const dryRun = new URL(request.url).searchParams.has('dryRun')
  // Never reuse a cached answer: Next can cache fetch GETs
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
  })
  const resend = new Resend(process.env.RESEND_API_KEY)

  const { data: weddings, error } = await sb.from('weddings')
    .select('id, user_id, slug, wedding_date, cover_image_url, dress_code')
    .eq('thank_you_emails', true)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Resend's free plan counts every email, so share the day's allowance with gift reminders
  const since = lagosDayStart()
  const [thanks, reminders] = await Promise.all([
    sb.from('thank_you_sends').select('guest_id', { count: 'exact', head: true }).gte('sent_at', since),
    sb.from('gift_reminder_sends').select('guest_id', { count: 'exact', head: true }).gte('sent_at', since),
  ])
  if (thanks.error || reminders.error) return NextResponse.json({ error: (thanks.error ?? reminders.error)!.message }, { status: 500 })
  let allowance = Math.max(0, DAILY_LIMIT - (thanks.count ?? 0) - (reminders.count ?? 0))
  console.log('[Thank you] allowance', { limit: DAILY_LIMIT, thanksToday: thanks.count, remindersToday: reminders.count, allowance, dryRun })

  const report: { slug: string; daysAfter: number; sent: number; failed: number; waiting: number }[] = []

  const due = (weddings ?? [])
    .map(w => ({ ...w, daysAfter: w.wedding_date ? -daysUntil(w.wedding_date) : -1 }))
    .filter(w => w.daysAfter >= 1 && w.daysAfter <= THANK_YOU_WINDOW_DAYS)
    .sort((a, b) => a.daysAfter - b.daysAfter)

  for (const wedding of due) {
    // Only weddings on a plan that includes thank-you emails
    if (!(await getWeddingEntitlements(wedding.id)).hasThankYouEmails) continue
    const content = await thankYouContent(wedding)

    const [guests, sent] = await Promise.all([
      // Earliest RSVPs first
      sb.from('guests').select('id, full_name, email').eq('wedding_id', wedding.id).eq('is_removed', false)
        .order('rsvp_date', { ascending: true }).order('id'),
      sb.from('thank_you_sends').select('guest_id, guests!inner(wedding_id)').eq('guests.wedding_id', wedding.id),
    ])
    const failure = guests.error ?? sent.error
    if (failure) return NextResponse.json({ error: failure.message, report }, { status: 500 })

    const done = new Set((sent.data ?? []).map(r => r.guest_id))
    const waiting = (guests.data ?? []).filter(g => g.email && !done.has(g.id))
    const batchNow = waiting.slice(0, allowance)
    allowance -= batchNow.length
    console.log('[Thank you] plan', { slug: wedding.slug, daysAfter: wedding.daysAfter, waiting: waiting.length, due: batchNow.length })

    const row = { slug: wedding.slug, daysAfter: wedding.daysAfter, sent: 0, failed: 0, waiting: waiting.length - batchNow.length }
    report.push(row)
    if (dryRun) { row.sent = batchNow.length; continue }

    for (let i = 0; i < batchNow.length; i += 100) {
      const batch = batchNow.slice(i, i + 100)
      // Record first: a second run at the same moment then skips these guests
      const claimed = await sb.from('thank_you_sends')
        .upsert(batch.map(g => ({ guest_id: g.id })), { onConflict: 'guest_id', ignoreDuplicates: true })
        .select('guest_id')
      if (claimed.error) return NextResponse.json({ error: claimed.error.message, report }, { status: 500 })
      const mine = new Set((claimed.data ?? []).map(r => r.guest_id))
      const sending = batch.filter(g => mine.has(g.id))
      if (!sending.length) continue

      const { error: sendError } = await resend.batch.send(sending.map(g => ({
        from: 'NemiPlanner <hello@nemiplanner.xyz>',
        to: g.email as string,
        subject: `Thank you from ${content.brideName} & ${content.groomName}`,
        html: buildThankYouEmail({ ...content, guestName: g.full_name.trim().split(/\s+/)[0] }),
      })))
      if (sendError) {
        console.error('[Thank you] batch failed', wedding.slug, sendError)
        // Forget these so a re-run tries them again
        await sb.from('thank_you_sends').delete().in('guest_id', sending.map(g => g.id))
        row.failed += sending.length
      } else {
        row.sent += sending.length
      }
      await new Promise(r => setTimeout(r, 600))
    }
  }

  return NextResponse.json({ dryRun, report })
}
