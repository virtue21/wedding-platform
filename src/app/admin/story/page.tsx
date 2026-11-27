import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import StoryEditor from './StoryEditor'
import GalleryManager from './GalleryManager'
import SetupSection from '@/app/setup/SetupSection'
import type { GalleryPhoto } from '@/lib/supabase/database.types'

export const dynamic = 'force-dynamic'

export default async function StoryGalleryPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')
  const { data: wedding } = await supabase.from('weddings').select('id, story_title, story_text, show_story, show_gallery, gallery_downloads').eq('user_id', user.id).single()
  if (!wedding) redirect('/setup')

  const galleryResult = await supabase.from('wedding_gallery').select('*')
    .eq('wedding_id', wedding.id).order('sort_order').order('created_at')

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-stone-800 mb-1">Story &amp; gallery</h1>
        <p className="text-stone-400 text-sm">Your love story and photos. Guests see them on the Story tab of your wedding page.</p>
      </div>

      <SetupSection defaultOpen title="Your love story" subtitle="Write it in your own words. Guests read it exactly as you write it, paragraph breaks and all.">
        <StoryEditor initial={{
          story_title: wedding.story_title ?? null,
          story_text: wedding.story_text ?? null,
          show_story: wedding.show_story ?? true,
          show_gallery: wedding.show_gallery ?? true,
          gallery_downloads: wedding.gallery_downloads ?? true,
        }} />
      </SetupSection>

      <SetupSection defaultOpen title="Gallery" subtitle="Pre-wedding shoots, engagement photos, favourite moments. Uploaded at full size so guests can download and share them.">
        <GalleryManager weddingId={wedding.id} initialPhotos={(galleryResult.data ?? []) as GalleryPhoto[]} />
      </SetupSection>
    </div>
  )
}
