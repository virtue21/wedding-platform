import { notFound } from 'next/navigation'
import { cookies } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getWeddingEntitlements } from '@/lib/subscription'
import { getCoupleNames } from '@/lib/coupleNames'
import { getRsvpClosedReason } from '@/lib/rsvpStatus'
import WeddingPageClient from './WeddingPageClient'
import type { WeddingRow, WeddingNote, WeddingPhoto, WeddingLocation, GalleryPhoto } from '@/lib/supabase/database.types'

// A guest's very first visit — often before the couple has finished Setup —
// can get cached with placeholder "Bride"/"Groom" fallback text baked in.
// Without this, that stale render can keep serving to some visitors
// indefinitely, inconsistently across browsers/edge nodes.
export const dynamic = 'force-dynamic'

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('en-NG', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  })
}

export default async function WeddingPage({
  params,
  searchParams,
}: {
  params: { slug: string }
  searchParams: { rsvp?: string; tab?: string }
}) {
  const supabase = createClient()
  // Wedding rows aren't publicly readable; the server looks this one up
  const { data: wedding } = await createAdminClient()
    .from('weddings').select('*').eq('slug', params.slug).single() as { data: WeddingRow | null }
  if (!wedding) notFound()

  const [coupleNames, notesResult, photosResult, registryResult, entitlements, locationsResult, galleryResult] = await Promise.all([
    getCoupleNames(wedding.user_id),
    supabase.from('wedding_notes').select('*').eq('wedding_id', wedding.id).order('created_at', { ascending: false }).limit(50),
    supabase.from('wedding_photos').select('*').eq('wedding_id', wedding.id).order('created_at', { ascending: false }).limit(50),
    supabase.from('registry_items')
      .select('quantity_needed, quantity_claimed')
      .eq('wedding_id', wedding.id),
    // Read through the service role — subscriptions are owner-only under RLS
    getWeddingEntitlements(wedding.id),
    // Falls back to the legacy single venue if this returns nothing
    supabase.from('wedding_locations').select('*').eq('wedding_id', wedding.id).order('sort_order'),
    supabase.from('wedding_gallery').select('*').eq('wedding_id', wedding.id).order('sort_order').order('created_at'),
  ])

  const { subActive, hasMoments, momentsCap } = entitlements
  // RSVP needs an active subscription; the page itself stays viewable as a preview
  const effectiveWedding: WeddingRow = {
    ...wedding,
    rsvp_enabled: (wedding.rsvp_enabled ?? false) && subActive,
    // Everything passed to the page is visible in the browser
    user_id: '',
    // Not in the generated row type, but present in the database
    ...({ drive_folder_id: null, drive_folder_url: null } as object),
    bank_name: null,
    bank_code: null,
    account_number: null,
    account_name: null,
    crypto_chain: null,
    crypto_address: null,
  }
  const rsvpClosed = !!(await getRsvpClosedReason(wedding, entitlements.guestCap))
  const momentsCount: number = photosResult.count ?? (photosResult.data ?? []).length
  const wishesPublic = wedding.wishes_public ?? true

  // Gifts still available, shown as "N left" on the home screen
  const registryRemaining = (registryResult.data ?? []).reduce(
    (n, i) => n + Math.max(0, (i.quantity_needed ?? 0) - (i.quantity_claimed ?? 0)), 0
  )
  // Set when this guest RSVP'd, so we greet them instead of re-asking
  const confirmed = !!cookies().get(`nemi_guest_${wedding.id}`)?.value

  const { brideName, groomName } = coupleNames
  const hasMap = wedding.venue_lat != null && wedding.venue_lng != null
  const mapQuery = wedding.venue_address ?? wedding.venue_name
  const directionsUrl = hasMap
    ? `https://maps.google.com/?q=${wedding.venue_lat},${wedding.venue_lng}`
    : mapQuery
    ? `https://maps.google.com/?q=${encodeURIComponent(mapQuery)}`
    : null

  return (
    <WeddingPageClient
      wedding={effectiveWedding}
      rsvpClosed={rsvpClosed}
      brideName={brideName}
      groomName={groomName}
      directionsUrl={directionsUrl}
      formattedDate={formatDate(wedding.wedding_date)}
      initialNotes={wishesPublic ? ((notesResult.data ?? []) as WeddingNote[]) : []}
      wishesPublic={wishesPublic}
      initialPhotos={(photosResult.data ?? []) as WeddingPhoto[]}
      gallery={(galleryResult.data ?? []) as GalleryPhoto[]}
      slug={params.slug}
      hasMoments={hasMoments}
      momentsCap={momentsCap}
      momentsCount={momentsCount}
      registryRemaining={registryRemaining}
      confirmed={confirmed}
      justRsvpd={searchParams.rsvp === '1'}
      openMoments={searchParams.tab === 'moments'}
      locations={(locationsResult.data ?? []) as WeddingLocation[]}
    />
  )
}
