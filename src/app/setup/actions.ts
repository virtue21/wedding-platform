'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import type { Database } from '@/lib/supabase/database.types'

type WeddingRow = Database['public']['Tables']['weddings']['Row']
type ProfileRow = Database['public']['Tables']['user_profiles']['Row']

export async function saveWeddingSetup(formData: FormData) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const slug = (formData.get('slug') as string).toLowerCase().trim().replace(/[^a-z0-9-]/g, '')
  const wedding_date = formData.get('wedding_date') as string
  // Accept "@name", "name", or a pasted profile URL — store the bare handle.
  const igHandle = (raw: string | null) => {
    const v = (raw || '').trim()
    if (!v) return null
    const fromUrl = v.match(/instagram\.com\/([A-Za-z0-9._]+)/)
    return (fromUrl ? fromUrl[1] : v.replace(/^@/, '')).replace(/\/$/, '') || null
  }
  const bride_instagram = igHandle(formData.get('bride_instagram') as string)
  const groom_instagram = igHandle(formData.get('groom_instagram') as string)
  const dress_code = ((formData.get('dress_code') as string) || '').trim() || null
  const rsvp_deadline = ((formData.get('rsvp_deadline') as string) || '').trim() || null
  const bank_name = (formData.get('bank_name') as string) || null
  const bank_code = (formData.get('bank_code') as string) || null
  const account_number = (formData.get('account_number') as string) || null
  const account_name = (formData.get('account_name') as string) || null
  const currency = (formData.get('currency') as WeddingRow['currency']) || 'NGN'
  const crypto_chain = (formData.get('crypto_chain') as string) || null
  const crypto_address = (formData.get('crypto_address') as string) || null
  const bride_name = formData.get('bride_name') as string
  const groom_name = formData.get('groom_name') as string

  await supabase
    .from('user_profiles')
    .update({ bride_name, groom_name } satisfies Partial<ProfileRow>)
    .eq('id', user.id)

  const { data: existing } = await supabase
    .from('weddings')
    .select('id')
    .eq('user_id', user.id)
    .single() as { data: Pick<WeddingRow, 'id'> | null }

  // Venue/time fields are owned by the Locations editor (saveLocations),
  // which mirrors the first location back onto these columns.
  const payload = { slug, wedding_date, bride_instagram, groom_instagram, dress_code, rsvp_deadline, bank_name, bank_code, account_number, account_name, currency, crypto_chain, crypto_address }

  if (existing) {
    const { error } = await supabase.from('weddings').update(payload).eq('id', existing.id)
    if (error) {
      const msg = error.message.includes('unique') ? 'That URL slug is already taken. Please choose another.' : error.message
      return redirect(`/setup?error=${encodeURIComponent(msg)}`)
    }
  } else {
    const { error } = await supabase.from('weddings').insert({ user_id: user.id, ...payload })
    if (error) {
      const msg = error.message.includes('unique') ? 'That URL slug is already taken. Please choose another.' : error.message
      return redirect(`/setup?error=${encodeURIComponent(msg)}`)
    }

    const { data: newWedding } = await supabase
      .from('weddings').select('id').eq('user_id', user.id).single() as { data: Pick<WeddingRow, 'id'> | null }

    if (newWedding) {
      const defaults = ['Family', 'Church', 'Work', 'School', 'Friends']
      const categories = [
        ...defaults.map((label, i) => ({ wedding_id: newWedding.id, side: 'bride' as const, label, sort_order: i })),
        ...defaults.map((label, i) => ({ wedding_id: newWedding.id, side: 'groom' as const, label, sort_order: i })),
      ]
      await supabase.from('relationship_categories').insert(categories)
    }
  }

  revalidatePath('/setup')
  revalidatePath('/admin')
  redirect('/setup?saved=1')
}

export async function addPaymentMethod(formData: FormData) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: wedding } = await supabase
    .from('weddings').select('id').eq('user_id', user.id).single()
  if (!wedding) return { error: 'No wedding found. Save wedding details first.' }

  const currency       = formData.get('currency') as string
  const bank_name      = (formData.get('bank_name')      as string) || null
  const bank_code      = (formData.get('bank_code')      as string) || null
  const account_number = (formData.get('account_number') as string) || null
  const account_name   = (formData.get('account_name')   as string) || null
  const crypto_chain   = (formData.get('crypto_chain')   as string) || null
  const crypto_address = (formData.get('crypto_address') as string) || null

  if (!currency) return { error: 'Please select a currency.' }

  const { error } = await supabase.from('wedding_payment_methods').upsert(
    { wedding_id: wedding.id, currency, bank_name, bank_code, account_number, account_name, crypto_chain, crypto_address },
    { onConflict: 'wedding_id,currency' }
  )

  if (error) return { error: error.message }

  revalidatePath('/setup')
  return { ok: true }
}

