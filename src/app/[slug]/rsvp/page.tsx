import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { cookies } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/admin'
import { readGuestCookie } from '@/lib/guestCookie'
import { cancelRsvp, submitRsvp } from './actions'
import RsvpForm, { type ExistingRsvp } from './RsvpForm'
import CancelRsvp from './CancelRsvp'
import RsvpPageTracker from './RsvpPageTracker'
import type { WeddingRow, RelationshipCategory, RelationshipSubcategory } from '@/lib/supabase/database.types'
import { getWeddingEntitlements } from '@/lib/subscription'
import { getCoupleNames } from '@/lib/coupleNames'
import { getRsvpClosedReason } from '@/lib/rsvpStatus'

export const dynamic = 'force-dynamic'

export default async function RsvpPage({
  params,
  searchParams,
}: {
  params: { slug: string }
  searchParams: { cancelled?: string; cancelfailed?: string }
}) {
  const supabase = createClient()

  const { data: wedding } = await createAdminClient()
    .from('weddings').select('*').eq('slug', params.slug).single() as { data: WeddingRow | null }

  if (!wedding) notFound()

  // Redirect if RSVP is disabled or the couple has no active subscription
  if (wedding.rsvp_enabled === false) {
    redirect(`/${params.slug}`)
  }
  const { subActive, guestCap } = await getWeddingEntitlements(wedding.id)
  if (!subActive) {
    redirect(`/${params.slug}`)
  }

  const closed = await getRsvpClosedReason(wedding, guestCap)

  const { brideName, groomName } = await getCoupleNames(wedding.user_id)

  const { data: categories } = await supabase
    .from('relationship_categories')
    .select('*')
    .eq('wedding_id', wedding.id)
    .order('sort_order') as { data: RelationshipCategory[] | null }

  const catIds = (categories ?? []).map(c => c.id)
  const { data: subcategories } = catIds.length > 0
    ? await supabase
        .from('relationship_subcategories')
        .select('id, category_id, label, sort_order')
        .in('category_id', catIds)
        .order('sort_order') as { data: RelationshipSubcategory[] | null }
    : { data: [] as RelationshipSubcategory[] }

  const brideCategories = (categories ?? []).filter(c => c.side === 'bride')
  const groomCategories = (categories ?? []).filter(c => c.side === 'groom')
  const action = submitRsvp.bind(null, params.slug)

  // A guest who already replied from this browser edits that reply. Without
  // this, "Change your response" gave them a blank form that then rejected
  // their own phone number as a duplicate.
  const guestId = readGuestCookie(wedding.id)
  let existing: ExistingRsvp | null = null
  if (guestId) {
    const { data } = await createAdminClient().from('guests')
      .select('full_name, phone, email, side, category_id, subcategory_id')
      .eq('id', guestId).eq('wedding_id', wedding.id).eq('is_removed', false).maybeSingle()
    existing = data as ExistingRsvp | null
  }
  // Replied before signed cookies existed: we can greet them, not verify them
  const repliedEarlier = !existing && !searchParams.cancelled && !!cookies().get(`nemi_guest_${wedding.id}`)?.value
  const showForm = !closed || (closed === 'full' && !!existing)

  return (
    <div className="min-h-screen bg-[var(--g-bg)]">
      <RsvpPageTracker weddingSlug={params.slug} />
      <div className="max-w-lg mx-auto px-5 py-10">
        <Link href={`/${params.slug}`} className="inline-flex items-center gap-1.5 text-sm text-stone-400 hover:text-rose-400 transition-colors mb-8">
          ← Back
        </Link>

        <div className="text-center mb-8">
          <p className="text-rose-400 text-xs tracking-widest uppercase mb-2">RSVP</p>
          <h1 className="font-serif text-3xl text-stone-800">
            {brideName} <span className="text-rose-400">&</span> {groomName}
          </h1>
          <p className="text-stone-400 text-sm mt-1">{existing ? 'You’re on the list. Change your details here.' : 'We’d love to have you there'}</p>
        </div>

        {searchParams.cancelled && (
          <p role="status" className="mb-5 p-3.5 bg-emerald-50 border border-emerald-100 rounded-xl text-sm text-emerald-700">
            You&apos;re off the guest list.{!closed && ' If your plans change, you can RSVP again below.'}
          </p>
        )}
        {searchParams.cancelfailed && (
          <p role="alert" className="mb-5 p-3.5 bg-red-50 border border-red-100 rounded-xl text-sm text-red-600">
            We couldn&apos;t take you off the list. You&apos;re still down as attending, so please try again.
          </p>
        )}

        {!showForm ? (
          <div className="bg-white rounded-3xl border border-rose-50 shadow-sm p-7 text-center">
            <h2 className="font-serif text-xl text-stone-800 mb-2">RSVP is now closed</h2>
            <p className="text-stone-600 text-sm leading-relaxed">
              {closed === 'full'
                ? <>The guest list is full. Please contact {brideName} or {groomName} if you think you should be on it.</>
                : <>The date for replies has passed. Please contact {brideName} or {groomName} if you still need to respond.</>}
            </p>
          </div>
        ) : repliedEarlier ? (
          <div className="bg-white rounded-3xl border border-rose-50 shadow-sm p-7 text-center">
            <h2 className="font-serif text-xl text-stone-800 mb-2">You&apos;ve already replied</h2>
            <p className="text-stone-600 text-sm leading-relaxed">
              You&apos;re on the guest list. To change your details, please message {brideName} or {groomName}, who can update them for you.
            </p>
          </div>
        ) : (
          <>
            <RsvpForm
              action={action}
              brideCategories={brideCategories}
              groomCategories={groomCategories}
              subcategories={subcategories ?? []}
              existing={existing}
            />
            {existing && <CancelRsvp action={cancelRsvp.bind(null, params.slug)} />}
          </>
        )}
      </div>
    </div>
  )
}
