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
import { createAdminClient } from '@/lib/supabase/admin'
import type { WeddingRow, GuestRow } from '@/lib/supabase/database.types'
import { sendInvitationEmail } from '@/lib/email/sendInvitation'
import { getWeddingEntitlements } from '@/lib/subscription'
import { getRsvpClosedReason } from '@/lib/rsvpStatus'
import { getCoupleNames } from '@/lib/coupleNames'
import { clearGuestCookies, readGuestCookie, setGuestCookies } from '@/lib/guestCookie'
import { TOO_MANY, clientIp, hasLink, passedCaptcha, withinLimit } from '@/lib/abuse'

export type RsvpState = { error: string | null; saved?: boolean }

// A uuid that matches nobody, so .neq() excludes no one for a new guest
const NO_GUEST = '00000000-0000-0000-0000-000000000000'

/** The live RSVP this browser sent, proven by its signed cookie. */
async function findOwnRsvp(supabase: ReturnType<typeof createAdminClient>, weddingId: string) {
  const id = readGuestCookie(weddingId)
  if (!id) return null
  const { data } = await supabase.from('guests')
    .select('id, category_id, subcategory_id, table_id')
    .eq('id', id).eq('wedding_id', weddingId).eq('is_removed', false).maybeSingle()
  return data
}

/** "I can't make it any more": takes the guest off the list and frees the seat. */
export async function cancelRsvp(slug: string) {
  const supabase = createAdminClient()
  const { data: wedding } = await supabase.from('weddings').select('id').eq('slug', slug).maybeSingle()
  if (!wedding) redirect(`/${slug}`)
  const own = await findOwnRsvp(supabase, wedding.id)
  if (own) {
    const { error } = await supabase.from('guests')
      .update({ is_removed: true, table_id: null, cancelled_by_guest: true } as never).eq('id', own.id).eq('wedding_id', wedding.id)
    if (error) {
      console.error('[RSVP cancel failed]', error)
      redirect(`/${slug}/rsvp?cancelfailed=1`)
    }
    clearGuestCookies(wedding.id)
  }
  redirect(`/${slug}/rsvp?cancelled=1`)
}

