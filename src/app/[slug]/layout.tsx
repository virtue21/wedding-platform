import { createClient } from '@/lib/supabase/server'
import GuestMusic from './GuestMusic'
import './guest-theme.css'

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
  const supabase = createClient()
  const { data } = await supabase
    .from('weddings').select('music_url').eq('slug', params.slug).maybeSingle()

  return (
    <div className="guest-theme min-h-screen">
      {children}
      {data?.music_url && <GuestMusic src={data.music_url} />}
    </div>
  )
}
