import type { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'
import { ROLE_REDIRECT } from '@/lib/constants'

const PROTECTED_PREFIXES = ['/admin', '/agency', '/employee', '/customer', '/client']
const AUTH_ROUTES = ['/login', '/register']

function hasValidRoleKey(role?: string | null): role is string {
  return typeof role === 'string' && Object.hasOwn(ROLE_REDIRECT, role)
}

async function verifySupabaseToken(token: string): Promise<boolean> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!supabaseUrl || !supabaseAnonKey || !token) return false

  try {
    const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: supabaseAnonKey,
      },
      cache: 'no-store',
    })
    return response.ok
  } catch {
    return false
  }
}

// Rotaları ve oturumları korur
export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const token = request.cookies.get('sb-access-token')?.value
  const role = request.cookies.get('user-role')?.value

  const isProtected = PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  const isAuthRoute = AUTH_ROUTES.some((route) => pathname.startsWith(route))

  // 1. Korumalı rotaya erişen kullanıcıların oturum ve rol denetimi
  if (isProtected) {
    if (!token) {
      const refreshToken = request.cookies.get('sb-refresh-token')?.value
      if (refreshToken) {
        const refreshUrl = new URL('/auth/refresh', request.url)
        refreshUrl.searchParams.set('next', pathname)
        return NextResponse.redirect(refreshUrl)
      }

      const loginUrl = new URL('/login', request.url)
      loginUrl.searchParams.set('from', pathname)
      return NextResponse.redirect(loginUrl)
    }

    // 1.5. Token Doğrulama (Edge uyumlu Supabase Auth API çağrısı)
    const isValidToken = await verifySupabaseToken(token)

    // Token geçersizse (süresi dolmuş, manipüle edilmiş vb.)
    if (!isValidToken) {
      const refreshToken = request.cookies.get('sb-refresh-token')?.value
      if (refreshToken) {
        const refreshUrl = new URL('/auth/refresh', request.url)
        refreshUrl.searchParams.set('next', pathname)
        return NextResponse.redirect(refreshUrl)
      }

      const loginUrl = new URL('/login', request.url)
      loginUrl.searchParams.set('from', pathname)
      return NextResponse.redirect(loginUrl)
    }

    // Token var ancak rol çerezi eksik veya geçersizse (prototype key'leri dahil) girişe yönlendir
    if (!hasValidRoleKey(role)) {
      const loginUrl = new URL('/login', request.url)
      loginUrl.searchParams.set('from', pathname)
      return NextResponse.redirect(loginUrl)
    }

    // 2. Korumalı rotaya erişen oturumlu kullanıcıların rol yönlendirmesi (kesin doğrulama Server Component katmanında)
    const defaultHome = ROLE_REDIRECT[role]

    if (pathname.startsWith('/admin') && role !== 'super_admin') {
      return NextResponse.redirect(new URL(defaultHome, request.url))
    }
    if (pathname.startsWith('/agency') && role !== 'agency_owner') {
      return NextResponse.redirect(new URL(defaultHome, request.url))
    }
    if (pathname.startsWith('/employee') && role !== 'employee') {
      return NextResponse.redirect(new URL(defaultHome, request.url))
    }
    if ((pathname.startsWith('/customer') || pathname.startsWith('/client')) && role !== 'customer') {
      return NextResponse.redirect(new URL(defaultHome, request.url))
    }
  }

  // 3. Zaten geçerli oturum açmış kullanıcının giriş/kayıt sayfalarına gitmesini önle
  if (isAuthRoute && token && hasValidRoleKey(role)) {
    const isValidToken = await verifySupabaseToken(token)
    if (isValidToken) {
      const destination = ROLE_REDIRECT[role]
      return NextResponse.redirect(new URL(destination, request.url))
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api/).*)'],
}
