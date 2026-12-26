'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { myWeddingId } from '@/lib/myWedding'
import { getWeddingPlanInfo } from '@/lib/plans'

export async function saveRegistryItem(formData: FormData) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: wedding } = await supabase
    .from('weddings').select('id').eq('user_id', user.id).single()
  if (!wedding) redirect('/setup')

  const id = formData.get('id') as string | null
  const name = formData.get('name') as string
  const description = (formData.get('description') as string) || null
  const price = parseFloat(formData.get('price') as string)
  const currency = (formData.get('currency') as string) || 'NGN'
  // Web links only; a bare "jumia.com.ng/…" gets https added
  const rawLink = ((formData.get('checkout_link') as string) || '').trim()
  const checkout_link = !rawLink ? null
    : /^https?:\/\//i.test(rawLink) ? rawLink
    : /^[a-z][a-z0-9+.-]*:/i.test(rawLink) ? null
    : `https://${rawLink}`
  const quantity_needed = parseInt(formData.get('quantity_needed') as string) || 1
  const sort_order = parseInt(formData.get('sort_order') as string) || 0
  // The photo is cropped and uploaded browser → Storage by the form; only
  // its URL arrives here, keeping image bytes out of the 1 MB action body.
  const submittedUrl = (formData.get('image_url') as string | null) || null
  const allowedPrefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/registry-images/${user.id}/`
  const image_url = submittedUrl && submittedUrl.startsWith(allowedPrefix) ? submittedUrl : undefined

  if (id) {
    await supabase.from('registry_items')
      .update({ name, description, price, currency, checkout_link, quantity_needed, sort_order, ...(image_url ? { image_url } : {}) })
      .eq('id', id).eq('wedding_id', wedding.id)
  } else {
    if ((await getWeddingPlanInfo(wedding.id)).atCap.registryItems) return
    await supabase.from('registry_items')
      .insert({ wedding_id: wedding.id, name, description, price, currency, checkout_link, quantity_needed, sort_order, ...(image_url ? { image_url } : {}) })
  }

  revalidatePath('/admin/registry')
}

export async function deleteRegistryItem(itemId: string) {
  const supabase = createClient()
  const wid = await myWeddingId(supabase)
  if (!wid) return

  await supabase.from('registry_items').delete().eq('id', itemId).eq('wedding_id', wid)
  revalidatePath('/admin/registry')
}

export async function toggleReceiptConfirmed(receiptId: string, current: boolean) {
  const supabase = createClient()
  const wid = await myWeddingId(supabase)
  if (!wid) return
  await supabase.from('cash_gift_receipts').update({ is_confirmed: !current }).eq('id', receiptId).eq('wedding_id', wid)
  revalidatePath('/admin/registry')
}

export async function toggleReceived(claimId: string, current: boolean) {
  const supabase = createClient()
  const wid = await myWeddingId(supabase)
  if (!wid) return
  const { data: claim } = await supabase.from('gift_claims')
    .select('id, registry_items!inner(wedding_id)').eq('id', claimId).maybeSingle()
  if ((claim?.registry_items as unknown as { wedding_id: string } | null)?.wedding_id !== wid) return
  await supabase.from('gift_claims').update({ is_received: !current }).eq('id', claimId)
  revalidatePath('/admin/registry')
}

export async function uploadItemImage(itemId: string, formData: FormData) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return
  const wid = await myWeddingId(supabase)
  if (!wid) return

  const file = formData.get('image') as File
  if (!file || file.size === 0) return

  const ext = file.name.split('.').pop()
  const path = `${user.id}/${itemId}.${ext}`

  const { error } = await supabase.storage.from('registry-images').upload(path, file, { upsert: true })
  if (error) return

  const { data: { publicUrl } } = supabase.storage.from('registry-images').getPublicUrl(path)
  await supabase.from('registry_items').update({ image_url: publicUrl }).eq('id', itemId).eq('wedding_id', wid)
  revalidatePath('/admin/registry')
}
