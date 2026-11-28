import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

// Service-role client. Server-only: bypasses RLS, so every query made with
// it must scope itself (e.g. by wedding_id) before returning data.
export function createAdminClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  )
}
