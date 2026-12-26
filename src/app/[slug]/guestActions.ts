'use server'

// Wishes and photos from guests. Visitors can't write to the database or
// storage themselves, so these check the request and do it for them.
import { createAdminClient } from '@/lib/supabase/admin'
import { getWeddingEntitlements } from '@/lib/subscription'
import { TOO_MANY, clientIp, hasLink, withinLimit } from '@/lib/abuse'
import type { WeddingNote } from '@/lib/supabase/database.types'

export async function postWish(weddingId: string, author: string, message: string):
  Promise<{ error?: string; notes?: WeddingNote[] }> {
  const name = (author ?? '').trim()
  const text = (message ?? '').trim()
  if (!name || !text || name.length > 80 || text.length > 1000) {
    return { error: 'Please enter your name and a message of up to 1,000 characters.' }
  }
  if (hasLink(name) || hasLink(text)) return { error: 'Please leave links out of your message.' }
  if (!(await withinLimit(`wish:${weddingId}:${clientIp()}`, 15, 3600))) return { error: TOO_MANY }

  const sb = createAdminClient()
  const { data: wedding } = await sb.from('weddings').select('wishes_public').eq('id', weddingId).maybeSingle()
  if (!wedding) return { error: 'Failed to post. Try again.' }
  const { error } = await sb.from('wedding_notes').insert({ wedding_id: weddingId, author_name: name, message: text })
  if (error) return { error: 'Failed to post. Try again.' }
  if (wedding.wishes_public === false) return {}

  const { data } = await sb.from('wedding_notes').select('*')
    .eq('wedding_id', weddingId).order('created_at', { ascending: false }).limit(50)
  return { notes: (data ?? []) as WeddingNote[] }
}

async function momentsOpen(sb: ReturnType<typeof createAdminClient>, weddingId: string) {
  const { data: wedding } = await sb.from('weddings').select('id').eq('id', weddingId).maybeSingle()
  if (!wedding) return false
  const { hasMoments, momentsCap } = await getWeddingEntitlements(weddingId)
  if (!hasMoments) return false
  if (momentsCap === null) return true
  const { count } = await sb.from('wedding_photos').select('id', { count: 'exact', head: true }).eq('wedding_id', weddingId)
  return (count ?? 0) < momentsCap
}

const EXT: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif',
  'image/heic': 'heic', 'image/heif': 'heif', 'image/avif': 'avif',
}

/** A one-off permission to upload a single photo to this wedding's folder. */
export async function startMomentUpload(weddingId: string, type: string):
  Promise<{ error: string } | { path: string; token: string }> {
  const ext = EXT[type]
  if (!ext) return { error: 'Please choose a photo.' }
  if (!(await withinLimit(`moment:${weddingId}:${clientIp()}`, 60, 3600))) return { error: TOO_MANY }
  const sb = createAdminClient()
  if (!(await momentsOpen(sb, weddingId))) return { error: 'This wall isn’t taking more photos.' }
  const path = `${weddingId}/${crypto.randomUUID()}.${ext}`
  const { data, error } = await sb.storage.from('wedding-moments').createSignedUploadUrl(path)
  if (error || !data) return { error: 'Upload failed. Please try again.' }
  return { path, token: data.token }
}

export async function finishMomentUpload(weddingId: string, path: string, uploader: string):
  Promise<{ error?: string; id?: string }> {
  const [folder, file, extra] = (path ?? '').split('/')
  if (folder !== weddingId || !file || extra !== undefined) return { error: 'Upload failed. Please try again.' }
  const name = (uploader ?? '').trim().slice(0, 80)
  const sb = createAdminClient()
  if (!(await momentsOpen(sb, weddingId))) return { error: 'This wall isn’t taking more photos.' }
  const { data: found } = await sb.storage.from('wedding-moments').list(folder, { search: file })
  if (!found?.some(f => f.name === file)) return { error: 'Upload failed. Please try again.' }
  const url = sb.storage.from('wedding-moments').getPublicUrl(path).data.publicUrl
  const { data, error } = await sb.from('wedding_photos')
    .insert({ wedding_id: weddingId, uploader_name: hasLink(name) ? null : name || null, photo_url: url })
    .select('id').single()
  if (error || !data) return { error: 'Upload failed. Please try again.' }
  return { id: data.id }
}
