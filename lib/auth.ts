import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { ensureSuperAdminSchema } from '@/lib/super-admin-db'
import { getServiceClient } from '@/lib/supabase/server'
import { ROLE_REDIRECT } from '@/lib/constants'

export interface AuthenticatedUser {
  id: string
  role: string
  agencyId: string | null
  agencyStatus: string | null
  agencyVerified: boolean
  brandId: string | null
  firstName: string | null
  lastName: string | null
  email: string | null
  phone: string | null
  sessionId: string | null
}

export type SuperAdminUser = AuthenticatedUser & {
  role: 'super_admin'
}

export type AgencyOwner = AuthenticatedUser & {
  role: 'agency_owner'
  agencyId: string
}

export type EmployeeUser = AuthenticatedUser & {
  role: 'employee'
  agencyId: string
}

export function isAgencyApproved(user: { agencyStatus?: string | null }): boolean {
  return user.agencyStatus === 'approved'
}

function getSafeRoleRedirect(role?: string | null): string {
  if (role && Object.hasOwn(ROLE_REDIRECT, role)) {
    return ROLE_REDIRECT[role]
  }
  return '/agency'
}

// Token doğrulandıktan sonra Supabase JWT payload'undan session_id okur
function extractSessionIdFromVerifiedJwt(accessToken: string): string | null {
  try {
    const parts = accessToken.split('.')
    if (parts.length !== 3 || !parts[1]) return null
    const payloadJson = Buffer.from(parts[1], 'base64url').toString('utf8')
    const payload = JSON.parse(payloadJson) as { session_id?: unknown }
    return typeof payload.session_id === 'string' && payload.session_id.length > 0
      ? payload.session_id
      : null
  } catch {
    return null
  }
}

type AuthResolveStatus =
  | { status: 'ok'; user: AuthenticatedUser }
  | { status: 'no_token' | 'invalid_token' | 'inactive_user' | 'blocked_agency'; user: null }

async function resolveAuthenticatedSession(): Promise<AuthResolveStatus> {
  const cookieStore = await cookies()
  const accessToken = cookieStore.get('sb-access-token')?.value

  if (!accessToken) {
    return { status: 'no_token', user: null }
  }

  const serviceClient = getServiceClient()
  const { data: authData, error: authError } = await serviceClient.auth.getUser(accessToken)

  if (authError || !authData.user) {
    return { status: 'invalid_token', user: null }
  }

  await ensureSuperAdminSchema()

  const profile = await prisma.profiles.findUnique({
    where: { id: authData.user.id },
    select: {
      id: true,
      role: true,
      agency_id: true,
      brand_id: true,
      first_name: true,
      last_name: true,
      is_active: true,
      agencies: {
        select: {
          status: true,
          is_verified: true,
        },
      },
    },
  })

  if (!profile || profile.is_active === false) {
    return { status: 'inactive_user', user: null }
  }

  if (
    profile.agencies &&
    (profile.agencies.status === 'suspended' || profile.agencies.status === 'rejected')
  ) {
    return { status: 'blocked_agency', user: null }
  }

  const agencyStatus = profile.agencies?.status ?? null
  const agencyVerified =
    agencyStatus === 'approved' && Boolean(profile.agencies?.is_verified)

  return {
    status: 'ok',
    user: {
      id: profile.id,
      role: profile.role,
      agencyId: profile.agency_id,
      agencyStatus,
      agencyVerified,
      brandId: profile.brand_id,
      firstName: profile.first_name,
      lastName: profile.last_name,
      email: authData.user.email ?? null,
      phone: authData.user.phone || (authData.user.user_metadata?.phone as string) || null,
      sessionId: extractSessionIdFromVerifiedJwt(accessToken),
    },
  }
}

// Access token, profil ve ajans durumunu birlikte doğrular.
export async function getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
  const resolved = await resolveAuthenticatedSession()
  return resolved.user
}

export async function requireAuthenticatedUser(): Promise<AuthenticatedUser> {
  const resolved = await resolveAuthenticatedSession()

  if (!resolved.user) {
    if (resolved.status === 'no_token' || resolved.status === 'invalid_token') {
      const cookieStore = await cookies()
      const refreshToken = cookieStore.get('sb-refresh-token')?.value
      if (refreshToken) {
        const role = cookieStore.get('user-role')?.value
        const destination = getSafeRoleRedirect(role)
        redirect(`/auth/refresh?next=${encodeURIComponent(destination)}`)
      }
    }
    redirect('/login')
  }

  return resolved.user
}

export async function requireRole(role: string): Promise<AuthenticatedUser> {
  const user = await requireAuthenticatedUser()

  if (user.role !== role) {
    redirect(Object.hasOwn(ROLE_REDIRECT, user.role) ? ROLE_REDIRECT[user.role] : '/login')
  }

  return user
}

export async function getSuperAdmin(): Promise<SuperAdminUser | null> {
  const user = await getAuthenticatedUser()

  if (!user || user.role !== 'super_admin') {
    return null
  }

  return { ...user, role: 'super_admin' }
}

export async function requireSuperAdmin(): Promise<SuperAdminUser> {
  const user = await requireRole('super_admin')
  return { ...user, role: 'super_admin' }
}

export async function getAgencyOwner(): Promise<AgencyOwner | null> {
  const user = await getAuthenticatedUser()

  if (!user || user.role !== 'agency_owner' || !user.agencyId) {
    return null
  }

  return { ...user, role: 'agency_owner', agencyId: user.agencyId }
}

export async function getApprovedAgencyOwner(): Promise<AgencyOwner | null> {
  const owner = await getAgencyOwner()
  if (!owner || owner.agencyStatus !== 'approved') {
    return null
  }
  return owner
}

export async function requireAgencyOwner(): Promise<AgencyOwner> {
  const user = await requireRole('agency_owner')

  if (!user.agencyId) {
    redirect('/login')
  }

  return { ...user, role: 'agency_owner', agencyId: user.agencyId }
}

export async function getEmployee(): Promise<EmployeeUser | null> {
  const user = await getAuthenticatedUser()

  if (!user || user.role !== 'employee' || !user.agencyId) {
    return null
  }

  return { ...user, role: 'employee', agencyId: user.agencyId }
}

export async function requireEmployee(): Promise<EmployeeUser> {
  const user = await requireRole('employee')

  if (!user.agencyId) {
    redirect('/login')
  }

  return { ...user, role: 'employee', agencyId: user.agencyId }
}
