'use server'

import { parsePhoneNumberFromString } from 'libphonenumber-js/max'

import { redirect } from 'next/navigation'
import { headers } from 'next/headers'

function requestOrigin(): string | null {
  const h = headers()
  const host = h.get('x-forwarded-host') ?? h.get('host')
  if (!host) return null
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')
  return `${proto}://${host}`
}
import { cookies } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/admin'
import type { WeddingRow, GuestRow } from '@/lib/supabase/database.types'
import { sendInvitationEmail } from '@/lib/email/sendInvitation'
import { getWeddingEntitlements } from '@/lib/subscription'
import { getRsvpClosedReason } from '@/lib/rsvpStatus'
import { getCoupleNames } from '@/lib/coupleNames'

export async function submitRsvp(slug: string, formData: FormData) {
  // Guests aren't signed in and RLS (rightly) won't let the public read the
  // guests table, which also blocks insert…returning and the duplicate checks.
  // So this action uses the service role; every query below is scoped to the
  // one wedding looked up by slug.
  const supabase = createAdminClient()

  const { data: wedding } = await supabase
    .from('weddings')
    .select('id, user_id, venue_name, venue_address, venue_lat, venue_lng, wedding_date, cover_image_url, dress_code, rsvp_enabled, rsvp_limit, rsvp_deadline')
    .eq('slug', slug)
    .single() as { data: Pick<WeddingRow, 'id' | 'user_id' | 'venue_name' | 'venue_address' | 'venue_lat' | 'venue_lng' | 'wedding_date' | 'cover_image_url' | 'dress_code' | 'rsvp_enabled' | 'rsvp_limit' | 'rsvp_deadline'> | null }

  if (!wedding) redirect(`/${slug}`)

  // RSVPs require the couple to have an active subscription
  const { subActive, guestCap } = await getWeddingEntitlements(wedding.id)
  if (!subActive || wedding.rsvp_enabled === false) {
    redirect(`/${slug}`)
  }

  // Checked again here: the form may have been open since before RSVP closed.
  // The RSVP page shows the closed message itself.
  if (await getRsvpClosedReason(wedding, guestCap)) {
    redirect(`/${slug}/rsvp`)
  }

  const { brideName, groomName } = await getCoupleNames(wedding.user_id)

  const rawPhone = ((formData.get('phone') as string) || '').trim()
  // Check the number has the right length for its country (a Nigerian
  // number is +234 followed by exactly 10 digits) and store it in one
  // standard form, so "+234 0801…" and "+234 801…" count as the same guest.
  const parsedPhone = parsePhoneNumberFromString(rawPhone)
  const ngWrongLength = parsedPhone?.countryCallingCode === '234' && parsedPhone.nationalNumber.length !== 10
  if (!parsedPhone || !parsedPhone.isValid() || ngWrongLength) {
    redirect(`/${slug}/rsvp?error=${encodeURIComponent('Please enter a valid phone number. Nigerian numbers have 10 digits after +234 (e.g. +234 801 234 5678).')}`)
  }
  const phone = parsedPhone.number
  const email = ((formData.get('email') as string) || '').trim().toLowerCase() || null
  if (email && email.length > 254) redirect(`/${slug}/rsvp?error=${encodeURIComponent('That email address is too long.')}`)
  if (!email) redirect(`/${slug}/rsvp?error=${encodeURIComponent('Please enter your email address.')}`)

  // ── Duplicate phone check ──────────────────────────────────────
  const { data: dupPhone } = await supabase
    .from('guests')
    .select('id')
    .eq('wedding_id', wedding.id)
    .eq('phone', phone)
    .eq('is_removed', false)
    .single() as { data: Pick<GuestRow, 'id'> | null }

  if (dupPhone) {
    redirect(`/${slug}/rsvp?error=${encodeURIComponent('This phone number or email has already been used to RSVP for this wedding. If that wasn’t you, please contact the couple.')}`)
  }

  // ── Duplicate email check (only if email provided) ─────────────
  if (email) {
    const { data: dupEmail } = await supabase
      .from('guests')
      .select('id')
      .eq('wedding_id', wedding.id)
      .eq('email', email)
      .eq('is_removed', false)
      .single() as { data: Pick<GuestRow, 'id'> | null }

    if (dupEmail) {
      redirect(`/${slug}/rsvp?error=${encodeURIComponent('This phone number or email has already been used to RSVP for this wedding. If that wasn’t you, please contact the couple.')}`)
    }
  }

  const full_name = ((formData.get('full_name') as string) ?? '').trim()
  if (!full_name || full_name.length > 120) redirect(`/${slug}/rsvp?error=${encodeURIComponent('Please enter your full name (up to 120 characters).')}`)
  const side = formData.get('side') as 'bride' | 'groom' | 'both'
  const category_id = formData.get('category_id') as string
  const subcategory_id = (formData.get('subcategory_id') as string | null) || null

  // The category (and sub-category) must belong to this wedding.
  const { data: cat } = await supabase.from('relationship_categories')
    .select('id').eq('id', category_id).eq('wedding_id', wedding.id).maybeSingle()
  if (!cat) redirect(`/${slug}/rsvp?error=${encodeURIComponent('Please choose how you know the couple.')}`)
  if (subcategory_id) {
    const { data: sub } = await supabase.from('relationship_subcategories')
      .select('id').eq('id', subcategory_id).eq('category_id', category_id).maybeSingle()
    if (!sub) redirect(`/${slug}/rsvp?error=${encodeURIComponent('Please choose how you know the couple.')}`)
  }

  // ── Auto-assign table based on category ───────────────────────
  // Find a table linked to this category that still has capacity
  const { data: matchingTable } = await supabase
    .from('seat_tables')
    .select('id, capacity')
    .eq('wedding_id', wedding.id)
    .eq('category_id', category_id)
    .single()

  let table_id: string | null = null
  if (matchingTable) {
    // Count current guests at this table
    const { count } = await supabase
      .from('guests')
      .select('id', { count: 'exact', head: true })
      .eq('table_id', matchingTable.id)
      .eq('is_removed', false)

    if ((count ?? 0) < matchingTable.capacity) {
      table_id = matchingTable.id
    }
  }

  const { data: guest, error } = await supabase
    .from('guests')
    .insert({ wedding_id: wedding.id, full_name, phone, email, side, category_id, subcategory_id, table_id })
    .select('id')
    .single() as { data: Pick<GuestRow, 'id'> | null; error: unknown }

  if (error || !guest) {
    console.error('[RSVP insert failed]', error)
    // Outside production, show the real cause so failures can be diagnosed.
    const detail = process.env.VERCEL_ENV !== 'production' && error
      ? ` (${(error as { message?: string }).message ?? 'unknown'})` : ''
    redirect(`/${slug}/rsvp?error=${encodeURIComponent('Something went wrong. Please try again.' + detail)}`)
  }

  // ── Send invitation email if guest provided their email ────────
  if (email) {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://nemiplanner.xyz'
    const { data: locs } = await supabase
      .from('wedding_locations')
      .select('label, time_label, venue_name, venue_address, venue_lat, venue_lng')
      .eq('wedding_id', wedding.id)
      .order('sort_order')
    await sendInvitationEmail({
      guestEmail:    email,
      guestName:     full_name,
      brideName,
      groomName,
      weddingDate:   wedding.wedding_date,
      venueName:     wedding.venue_name,
      venueAddress:  wedding.venue_address,
      venueLat:      wedding.venue_lat,
      venueLng:      wedding.venue_lng,
      coverImageUrl: wedding.cover_image_url,
      weddingId:     wedding.id,
      calendarUrl:   `${appUrl}/api/calendar/${wedding.id}`,
      dressCode:     wedding.dress_code,
      guestPageUrl:  `${appUrl}/${slug}`,
      // Load the artwork from the site that sent the email (uat or live)
      assetBaseUrl:  requestOrigin() ?? appUrl,
      locations:     (locs ?? []).map(l => ({
        label: l.label, time: l.time_label, name: l.venue_name,
        address: l.venue_address, lat: l.venue_lat, lng: l.venue_lng,
      })),
    })
  }

  // Remember this guest so the invite page can greet them on a later visit
  // rather than asking them to RSVP again.
  cookies().set(`nemi_guest_${wedding.id}`, guest.id, {
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
    path: '/',
  })

  // Home reads the guest cookie set above and shows the confirmed state
  // (green banner, "Change your response") — no separate thank-you page.
  // ?rsvp=1 fires the completion analytics event exactly once, on this
  // visit only — the cookie alone can't tell "just confirmed" apart from
  // "returning to check".
  redirect(`/${slug}?rsvp=1`)
}