export async function removePaymentMethod(id: string) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return

  await supabase.from('wedding_payment_methods').delete().eq('id', id)
  revalidatePath('/setup')
}

// The file itself is uploaded browser → Storage (see CoverImageUpload);
// this only records the resulting URL, so no image bytes pass through the
// server action and its 1 MB body limit.
export async function setCoverImageUrl(url: string) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not signed in' }

  const expectedPrefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/cover-images/${user.id}/`
  if (!url.startsWith(expectedPrefix)) return { error: 'Invalid image location' }

  const { error } = await supabase.from('weddings').update({ cover_image_url: url }).eq('user_id', user.id)
  if (error) return { error: error.message }

  revalidatePath('/setup')
  return { ok: true }
}

export async function uploadCoverImage(formData: FormData) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const file = formData.get('cover_image') as File
  if (!file || file.size === 0) return redirect('/setup?error=No+file+selected')
  if (file.size > 5 * 1024 * 1024) return redirect('/setup?error=Image+must+be+under+5+MB')

  const ext = file.name.split('.').pop()
  const path = `${user.id}/cover.${ext}`

  const { error: uploadError } = await supabase.storage.from('cover-images').upload(path, file, { upsert: true })
  if (uploadError) return redirect(`/setup?error=${encodeURIComponent(uploadError.message)}`)

  const { data: { publicUrl } } = supabase.storage.from('cover-images').getPublicUrl(path)
  await supabase.from('weddings').update({ cover_image_url: publicUrl }).eq('user_id', user.id)

  revalidatePath('/setup')
  redirect('/setup?saved=1')
}

export type LocationInput = {
  label: string
  venue_name: string | null
  venue_address: string | null
  venue_state: string | null
  venue_lat: number | null
  venue_lng: number | null
  time_label: string | null
}

export async function saveLocations(locations: LocationInput[]) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not signed in' }

  const { data: wedding } = await supabase.from('weddings').select('id').eq('user_id', user.id).single()
  if (!wedding) return { error: 'Save your wedding details first.' }

  const clean = (v: string | null) => (v ?? '').trim() || null
  const rows = locations
    .map((l, i) => ({
      wedding_id: wedding.id,
      label: (l.label ?? '').trim() || `Location ${i + 1}`,
      venue_name: clean(l.venue_name),
      venue_address: clean(l.venue_address),
      venue_state: clean(l.venue_state),
      venue_lat: l.venue_lat,
      venue_lng: l.venue_lng,
      time_label: clean(l.time_label),
      sort_order: i,
    }))
    .filter(r => r.venue_name || r.venue_address)

  const { error: delError } = await supabase.from('wedding_locations').delete().eq('wedding_id', wedding.id)
  if (delError) return { error: delError.message }
  if (rows.length) {
    const { error } = await supabase.from('wedding_locations').insert(rows)
    if (error) return { error: error.message }
  }

  // Mirror the first location onto the legacy single-venue columns, which
  // the RSVP confirmation email and calendar invite still read.
  const first = rows[0]
  await supabase.from('weddings').update({
    venue_name: first?.venue_name ?? null,
    venue_address: first?.venue_address ?? null,
    venue_state: first?.venue_state ?? null,
    venue_lat: first?.venue_lat ?? null,
    venue_lng: first?.venue_lng ?? null,
    ceremony_time: first?.time_label ?? null,
    doors_time: null,
  }).eq('id', wedding.id)

  revalidatePath('/setup')
  return { ok: true }
}

// Audio is uploaded browser → Storage; this records (or clears) the URL.
export async function setMusicUrl(url: string | null) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not signed in' }

  if (url !== null) {
    const expectedPrefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/wedding-music/${user.id}/`
    if (!url.startsWith(expectedPrefix)) return { error: 'Invalid audio location' }
  }

  const { error } = await supabase.from('weddings').update({ music_url: url }).eq('user_id', user.id)
  if (error) return { error: error.message }

  revalidatePath('/setup')
  return { ok: true }
}
