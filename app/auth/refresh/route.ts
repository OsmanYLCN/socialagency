import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { getAnonClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'

function getCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge,
  }
}

function clearAuthCookies(response: NextResponse) {
  response.cookies.delete('sb-access-token')
  response.cookies.delete('sb-refresh-token')
  response.cookies.delete('user-role')
  response.cookies.delete('user-id')
  response.cookies.delete('user-name')
  response.cookies.delete('user-email')
  response.cookies.delete('user-phone')
  response.cookies.delete('user-avatar')
  response.cookies.delete('agency-id')
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const cookieStore = await cookies()
  const refreshToken = cookieStore.get('sb-refresh-token')?.value
  const requestedDestination = url.searchParams.get('next') || '/login'

  let destination = '/login'
  if (
    requestedDestination.startsWith('/') &&
    !requestedDestination.startsWith('//') &&
    !requestedDestination.startsWith('/\\')
  ) {
    try {
      const parsed = new URL(requestedDestination, url.origin)
      if (parsed.origin === url.origin) {
        destination = `${parsed.pathname}${parsed.search}`
      }
    } catch {
      destination = '/login'
    }
  }

  if (!refreshToken) {
    return NextResponse.redirect(new URL('/login', url.origin))
  }

  const supabase = getAnonClient()
  const { data, error } = await supabase.auth.refreshSession({ refresh_token: refreshToken })

  if (error || !data.session || !data.user) {
    const response = NextResponse.redirect(new URL('/login', url.origin))
    clearAuthCookies(response)
    return response
  }

  const profile = await prisma.profiles.findUnique({
    where: { id: data.user.id },
    select: {
      role: true,
      agency_id: true,
      is_active: true,
      agencies: { select: { status: true } },
    },
  })

  const isAgencyBlocked =
    profile?.agencies?.status === 'suspended' || profile?.agencies?.status === 'rejected'

  if (!profile || profile.is_active === false || isAgencyBlocked) {
    const response = NextResponse.redirect(new URL('/login', url.origin))
    clearAuthCookies(response)
    return response
  }

  const response = NextResponse.redirect(new URL(destination, url.origin))
  response.cookies.set('sb-access-token', data.session.access_token, getCookieOptions(60 * 60 * 24 * 7))
  response.cookies.set('sb-refresh-token', data.session.refresh_token, getCookieOptions(60 * 60 * 24 * 30))
  response.cookies.set('user-role', profile.role, getCookieOptions(60 * 60 * 24 * 7))
  if (profile.agency_id) {
    response.cookies.set('agency-id', profile.agency_id, getCookieOptions(60 * 60 * 24 * 7))
  } else {
    response.cookies.delete('agency-id')
  }
  return response
}
