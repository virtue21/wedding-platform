'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { myWeddingId } from '@/lib/myWedding'
import { getWeddingPlanInfo } from '@/lib/plans'
import { redirect } from 'next/navigation'

export async function saveTable(formData: FormData) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: wedding } = await supabase.from('weddings').select('id').eq('user_id', user.id).single()
  if (!wedding) return

  const id = formData.get('id') as string | null
  const label = formData.get('label') as string
  const capacity = parseInt(formData.get('capacity') as string)
  const sort_order = parseInt(formData.get('sort_order') as string) || 0
  const category_id = (formData.get('category_id') as string) || null
  const subcategory_id = (formData.get('subcategory_id') as string) || null

  if (id) {
    await supabase.from('seat_tables').update({ label, capacity }).eq('id', id).eq('wedding_id', wedding.id)
  } else {
    if ((await getWeddingPlanInfo(wedding.id)).atCap.tables) return
    await supabase.from('seat_tables').insert({ wedding_id: wedding.id, label, capacity, sort_order, category_id, subcategory_id })
  }
  revalidatePath('/admin/tables')
}

export async function deleteTable(id: string) {
  const supabase = createClient()
  const wid = await myWeddingId(supabase)
  if (!wid) return
  await supabase.from('seat_tables').delete().eq('id', id).eq('wedding_id', wid)
  revalidatePath('/admin/tables')
}

export async function assignGuestToTable(guestId: string, tableId: string | null) {
  const supabase = createClient()
  const wid = await myWeddingId(supabase)
  if (!wid) return
  if (tableId) {
    const { data: t } = await supabase.from('seat_tables').select('id').eq('id', tableId).eq('wedding_id', wid).maybeSingle()
    if (!t) return
  }
  await supabase.from('guests').update({ table_id: tableId }).eq('id', guestId).eq('wedding_id', wid)
  revalidatePath('/admin/tables')
}
