import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import StorySetup from '@/app/setup/StorySetup'
import GalleryManager from './GalleryManager'
import SetupSection from '@/app/setup/SetupSection'
import { storyImagesEntitlement } from '@/lib/storyImages'
import type { WeddingStorySlide, GalleryPhoto } from '@/lib/supabase/database.types'

export const dynamic = 'force-dynamic'

export default async function StoryGalleryPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')
  const { data: wedding } = await supabase.from('weddings').select('id').eq('user_id', user.id).single()
  if (!wedding) redirect('/setup')

  const [slidesResult, galleryResult, ent] = await Promise.all([
    supabase.from('wedding_story_slides').select('*').eq('wedding_id', wedding.id).order('slide_number'),
    supabase.from('wedding_gallery').select('*').eq('wedding_id', wedding.id).order('sort_order').order('created_at'),
    storyImagesEntitlement(wedding.id),
  ])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-stone-800 mb-1">Story &amp; gallery</h1>
        <p className="text-stone-400 text-sm">Your love story and photos. Guests see them on the Story tab of your wedding page.</p>
      </div>

      <SetupSection defaultOpen title="Your love story" subtitle="Tell your story in your own words — our AI will turn it into beautiful slides for your guests.">
        <StorySetup
          weddingId={wedding.id}
          initialSlides={(slidesResult.data ?? []) as WeddingStorySlide[]}
          canIllustrate={ent.entitled}
        />
      </SetupSection>

      <SetupSection defaultOpen title="Gallery" subtitle="Pre-wedding shoots, engagement photos, favourite moments. Uploaded at full size so guests can download and share them.">
        <GalleryManager weddingId={wedding.id} initialPhotos={(galleryResult.data ?? []) as GalleryPhoto[]} />
      </SetupSection>
    </div>
  )
}
