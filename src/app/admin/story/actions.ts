'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export async function saveStory(input: {
  story_title: string
  story_text: string
  show_story: boolean
  show_gallery: boolean
  gallery_downloads: boolean
}): Promise<{ error?: string }> {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Please log in again.' }
  const { data: wedding, error } = await supabase
    .from('weddings')
    .update({
      story_title: input.story_title.trim() || null,
      story_text: input.story_text.trim() || null,
      show_story: input.show_story,
      show_gallery: input.show_gallery,
      gallery_downloads: input.gallery_downloads,
    })
    .eq('user_id', user.id)
    .select('slug')
    .single()
  if (error) return { error: 'Could not save your story. Please try again.' }
  revalidatePath('/admin/story')
  if (wedding?.slug) revalidatePath(`/${wedding.slug}`)
  return {}
}
