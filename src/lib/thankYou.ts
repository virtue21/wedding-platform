import { createClient } from '@supabase/supabase-js'
import { getCoupleNames } from '@/lib/coupleNames'
import { getWeddingEntitlements } from '@/lib/subscription'
import { buildThankYouEmail, type ThankYouData } from '@/lib/email/thankYouEmail'

/** Emails go out from the day after the wedding, for this many days. */
export const THANK_YOU_WINDOW_DAYS = 14

const db = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
})

/** Everything in the email apart from who it is addressed to. */
export async function thankYouContent(
  wedding: { id: string; user_id: string; slug: string; wedding_date: string; cover_image_url: string | null; dress_code: string | null },
): Promise<Omit<ThankYouData, 'guestName'>> {
  const sb = db()
  const [names, entitlements, items, accounts] = await Promise.all([
    getCoupleNames(wedding.user_id),
    getWeddingEntitlements(wedding.id),
    sb.from('registry_items').select('id', { count: 'exact', head: true }).eq('wedding_id', wedding.id),
    sb.from('wedding_payment_methods').select('id', { count: 'exact', head: true }).eq('wedding_id', wedding.id),
  ])
  const site = process.env.NEXT_PUBLIC_APP_URL ?? 'https://nemiplanner.xyz'
  return {
    ...names,
    weddingDate: wedding.wedding_date,
    coverImageUrl: wedding.cover_image_url,
    dressCode: wedding.dress_code,
    momentsUrl: entitlements.hasMoments ? `${site}/${wedding.slug}?tab=moments` : null,
    registryUrl: (items.count ?? 0) + (accounts.count ?? 0) > 0 ? `${site}/${wedding.slug}/registry` : null,
  }
}

export { buildThankYouEmail }
