import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import type { Database } from './database.types'

const LAST_ACTIVE_COOKIE = 'nemi_last_active'
const IDLE_LIMIT_MS = 7 * 24 * 60 * 60 * 1000 // 7 days without activity

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // A cold or struggling database must not hang every request until the
  // platform kills the middleware with a 504. Cap the wait and treat a
  // timeout as "not signed in" — worst case someone is asked to log in again.
  const user = await Promise.race([
    supabase.auth.getUser().then(res => res.data.user),
    new Promise<null>(resolve => setTimeout(() => resolve(null), 5000)),
  ])

  const { pathname } = request.nextUrl

  const isAdminRoute = pathname.startsWith('/admin') || pathname.startsWith('/setup')
  const isAuthRoute = pathname.startsWith('/auth')

  // Supabase refreshes the session on every visit, so on its own a couple
  // who never signs out stays signed in forever. Enforce an inactivity
  // limit here: if a signed-in user comes back after IDLE_LIMIT_MS with no
  // activity, end the session and make them sign in again.
  if (user) {
    const lastActive = Number(request.cookies.get(LAST_ACTIVE_COOKIE)?.value)
    if (lastActive && Date.now() - lastActive > IDLE_LIMIT_MS) {
      await supabase.auth.signOut()
      const url = request.nextUrl.clone()
      url.pathname = '/auth/login'
      url.search = `?error=${encodeURIComponent('You were signed out after a period of inactivity. Please sign in again.')}`
      const redirect = NextResponse.redirect(url)
      // Carry over the cleared auth cookies that signOut() just set
      supabaseResponse.cookies.getAll().forEach(c => redirect.cookies.set(c))
      redirect.cookies.delete(LAST_ACTIVE_COOKIE)
      return redirect
    }
    supabaseResponse.cookies.set(LAST_ACTIVE_COOKIE, String(Date.now()), {
      httpOnly: true, sameSite: 'lax', path: '/', secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 * 60,
    })
  }

  if (isAdminRoute && !user) {
    const url = request.nextUrl.clone()
    url.pathname = '/auth/login'
    return NextResponse.redirect(url)
  }

  // Allow reset-password page even when logged in — session was just established
  // by exchangeCodeForSession and the user still needs to set their new password.
  if (isAuthRoute && user && pathname !== '/auth/reset-password') {
    const url = request.nextUrl.clone()
    url.pathname = '/admin'
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}
