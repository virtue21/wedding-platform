import { createAdminClient } from '@/lib/supabase/admin'
import { getCoupleNames } from '@/lib/coupleNames'
import { NextResponse } from 'next/server'

// RFC 5545 text escaping for SUMMARY / LOCATION values.
const icsText = (v: string) => v.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

export async function GET(
  _req: Request,
  { params }: { params: { weddingId: string } }
) {
  const supabase = createAdminClient()

  const { data: wedding } = await supabase
    .from('weddings')
    .select('user_id, wedding_date, venue_name, venue_address')
    .eq('id', params.weddingId)
    .single()

  if (!wedding) return new NextResponse('Not found', { status: 404 })

  // Guests can't read user_profiles, so a direct query here put "Bride &
  // Groom's Wedding" in every guest's calendar.
  const { brideName, groomName } = await getCoupleNames(wedding.user_id)

  // Build .ics — all-day event
  const dateStr = wedding.wedding_date.replace(/-/g, '')
  // DTEND is exclusive for all-day events: it must be the following day
  const endStr = new Date(Date.parse(`${wedding.wedding_date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10).replace(/-/g, '')
  const summary  = `${brideName} & ${groomName}'s Wedding`
  const location = [wedding.venue_name, wedding.venue_address].filter(Boolean).join(', ')
  const now      = new Date().toISOString().replace(/[-:.]/g, '').slice(0, 15) + 'Z'

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//NemiPlanner//Wedding//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${params.weddingId}@nemiplanner.xyz`,
    `DTSTAMP:${now}`,
    `DTSTART;VALUE=DATE:${dateStr}`,
    `DTEND;VALUE=DATE:${endStr}`,
    `SUMMARY:${icsText(summary)}`,
    location ? `LOCATION:${icsText(location)}` : '',
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean).join('\r\n')

  return new NextResponse(ics, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `inline; filename="wedding.ics"`,
    },
  })
}
