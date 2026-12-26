'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { SUPERADMIN_COOKIE, SUPERADMIN_COOKIE_MAX_AGE, createPendingToken, createSessionToken, isValidPending } from '@/lib/superadmin-session'
import { TOO_MANY, clientIp, withinLimit } from '@/lib/abuse'
import { validTotp } from '@/lib/totp'
import { logAudit } from '@/lib/audit'

// Turn Supabase auth errors into plain messages. Raw provider text is never
// shown or put in the URL; unknown errors get a generic message and are logged.
function friendlyAuthError(raw: string, where: string): string {
  const m = raw.toLowerCase()
  if (m.includes('security purposes') || m.includes('rate limit') || m.includes('too many') || /after \d+ seconds/.test(m))
    return 'Too many attempts. Please wait a minute and try again.'
  if (m.includes('invalid login credentials')) return 'Incorrect email or password.'
  if (m.includes('email not confirmed')) return 'Please confirm your email address before signing in. Check your inbox.'
  if (m.includes('already registered') || m.includes('already exists')) return 'An account with this email already exists. Sign in instead.'
  if (m.includes('password') && (m.includes('at least') || m.includes('weak') || m.includes('characters')))
    return 'Please choose a stronger password (at least 8 characters).'
  if (m.includes('invalid') && m.includes('email')) return 'Please enter a valid email address.'
  console.error(`[auth:${where}]`, raw)
  return 'Something went wrong. Please try again.'
}

export async function signUp(formData: FormData) {
  const supabase = createClient()

  const email = formData.get('email') as string
  const password = formData.get('password') as string
  const bride_name = formData.get('bride_name') as string
  const groom_name = formData.get('groom_name') as string

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { bride_name, groom_name },
    },
  })

  if (error) {
    const msg = friendlyAuthError(error.message, 'signup')
    return redirect(`/auth/signup?error=${encodeURIComponent(msg)}`)
  }

  // An existing email gets no session and no error, so it lands on the same
  // "check your inbox" screen as a new one
  // Supabase returns a session immediately if email confirmation is disabled.
  // If confirmation is enabled, session is null — show the check-your-email screen.
  if (!data.session) {
    return redirect(`/auth/confirm?email=${encodeURIComponent(email)}`)
  }

  revalidatePath('/', 'layout')
  redirect('/setup')
}

const PENDING_COOKIE = 'sa_pending'
const cookieBase = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const }

async function startSuperadminSession(): Promise<never> {
  cookies().set(SUPERADMIN_COOKIE, await createSessionToken(), {
    ...cookieBase, maxAge: SUPERADMIN_COOKIE_MAX_AGE, path: '/superadmin',
  })
  await logAudit({ actorType: 'superadmin' as never, action: 'superadmin.login', detail: { ip: clientIp() } })
  redirect('/superadmin')
}

export async function verifyAdminCode(formData: FormData) {
  const secret = process.env.SUPERADMIN_TOTP_SECRET
  const ok = secret
    && await withinLimit(`totp:${clientIp()}`, 6, 900)
    && await isValidPending(cookies().get(PENDING_COOKIE)?.value)
    && validTotp(secret, String(formData.get('code') ?? ''))
  if (!ok) return redirect(`/auth/login?error=${encodeURIComponent('That code was not right. Please sign in again.')}`)
  cookies().set(PENDING_COOKIE, '', { ...cookieBase, maxAge: 0, path: '/auth' })
  await startSuperadminSession()
}

export async function login(formData: FormData) {
  const email = formData.get('email') as string
  const password = formData.get('password') as string

  // Counted here, not only in middleware: a server action can be posted to any path
  if (!(await withinLimit(`login:${clientIp()}`, 20, 900))) {
    return redirect(`/auth/login?error=${encodeURIComponent(TOO_MANY)}`)
  }

  // Superadmin shortcut — no Supabase account needed
  if (
    email === process.env.SUPERADMIN_EMAIL &&
    password === process.env.SUPERADMIN_PASSWORD
  ) {
    if (process.env.SUPERADMIN_TOTP_SECRET) {
      cookies().set(PENDING_COOKIE, await createPendingToken(), { ...cookieBase, maxAge: 300, path: '/auth' })
      redirect('/auth/verify-admin')
    }
    await startSuperadminSession()
  }

  const supabase = createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    const msg = friendlyAuthError(error.message, 'login')
    return redirect(`/auth/login?error=${encodeURIComponent(msg)}`)
  }

  revalidatePath('/', 'layout')
  redirect('/admin')
}

export async function forgotPassword(formData: FormData) {
  const supabase = createClient()

  const email = formData.get('email') as string
  const origin = process.env.NEXT_PUBLIC_APP_URL
    ?? process.env.PAYSTACK_CALLBACK_BASE_URL
    ?? 'https://nemiplanner.xyz'

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=/auth/reset-password`,
  })

  if (error) {
    // Rate-limit hits get a friendly note; anything else shows the same
    // "check your inbox" success so this form can't be used to probe emails.
    const msg = friendlyAuthError(error.message, 'forgot-password')
    if (msg.startsWith('Too many')) return redirect(`/auth/forgot-password?error=${encodeURIComponent(msg)}`)
    return redirect('/auth/forgot-password?success=1')
  }

  redirect('/auth/forgot-password?success=1')
}

export async function signOut() {
  const supabase = createClient()
  await supabase.auth.signOut()
  revalidatePath('/', 'layout')
  redirect('/auth/login')
}
