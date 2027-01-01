import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { requireAgencyOwner } from '@/lib/auth'
import { ensureSuperAdminSchema } from '@/lib/super-admin-db'
import { normalizeCurrency, normalizeTimezone } from '@/lib/currency'
import {
  OrganizationClientView,
  type AgencyDetailsDTO,
} from './_components/OrganizationClientView'

export const metadata: Metadata = {
  title: 'Ajans Bilgileri – SMAUP',
  description: 'Ajansınızın kurumsal profilini, vergi dairesi bilgilerini ve iletişim kayıtlarını yönetin.',
}

function getSocialString(social: Record<string, unknown>, key: string): string {
  const val = social[key]
  return typeof val === 'string' ? val : ''
}

export default async function AgencyOrganizationPage() {
  const owner = await requireAgencyOwner()
  const agencyId = owner.agencyId
  await ensureSuperAdminSchema()

  const [agency, employeesCount] = await Promise.all([
    prisma.agencies.findUnique({
      where: { id: agencyId },
    }),
    prisma.profiles.count({
      where: { agency_id: agencyId, role: 'employee' },
    }),
  ])

  const socialObj =
    agency?.social_media &&
    typeof agency.social_media === 'object' &&
    !Array.isArray(agency.social_media)
      ? (agency.social_media as Record<string, unknown>)
      : {}

  const agencyDetails: AgencyDetailsDTO = {
    id: agency?.id ?? agencyId,
    name: agency?.name ?? 'Ajansım',
    status: agency?.status ?? 'pending',
    isVerified: Boolean(agency?.status === 'approved' && agency?.is_verified),
    contactEmail: agency?.contact_email ?? owner.email ?? '',
    contactPhone: agency?.contact_phone ?? '',
    establishedYear: agency?.established_year ?? null,
    employeeCount: agency?.employee_count ?? employeesCount,
    workModel: agency?.work_model ?? null,
    address: agency?.address ?? '',
    mapsUrl: agency?.maps_url ?? '',
    createdAt: agency?.created_at?.toISOString() ?? null,
    website: getSocialString(socialObj, 'website'),
    instagram: getSocialString(socialObj, 'instagram'),
    linkedin: getSocialString(socialObj, 'linkedin'),
    sector: getSocialString(socialObj, 'sector'),
    taxOffice: getSocialString(socialObj, 'tax_office'),
    taxId: getSocialString(socialObj, 'tax_id'),
    description: getSocialString(socialObj, 'description'),
    currency: normalizeCurrency(agency?.currency),
    timezone: normalizeTimezone(agency?.timezone),
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-12">
      <OrganizationClientView agency={agencyDetails} />
    </div>
  )
}
