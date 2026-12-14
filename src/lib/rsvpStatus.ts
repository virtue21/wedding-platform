import { createAdminClient } from '@/lib/supabase/admin'

export type RsvpClosedReason = 'deadline' | 'full' | null

/**
 * Whether RSVP has closed on its own: the reply-by date has passed, or the
 * couple's limit (or their plan's guest cap) has been reached.
 * Uses the service role because the public can't read the guests table, so a
 * guest-side count would always come back as zero. Server-side only.
 */
export async function getRsvpClosedReason(
  wedding: { id: string; rsvp_limit: number | null; rsvp_deadline: string | null },
  guestCap: number | null,
): Promise<RsvpClosedReason> {
  // Open through the whole of the reply-by date, Nigerian time
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date())
  if (wedding.rsvp_deadline && today > wedding.rsvp_deadline) return 'deadline'

  const caps = [wedding.rsvp_limit, guestCap].filter((n): n is number => n != null)
  if (caps.length === 0) return null

  const { count, error } = await createAdminClient()
    .from('guests')
    .select('id', { count: 'exact', head: true })
    .eq('wedding_id', wedding.id)
    .eq('is_removed', false)
  if (error) throw new Error(`Could not count guests: ${error.message}`)

  return (count ?? 0) >= Math.min(...caps) ? 'full' : null
}
