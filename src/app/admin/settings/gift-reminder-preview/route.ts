import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { giftReminderContent, buildGiftReminderEmail } from '@/lib/giftReminders'

export const dynamic = 'force-dynamic'

// What this couple's guests would receive, built from their own registry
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

  const content = await giftReminderContent(wedding)
  return new Response(buildGiftReminderEmail({ ...content, guestName: 'Guest', daysToGo: 5 }), {
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  })
}
