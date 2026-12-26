import type { createAdminClient } from '@/lib/supabase/admin'
import { decidePayment, type Decision, type Payment } from '@/lib/paymentRules'

/**
 * Switches a plan on for a payment Paystack has confirmed. The callback and
 * the webhook both come through here. Throws if the database can't be read
 * or written, so the caller can report it and Paystack can retry.
 */
export async function activatePlan(
  sb: ReturnType<typeof createAdminClient>,
  weddingId: string,
  planId: string,
  payment: Payment,
): Promise<Decision> {
  const [plan, sub] = await Promise.all([
    sb.from('plans').select('price').eq('id', planId).maybeSingle(),
    sb.from('wedding_subscriptions')
      .select('status, paystack_reference, activated_at, plans(price)')
      .eq('wedding_id', weddingId).maybeSingle(),
  ])
  if (plan.error) throw new Error(plan.error.message)
  if (sub.error) throw new Error(sub.error.message)
  if (!plan.data) throw new Error(`Unknown plan ${planId}`)

  const row = sub.data as unknown as
    { status: string; paystack_reference: string | null; activated_at: string | null; plans: { price: number } | null } | null
  const decision = decidePayment(payment, plan.data.price, row && { ...row, price: row.plans?.price ?? null })
  if (decision !== 'activate') {
    if (decision !== 'already') console.warn('[Payment] not activated', { decision, weddingId, planId, ...payment })
    return decision
  }

  const { error } = await sb.from('wedding_subscriptions').upsert({
    wedding_id: weddingId,
    plan_id: planId,
    paystack_reference: payment.reference,
    status: 'active',
    amount_paid: payment.amount,
    activated_at: new Date().toISOString(),
  }, { onConflict: 'wedding_id' })
  if (error) throw new Error(error.message)

  await sb.from('weddings').update({ rsvp_enabled: true }).eq('id', weddingId)
  return decision
}
