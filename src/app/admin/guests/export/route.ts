import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import type { Guest, RelationshipCategory } from '@/lib/supabase/database.types'

// Quote every cell, and neutralise values a spreadsheet would run as a
// formula (=, +, -, @, tab, CR) by prefixing an apostrophe.
// Phone numbers are validated E.164 (+234…) so they skip the prefix.
function cell(v: string | null | undefined, trusted = false): string {
  let t = v ?? ''
  if (!trusted && /^[=+\-@\t\r]/.test(t)) t = `'${t}`
  return `"${t.replace(/"/g, '""')}"`
}

export async function GET() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: wedding } = await supabase
    .from('weddings')
    .select('id')
    .eq('user_id', user.id)
    .single()

  if (!wedding) redirect('/setup')

  const { data: guests } = await supabase
    .from('guests')
    .select('*, relationship_categories(label)')
    .eq('wedding_id', wedding.id)
    .eq('is_removed', false)
    .order('created_at') as { data: (Guest & { relationship_categories: Pick<RelationshipCategory, 'label'> | null })[] | null }

  const rows = [
    ['Full Name', 'Phone', 'Email', 'Side', 'Category', 'RSVP Date'].join(','),
    ...(guests ?? []).map(g => [
      cell(g.full_name),
      cell(g.phone, true),
      cell(g.email),
      cell(g.side),
      cell(g.relationship_categories?.label),
      cell(new Date(g.rsvp_date).toLocaleDateString()),
    ].join(',')),
  ].join('\n')

  return new Response(rows, {
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': 'attachment; filename="guest-list.csv"',
    },
  })
}
