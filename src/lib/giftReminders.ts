import { createClient } from '@supabase/supabase-js'
import { getCoupleNames } from '@/lib/coupleNames'
import { buildGiftReminderEmail, type GiftReminderData } from '@/lib/email/giftReminderEmail'

export const FIRST_DAY = 5    // reminders start this many days before
export const SECOND_DAY = 3   // follow-up, for guest lists that fit in one day
export const DAILY_LIMIT = 100 // Resend's free plan allows 100 emails a day, so this leaves no room for other mail

// Untyped on purpose: the columns and table from migration 029 are new
const db = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
})

export function daysUntil(date: string) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date())
  return Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000)
}

/** Midnight today in Lagos (UTC+1, no daylight saving), as an ISO time. */
export function lagosDayStart() {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date())
  return new Date(`${today}T00:00:00+01:00`).toISOString()
}

const symbol: Record<string, string> = { NGN: '₦', USD: '$', GBP: '£', EUR: '€' }

/** Everything in the email apart from who it is addressed to. */
export async function giftReminderContent(
  wedding: { id: string; user_id: string; slug: string; wedding_date: string; cover_image_url: string | null; dress_code: string | null },
): Promise<Omit<GiftReminderData, 'guestName' | 'daysToGo'>> {
  const sb = db()
  const [names, items, accounts] = await Promise.all([
    getCoupleNames(wedding.user_id),
    sb.from('registry_items').select('name, price, currency, quantity_needed, quantity_claimed')
      .eq('wedding_id', wedding.id).order('sort_order'),
    sb.from('wedding_payment_methods').select('currency, bank_name, account_number, account_name')
      .eq('wedding_id', wedding.id).order('sort_order'),
  ])
  if (items.error || accounts.error) throw new Error((items.error ?? accounts.error)!.message)

  return {
    ...names,
    weddingDate: wedding.wedding_date,
    coverImageUrl: wedding.cover_image_url,
    dressCode: wedding.dress_code,
    registryUrl: `${process.env.NEXT_PUBLIC_APP_URL ?? 'https://nemiplanner.xyz'}/${wedding.slug}/registry`,
    items: (items.data ?? [])
      .filter(i => i.quantity_claimed < i.quantity_needed)
      .map(i => ({ name: i.name, price: `${symbol[i.currency] ?? '₦'}${Number(i.price).toLocaleString('en-NG')}` })),
    accounts: (accounts.data ?? [])
      .filter(a => a.account_number)
      .map(a => ({ bankName: a.bank_name ?? '', accountNumber: a.account_number, accountName: a.account_name ?? '', currency: a.currency })),
  }
}

export { buildGiftReminderEmail }
