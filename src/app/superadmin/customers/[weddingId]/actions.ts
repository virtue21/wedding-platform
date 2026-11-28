'use server'

import { createClient as createServiceClient } from '@supabase/supabase-js'
import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { isValidSession, SUPERADMIN_COOKIE } from '@/lib/superadmin-session'
import { logAudit } from '@/lib/audit'

function serviceClient() {
  return createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

async function assertSuperadmin() {
  const cookieStore = cookies()
  const session = cookieStore.get(SUPERADMIN_COOKIE)
  if (!(await isValidSession(session?.value))) throw new Error('Unauthorized')
}

export async function setSubscriptionStatus(subId: string, status: 'active' | 'paused' | 'cancelled', weddingId: string) {
  await assertSuperadmin()
  const sb = serviceClient()
  await sb.from('wedding_subscriptions').update({ status }).eq('id', subId)
  revalidatePath(`/superadmin/customers/${weddingId}`)
  revalidatePath('/superadmin/customers')
  revalidatePath('/superadmin/subscriptions')
}

export async function grantFreeTrial(weddingId: string, planId: string, days: number) {
  await assertSuperadmin()
  const sb = serviceClient()
  const now = new Date().toISOString()
  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()
  // Upsert: updates the row if one exists for this wedding (unique constraint on wedding_id),
  // or inserts if none exists. This avoids a duplicate-key error from a prior expired row.
  await sb.from('wedding_subscriptions').upsert({
    wedding_id: weddingId,
    plan_id: planId,
    status: 'active',
    amount_paid: 0,
    activated_at: now,
    expires_at: expiresAt,
    paystack_reference: `free_trial_${Date.now()}`,
  }, { onConflict: 'wedding_id' })
  // Match the paid flow: activating a plan opens RSVPs
  await sb.from('weddings').update({ rsvp_enabled: true }).eq('id', weddingId)
  await logAudit({
    actorType: 'superadmin',
    action: 'trial.granted',
    weddingId,
    detail: { plan_id: planId, days },
  })
  revalidatePath(`/superadmin/customers/${weddingId}`)
  revalidatePath('/superadmin/subscriptions')
  revalidatePath('/superadmin')
}

export async function toggleWishesVisibility(weddingId: string, isPublic: boolean) {
  await assertSuperadmin()
  const sb = serviceClient()
  await sb.from('weddings').update({ wishes_public: isPublic }).eq('id', weddingId)
  await logAudit({
    actorType: 'superadmin',
    action: isPublic ? 'wishes.made_public' : 'wishes.made_private',
    weddingId,
  })
  revalidatePath(`/superadmin/customers/${weddingId}`)
}

export async function toggleRsvp(weddingId: string, enabled: boolean) {
  await assertSuperadmin()
  const sb = serviceClient()
  await sb.from('weddings').update({ rsvp_enabled: enabled }).eq('id', weddingId)
  revalidatePath(`/superadmin/customers/${weddingId}`)
  revalidatePath('/superadmin/customers')
}
