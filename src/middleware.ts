import { type NextRequest, NextResponse } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'
import { isValidSession, SUPERADMIN_COOKIE } from '@/lib/superadmin-session'
import { rateLimited } from '@/lib/rateLimit'

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Rate-limit every write (form posts, server actions, API calls) per IP.
  // Paystack's webhook is server-to-server and signature-checked, so exempt.
  if (request.method !== 'GET' && request.method !== 'HEAD' && pathname !== '/api/paystack/webhook') {
    const ip = request.ip ?? request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown'
    const isAuth = pathname.startsWith('/auth')
    if (rateLimited(`${isAuth ? 'auth' : 'w'}:${ip}`, isAuth ? 10 : 60, 60_000)) {
      return new NextResponse('Too many requests. Please wait a minute and try again.', {
        status: 429, headers: { 'Retry-After': '60' },
      })
    }
  }

  // Superadmin routes — protected by session cookie, no Supabase involved
  if (pathname.startsWith('/superadmin')) {
    const session = request.cookies.get(SUPERADMIN_COOKIE)
    if (!(await isValidSession(session?.value))) {
      return NextResponse.redirect(new URL('/auth/login', request.url))
    }
    return NextResponse.next()
  }

  // Only routes that actually gate on a session need Supabase. Guest pages,
  // the landing page and API routes don't — and making them wait on an auth
  // round-trip means a slow database takes the public site down with it.
  const needsSession =
    pathname.startsWith('/admin') ||
    pathname.startsWith('/setup') ||
    pathname.startsWith('/auth')

  if (!needsSession) return NextResponse.next()

  return updateSession(request)
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
