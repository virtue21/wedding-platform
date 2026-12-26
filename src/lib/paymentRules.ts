// Pure rules for whether a verified Paystack payment may unlock a plan.

export type CurrentSubscription = {
  status: string
  paystack_reference: string | null
  activated_at: string | null
  /** Price in kobo of the plan on the row */
  price: number | null
}

export type Payment = {
  reference: string
  amount: number
  currency: string
  paidAt: string | null
}

export type Decision = 'activate' | 'already' | 'stale' | 'underpaid'

export function decidePayment(payment: Payment, planPrice: number, current: CurrentSubscription | null): Decision {
  // This reference has been used: a paused or cancelled plan stays that way
  if (current && current.status !== 'pending' && current.paystack_reference === payment.reference) return 'already'
  // Paid before the current plan was switched on: an old payment link
  if (current?.activated_at && (!payment.paidAt || Date.parse(payment.paidAt) <= Date.parse(current.activated_at))) return 'stale'
  // An upgrade is charged the difference. Paystack may add its fee on top.
  const credit = current?.status === 'active' ? current.price ?? 0 : 0
  if (payment.currency !== 'NGN' || payment.amount < planPrice - credit) return 'underpaid'
  return 'activate'
}
