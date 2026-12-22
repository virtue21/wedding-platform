'use server'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { myWeddingId } from '@/lib/myWedding'
import { getWeddingPlanInfo } from '@/lib/plans'
import { getWeddingEntitlements } from '@/lib/subscription'

export async function saveRsvpSettings(weddingId: string, enabled: boolean, limit: number | null, deadline: string | null) {
  const supabase = createClient()
  if ((await myWeddingId(supabase)) !== weddingId) return

  // The client already clamps to the plan's guest cap, but that's just UX —
  // enforce it here too so a direct call can't set a limit above what the
  // couple is actually paying for.
  let clampedLimit = limit
  if (limit !== null) {
    const { caps } = await getWeddingPlanInfo(weddingId)
    if (caps.guests !== null) clampedLimit = Math.min(limit, caps.guests)
  }

  await supabase.from('weddings').update({ rsvp_enabled: enabled, rsvp_limit: clampedLimit, rsvp_deadline: deadline }).eq('id', weddingId)
  revalidatePath('/admin/settings')
  revalidatePath('/admin')
}

export async function saveWishesVisibility(weddingId: string, isPublic: boolean) {
  const supabase = createClient()
  if ((await myWeddingId(supabase)) !== weddingId) return

  await supabase.from('weddings').update({ wishes_public: isPublic }).eq('id', weddingId)
  revalidatePath('/admin/settings')
  revalidatePath('/admin/wall')
}

export async function saveGiftReminders(weddingId: string, on: boolean): Promise<boolean> {
  const supabase = createClient()
  if ((await myWeddingId(supabase)) !== weddingId) return false
  // Turning off is always allowed; turning on needs a plan that includes it
  if (on && !(await getWeddingEntitlements(weddingId)).hasGiftReminders) return false

  const { error } = await supabase.from('weddings').update({ gift_reminders: on } as never).eq('id', weddingId)
  revalidatePath('/admin/settings')
  return !error
}

export async function saveThankYouEmails(weddingId: string, on: boolean): Promise<boolean> {
  const supabase = createClient()
  if ((await myWeddingId(supabase)) !== weddingId) return false
  if (on && !(await getWeddingEntitlements(weddingId)).hasThankYouEmails) return false

  const { error } = await supabase.from('weddings').update({ thank_you_emails: on } as never).eq('id', weddingId)
  revalidatePath('/admin/settings')
  return !error
}
