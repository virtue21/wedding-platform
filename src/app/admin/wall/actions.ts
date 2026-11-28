'use server'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { myWeddingId } from '@/lib/myWedding'

export async function deleteNote(id: string) {
  const supabase = createClient()
  const wid = await myWeddingId(supabase)
  if (!wid) return
  await supabase.from('wedding_notes').delete().eq('id', id).eq('wedding_id', wid)
  revalidatePath('/admin/wall')
}

export async function deletePhoto(id: string) {
  const supabase = createClient()
  const wid = await myWeddingId(supabase)
  if (!wid) return
  await supabase.from('wedding_photos').delete().eq('id', id).eq('wedding_id', wid)
  revalidatePath('/admin/wall')
}
