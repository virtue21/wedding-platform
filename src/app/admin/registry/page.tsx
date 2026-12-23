import { redirect } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import AdminRegistryTabs from './AdminRegistryTabs'
import SectionGuide from '@/components/SectionGuide'
import { Gift, TriangleAlert } from 'lucide-react'
import type { RegistryItem, GiftClaim, CashGiftReceipt } from '@/lib/supabase/database.types'

type ItemWithClaims = RegistryItem & { gift_claims: GiftClaim[] }

export default async function RegistryPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: wedding } = await supabase
    .from('weddings').select('id').eq('user_id', user.id).single()

  if (!wedding) {
    return (
      <div className="text-center py-24">
        <Gift size={40} className="mx-auto mb-4 text-stone-300" />
        <h2 className="font-serif text-2xl text-stone-800 mb-2">Set up your wedding first</h2>
        <Link href="/setup" className="btn-primary">Go to Setup</Link>
      </div>
    )
  }

  const [itemsResult, receiptsResult, subResult, methodsResult, activePlansResult, catalogResult, prefsResult] = await Promise.all([
    supabase
      .from('registry_items')
      .select('*, gift_claims(*)')
      .eq('wedding_id', wedding.id)
      .order('sort_order'),

    supabase
      .from('cash_gift_receipts')
      .select('*')
      .eq('wedding_id', wedding.id)
      .order('submitted_at', { ascending: false }),

    supabase
      .from('wedding_subscriptions')
      .select('plan_id, plans(registry_item_cap)')
      .eq('wedding_id', wedding.id)
      .eq('status', 'active')
      .single(),

    supabase
      .from('wedding_payment_methods')
      .select('currency')
      .eq('wedding_id', wedding.id),

    supabase.from('plans').select('id', { count: 'exact', head: true }).eq('is_active', true),

    supabase.from('registry_catalog').select('category').eq('is_active', true).order('sort_order'),

    supabase.from('wedding_registry_preferences').select('*').eq('wedding_id', wedding.id).maybeSingle(),
  ])

  const noActivePlans = (activePlansResult.count ?? 0) === 0
  const rawRegistryCap = (subResult.data as { plans?: { registry_item_cap?: number | null } } | null)?.plans?.registry_item_cap ?? null
  // If no plans are active in the system, remove all limits
  const registryCap = noActivePlans ? null : rawRegistryCap
  const catalogCategories = Array.from(new Set((catalogResult.data ?? []).map(c => c.category)))
  const availableCurrencies = Array.from(new Set((methodsResult.data ?? []).map(m => m.currency).filter(Boolean))) as string[]
  const itemCount = (itemsResult.data ?? []).length
  const atRegistryCap = registryCap !== null && itemCount >= registryCap

  // Receipts show guests' bank details, so the bucket is private. Rows come
  // from the couple's own RLS-scoped query above; each gets a one-hour link.
  const receipts = (receiptsResult.data ?? []) as CashGiftReceipt[]
  const pathOf = (url: string) => decodeURIComponent(url.split('/cash-receipts/')[1]?.split('?')[0] ?? '')
  const paths = receipts.map(r => pathOf(r.receipt_url)).filter(p => p.startsWith(`${wedding.id}/`))
  const signed = new Map<string, string>()
  if (paths.length) {
    const { data, error } = await createAdminClient().storage.from('cash-receipts').createSignedUrls(paths, 3600)
    if (error) console.error('[registry] could not sign receipt links:', error.message)
    for (const s of data ?? []) if (s.path && s.signedUrl) signed.set(s.path, s.signedUrl)
  }
  const receiptsWithLinks = receipts.map(r => ({ ...r, receipt_url: signed.get(pathOf(r.receipt_url)) ?? r.receipt_url }))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-stone-800 mb-1">Gift Registry</h1>
        <p className="text-stone-400 text-sm">Manage gift items and track cash transfers from guests</p>
      </div>

      <SectionGuide
        id="registry"
        icon={<Gift size={18} />}
        title="How the registry works"
        body="Add items you'd love as gifts. For each item, guests can either buy it directly (if you add a shop link) or send the cash equivalent to your bank account. Add your bank details in Setup so guests can see where to transfer to."
        tip="Add a variety of price points — not everyone has the same budget. Items stay visible even after they're fully claimed."
      />

      {atRegistryCap && (
        <div className="p-4 bg-amber-50 border border-amber-100 rounded-2xl text-sm text-amber-700 flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5"><TriangleAlert size={15} /> You&apos;ve reached your plan limit of {registryCap} registry items. Upgrade to add more.</span>
          <Link href="/admin/plans" className="text-amber-700 font-medium underline whitespace-nowrap">Upgrade →</Link>
        </div>
      )}

      <AdminRegistryTabs
        items={(itemsResult.data ?? []) as ItemWithClaims[]}
        receipts={receiptsWithLinks}
        atRegistryCap={atRegistryCap}
        registryCap={registryCap}
        availableCurrencies={availableCurrencies}
        catalogCategories={catalogCategories}
        registryPrefs={prefsResult.data ?? null}
      />
    </div>
  )
}
