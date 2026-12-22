import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { thankYouContent, buildThankYouEmail } from '@/lib/thankYou'

export const dynamic = 'force-dynamic'

// What this couple's guests would receive
export async function GET() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')
  const { data: wedding } = await supabase
    .from('weddings')
    .select('id, user_id, slug, wedding_date, cover_image_url, dress_code')
    .eq('user_id', user.id)
    .single()
  if (!wedding) redirect('/setup')

  const content = await thankYouContent(wedding)
  return new Response(buildThankYouEmail({ ...content, guestName: 'Guest' }), {
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  })
}
