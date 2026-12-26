import type { Metadata } from 'next'
import { createAdminClient } from '@/lib/supabase/admin'
import { getCoupleNames } from '@/lib/coupleNames'
import GuestMusic from './GuestMusic'
import './guest-theme.css'

// Link preview (WhatsApp, iMessage, Instagram, X…): the couple's names,
// date and venue, with their cover photo as the big image.
export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const supabase = createAdminClient()
  const { data: w } = await supabase
    .from('weddings')
    .select('user_id, wedding_date, venue_name, cover_image_url')
    .eq('slug', params.slug)
    .maybeSingle()
  if (!w) return {}

  const { brideName, groomName } = await getCoupleNames(w.user_id)
  const names = `${brideName} & ${groomName}`
  const date = w.wedding_date
    ? new Date(w.wedding_date).toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    : null
  const title = `${names} — We're getting married!`
  const description = [
    "You're invited to celebrate with us.",
    [date, w.venue_name].filter(Boolean).join(' · '),
    'Tap to view our wedding page and RSVP.',
  ].filter(Boolean).join(' ')
  const base = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://nemiplanner.xyz'
  const url = `${base}/${params.slug}`
  const images = w.cover_image_url ? [{ url: w.cover_image_url, alt: names }] : undefined

  return {
    title: names,
    description,
    // Private invite: never list it, even if someone links to it publicly
    robots: { index: false, follow: false },
    openGraph: { title, description, url, siteName: names, type: 'website', ...(images ? { images } : {}) },
    twitter: { card: 'summary_large_image', title, description, ...(images ? { images: images.map(i => i.url) } : {}) },
  }
}

// The song lives in the layout (not the page) so it keeps playing as guests
// move between the wedding page, registry and RSVP — Next.js keeps a layout
// mounted across in-app navigation within /[slug].
export default async function GuestLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: { slug: string }
}) {
  const supabase = createAdminClient()
  const { data } = await supabase
    .from('weddings').select('music_url').eq('slug', params.slug).maybeSingle()

  return (
    <div className="guest-theme min-h-screen break-words">
      {children}
      {data?.music_url && <GuestMusic src={data.music_url} />}
    </div>
  )
}
