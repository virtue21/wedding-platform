import type { createClient } from '@/lib/supabase/server'

// The signed-in couple's wedding id, or null. Actions use it to scope every
// write to their own wedding as a second layer behind RLS.
export async function myWeddingId(supabase: ReturnType<typeof createClient>): Promise<string | null> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const { data } = await supabase.from('weddings').select('id').eq('user_id', user.id).maybeSingle()
  return data?.id ?? null
}
