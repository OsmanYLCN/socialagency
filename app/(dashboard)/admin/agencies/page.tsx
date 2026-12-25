import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { requireSuperAdmin } from '@/lib/auth'
import { ensureSuperAdminSchema } from '@/lib/super-admin-db'
import { isValidUuid } from '@/lib/validation'
import {
  AdminAgenciesClientView,
  type AdminAgencyItem,
} from './_components/AdminAgenciesClientView'

export const metadata: Metadata = {
  title: 'Ajanslar & Onay Merkezi – SMAUP',
  description: 'Kayıtlı ajansları inceleyin, başvuruları onaylayın, Mavi Tik rozetlerini yönetin.',
}

function getSocialStr(obj: Record<string, unknown>, key: string): string | null {
  const v = obj[key]
  return typeof v === 'string' && v.trim() ? v.trim() : null
}

export default async function AdminAgenciesPage(props: {
  searchParams: Promise<{ tab?: string; agencyId?: string }>
}) {
  await requireSuperAdmin()
  await ensureSuperAdminSchema()

  const searchParams = await props.searchParams
  const initialTab =
    searchParams?.tab === 'pending' ||
    searchParams?.tab === 'approved' ||
    searchParams?.tab === 'suspended' ||
    searchParams?.tab === 'rejected' ||
    searchParams?.tab === 'all'
      ? searchParams.tab
      : 'all'
  const initialAgencyId = isValidUuid(searchParams?.agencyId) ? searchParams.agencyId : undefined

  const agenciesRaw = await prisma.agencies.findMany({
    include: {
      profiles: {
        select: {
          id: true,
          role: true,
          first_name: true,
          last_name: true,
          is_active: true,
          users: { select: { email: true } },
        },
      },
      _count: {
        select: {
          brands: true,
          tasks: true,
          profiles: true,
        },
      },
    },
    orderBy: [{ created_at: 'desc' }],
  })

  const agencies: AdminAgencyItem[] = agenciesRaw.map((a) => {
    const owner = a.profiles.find((p) => p.role === 'agency_owner')
    const employeesCount = a.profiles.filter((p) => p.role === 'employee').length
    const social =
      a.social_media && typeof a.social_media === 'object' && !Array.isArray(a.social_media)
        ? (a.social_media as Record<string, unknown>)
        : {}

    return {
      id: a.id,
      name: a.name,
      status: a.status ?? 'pending',
      isVerified: Boolean(a.status === 'approved' && a.is_verified),
      verifiedAt: a.verified_at ? a.verified_at.toISOString() : null,
      rejectionReason: a.rejection_reason ?? null,
      adminNotes: a.admin_notes ?? '',
      planTier: a.plan_tier ?? 'trial',
      planExpiresAt: a.plan_expires_at ? a.plan_expires_at.toISOString() : null,
      maxBrands: a.max_brands ?? null,
      maxEmployees: a.max_employees ?? null,
      contactEmail: a.contact_email,
      contactPhone: a.contact_phone ?? null,
      address: a.address ?? null,
      establishedYear: a.established_year ?? null,
      employeeCount: a.employee_count ?? null,
      workModel: a.work_model ?? null,
      website: getSocialStr(social, 'website'),
      instagram: getSocialStr(social, 'instagram'),
      linkedin: getSocialStr(social, 'linkedin'),
      sector: getSocialStr(social, 'sector'),
      taxOffice: getSocialStr(social, 'tax_office'),
      taxId: getSocialStr(social, 'tax_id'),
      description: getSocialStr(social, 'description'),
      ownerName: owner
        ? [owner.first_name, owner.last_name].filter(Boolean).join(' ') || 'Ajans Sahibi'
        : 'Ajans Sahibi',
      ownerEmail: owner?.users?.email ?? a.contact_email,
      brandsCount: a._count.brands,
      employeesCount,
      membersCount: a._count.profiles,
      tasksCount: a._count.tasks,
      createdAt: a.created_at ? a.created_at.toISOString() : null,
    }
  })

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-12">
      <AdminAgenciesClientView
        agencies={agencies}
        initialTab={initialTab}
        initialAgencyId={initialAgencyId}
      />
    </div>
  )
}