// Problems are returned, not redirected to: a redirect reloads the page and
// wipes everything the guest has typed.
export async function submitRsvp(slug: string, _prev: RsvpState, formData: FormData): Promise<RsvpState> {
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
  const closed = await getRsvpClosedReason(wedding, guestCap)
  // A guest changing their own reply already has a place, so a full list
  // doesn't shut them out. A passed deadline does.
  const existing = await findOwnRsvp(supabase, wedding.id)
  if (closed === 'deadline' || (closed === 'full' && !existing)) {
    redirect(`/${slug}/rsvp`)
  }

  // Generous per address: many phones share one on mobile data or venue wifi
  if (!(await withinLimit(`rsvp:${wedding.id}:${clientIp()}`, 30, 3600))) return { error: TOO_MANY }
  if (!(await passedCaptcha(formData.get('cf-turnstile-response')))) {
    return { error: 'Please complete the “I’m human” check and try again.' }
  }

  const { brideName, groomName } = await getCoupleNames(wedding.user_id)

  const rawPhone = ((formData.get('phone') as string) || '').trim()
  // Check the number has the right length for its country (a Nigerian
  // number is +234 followed by exactly 10 digits) and store it in one
  // standard form, so "+234 0801…" and "+234 801…" count as the same guest.
  const parsedPhone = parsePhoneNumberFromString(rawPhone)
  const ngWrongLength = parsedPhone?.countryCallingCode === '234' && parsedPhone.nationalNumber.length !== 10
  if (!parsedPhone || !parsedPhone.isValid() || ngWrongLength) {
    return { error: 'Please enter a valid phone number. Nigerian numbers have 10 digits after +234 (e.g. +234 801 234 5678).' }
  }
  const phone = parsedPhone.number
  const email = ((formData.get('email') as string) || '').trim().toLowerCase() || null
  if (email && email.length > 254) return { error: 'That email address is too long.' }
  if (!email) return { error: 'Please enter your email address.' }

  // Guests the couple removed can't add themselves back
  if (!existing) {
    const { data: blocked } = await supabase.from('guests').select('id')
      .eq('wedding_id', wedding.id).eq('phone', phone)
      .eq('is_removed', true).eq('cancelled_by_guest' as never, false as never).limit(1)
    if (blocked?.length) return { error: 'We can’t accept this reply online. Please contact the couple.' }
  }

  // ── Duplicate phone check ──────────────────────────────────────
  const { data: dupPhone } = await supabase
    .from('guests')
    .select('id')
    .eq('wedding_id', wedding.id)
    .eq('phone', phone)
    .eq('is_removed', false)
    .neq('id', existing?.id ?? NO_GUEST)
    .limit(1)
    .maybeSingle() as { data: Pick<GuestRow, 'id'> | null }

  if (dupPhone) {
    return { error: 'This phone number or email has already been used to RSVP for this wedding. If that wasn’t you, please contact the couple.' }
  }

  // ── Duplicate email check (only if email provided) ─────────────
  if (email) {
    const { data: dupEmail } = await supabase
      .from('guests')
      .select('id')
      .eq('wedding_id', wedding.id)
      .eq('email', email)
      .eq('is_removed', false)
      .neq('id', existing?.id ?? NO_GUEST)
      .limit(1)
      .maybeSingle() as { data: Pick<GuestRow, 'id'> | null }

    if (dupEmail) {
      return { error: 'This phone number or email has already been used to RSVP for this wedding. If that wasn’t you, please contact the couple.' }
    }
  }

  const full_name = ((formData.get('full_name') as string) ?? '').trim()
  if (!full_name || full_name.length > 120) return { error: 'Please enter your full name (up to 120 characters).' }
  if (hasLink(full_name)) return { error: 'Please enter your name without web addresses.' }
  const side = formData.get('side') as 'bride' | 'groom' | 'both'
  if (!['bride', 'groom', 'both'].includes(side)) return { error: 'Please choose who you know: bride, groom or both.' }
  const category_id = formData.get('category_id') as string
  const subcategory_id = (formData.get('subcategory_id') as string | null) || null

  // The category (and sub-category) must belong to this wedding.
  const { data: cat } = await supabase.from('relationship_categories')
    .select('id').eq('id', category_id).eq('wedding_id', wedding.id).maybeSingle()
  if (!cat) return { error: 'Please choose how you know the couple.' }
  if (subcategory_id) {
    const { data: sub } = await supabase.from('relationship_subcategories')
      .select('id').eq('id', subcategory_id).eq('category_id', category_id).maybeSingle()
    if (!sub) return { error: 'Please choose how you know the couple.' }
  }

  // ── Auto-assign table based on category ───────────────────────
  // First table for this category with a free seat. A guest who is only
  // correcting their details keeps the seat the couple gave them.
  let table_id: string | null = existing?.table_id ?? null
  if (!existing || existing.category_id !== category_id || existing.subcategory_id !== subcategory_id) {
    table_id = null
    const { data: tables } = await supabase
      .from('seat_tables')
      .select('id, capacity, subcategory_id')
      .eq('wedding_id', wedding.id)
      .eq('category_id', category_id)
      .order('sort_order')
    for (const table of tables ?? []) {
      // A table set aside for one sub-category is only for those guests
      if (table.subcategory_id && table.subcategory_id !== subcategory_id) continue
      const { count } = await supabase
        .from('guests')
        .select('id', { count: 'exact', head: true })
        .eq('table_id', table.id)
        .eq('is_removed', false)
      if ((count ?? 0) < table.capacity) { table_id = table.id; break }
    }
  }

  if (existing) {
    const { error: updateError } = await supabase
      .from('guests')
      .update({ full_name, phone, email, side, category_id, subcategory_id, table_id })
      .eq('id', existing.id)
      .eq('wedding_id', wedding.id)
    if (updateError) {
      console.error('[RSVP update failed]', updateError)
      return { error: 'Your changes were not saved. Please try again.' }
    }
    // Not a redirect: Next ignores one that only changes this page's query
    return { error: null, saved: true }
  }

  // Each new reply sends an email, so cap them per address and per wedding
  if (!(await withinLimit(`rsvp-email:${email}`, 5, 86400)) || !(await withinLimit(`rsvp-wedding:${wedding.id}`, 400, 86400))) {
    return { error: TOO_MANY }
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
    return { error: 'Something went wrong. Please try again.' + detail }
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
  setGuestCookies(wedding.id, guest.id)

  // Home reads the guest cookie set above and shows the confirmed state
  // (green banner, "Change your response") — no separate thank-you page.
  // ?rsvp=1 fires the completion analytics event exactly once, on this
  // visit only — the cookie alone can't tell "just confirmed" apart from
  // "returning to check".
  redirect(`/${slug}?rsvp=1`)
}
