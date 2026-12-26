'use server'

import { createAdminClient } from '@/lib/supabase/admin'
import { readGuestCookie } from '@/lib/guestCookie'
import { TOO_MANY, clientIp, hasLink, withinLimit } from '@/lib/abuse'

export type ClaimResult =
  | { ok: true }
  | { ok: false; error: string }

export async function claimGift(
  itemId: string,
  guestName: string,
  guestPhone: string | null,
): Promise<ClaimResult> {
  const name = (guestName ?? '').trim()
  const phone = (guestPhone ?? '').trim() || null
  if (!name || name.length > 120 || (phone?.length ?? 0) > 32) {
    return { ok: false, error: 'Please enter your name (up to 120 characters).' }
  }

  if (hasLink(name)) return { ok: false, error: 'Please enter your name without web addresses.' }
  if (!(await withinLimit(`claim:${clientIp()}`, 20, 3600))) return { ok: false, error: TOO_MANY }

  const supabase = createAdminClient()
  const { data: item } = await supabase.from('registry_items').select('wedding_id').eq('id', itemId).maybeSingle()
  if (!item) return { ok: false, error: 'This gift is no longer on the registry.' }

  const { error } = await supabase.rpc('claim_gift', {
    item_id: itemId,
    claimer_name: name,
    claimer_phone: phone ?? undefined,
    // Linked from this browser's own RSVP, never from an id the page sends
    p_guest_id: readGuestCookie(item.wedding_id) ?? undefined,
  })

  if (error) {
    const msg = error.message.includes('fully claimed')
      ? 'Sorry, this item has already been fully claimed.'
      : 'Something went wrong. Please try again.'
    return { ok: false, error: msg }
  }

  return { ok: true }
}

export type ReceiptResult =
  | { ok: true }
  | { ok: false; error: string }

export async function submitReceipt(formData: FormData): Promise<ReceiptResult> {
  // Service role so guests, who aren't signed in, can upload
  const supabase = createAdminClient()

  const wedding_id = formData.get('wedding_id') as string
  const registry_item_id = (formData.get('registry_item_id') as string) || null
  const guest_name = formData.get('guest_name') as string
  const phone = (formData.get('phone') as string) || null
  const amount = parseFloat(formData.get('amount') as string) || null
  const currency = (formData.get('currency') as string) || 'NGN'
  const note = (formData.get('note') as string) || null
  if (!guest_name?.trim() || guest_name.length > 120 || (phone?.length ?? 0) > 32 || (note?.length ?? 0) > 500) {
    return { ok: false, error: 'Please keep your name under 120 characters and your note under 500.' }
  }
  const file = formData.get('receipt') as File | null

  if (!file || file.size === 0) return { ok: false, error: 'Please attach your receipt screenshot.' }
  if (file.size > 5 * 1024 * 1024) return { ok: false, error: 'File must be under 5 MB.' }

  if (!(await withinLimit(`receipt:${clientIp()}`, 15, 3600))) return { ok: false, error: TOO_MANY }

  // Both ids come from the page, so check they belong together
  const { data: wedding } = await supabase.from('weddings').select('id').eq('id', wedding_id).maybeSingle()
  if (!wedding) return { ok: false, error: 'We could not find this wedding. Please reload the page.' }
  if (registry_item_id) {
    const { data: item } = await supabase.from('registry_items')
      .select('id').eq('id', registry_item_id).eq('wedding_id', wedding_id).maybeSingle()
    if (!item) return { ok: false, error: 'This gift is no longer on the registry.' }
  }

  const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' }
  const ext = EXT[file.type]
  if (!ext) return { ok: false, error: 'Please upload a photo (JPG, PNG, WEBP) or PDF of your receipt.' }
  const path = `${wedding_id}/${crypto.randomUUID()}.${ext}`

  const { error: uploadErr } = await supabase.storage
    .from('cash-receipts')
    .upload(path, file, { upsert: false, contentType: file.type })

  if (uploadErr) return { ok: false, error: 'Upload failed. Please try again.' }

  const { data: { publicUrl } } = supabase.storage.from('cash-receipts').getPublicUrl(path)

  const { error: insertErr } = await supabase.from('cash_gift_receipts').insert({
    wedding_id,
    registry_item_id,
    guest_name,
    phone,
    amount,
    currency,
    note,
    receipt_url: publicUrl,
  })

  if (insertErr) return { ok: false, error: 'Could not save receipt. Please try again.' }

  return { ok: true }
}
