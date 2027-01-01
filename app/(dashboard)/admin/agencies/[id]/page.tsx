import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { requireSuperAdmin } from '@/lib/auth'
import { ensureSuperAdminSchema } from '@/lib/super-admin-db'
import { ensureMeetingsSchema } from '@/lib/meetings-db'
import { ensureStorageSchema, getAgencyUsedStorageBytes } from '@/lib/storage-db'
import { normalizeCurrency } from '@/lib/currency'
import { isValidUuid } from '@/lib/validation'
import {
  AdminAgencyDetailClientView,
  type AdminAgencyDetailDTO,
} from './_components/AdminAgencyDetailClientView'

export const metadata: Metadata = {
  title: 'Ajans Detay Yönetimi – SMAUP',
  description: 'Ajansın tüm kurumsal bilgilerini, paket kotalarını, markalarını, ekibini ve operasyonlarını yönetin.',
}

function getSocialStr(obj: Record<string, unknown>, key: string): string {
  const v = obj[key]
  return typeof v === 'string' ? v.trim() : ''
}

export default async function AdminAgencyDetailPage(props: {
  params: Promise<{ id: string }>
}) {
  await requireSuperAdmin()
  await ensureSuperAdminSchema()
  await ensureMeetingsSchema()
  await ensureStorageSchema()

  const { id } = await props.params
  if (!isValidUuid(id)) notFound()

  const [agency, brandsRaw, membersRaw, tasksRaw, meetingsRaw, txRaw, invoicesRaw, payrollPending, taxPending, usedStorageBytes] =
    await Promise.all([
      prisma.agencies.findUnique({ where: { id } }),
      prisma.brands.findMany({
        where: { agency_id: id },
        include: {
          profiles: {
            where: { role: 'customer' },
            select: {
              first_name: true,
              last_name: true,
              users: { select: { email: true } },
            },
            take: 1,
          },
          _count: { select: { tasks: true } },
        },
        orderBy: { created_at: 'desc' },
      }),
      prisma.profiles.findMany({
        where: { agency_id: id },
        include: {
          users: { select: { email: true, last_sign_in_at: true } },
          brands: { select: { name: true } },
        },
        orderBy: [{ role: 'asc' }, { created_at: 'desc' }],
      }),
      prisma.tasks.findMany({
        where: { agency_id: id },
        include: {
          brands: { select: { name: true } },
          profiles: { select: { first_name: true, last_name: true } },
        },
        orderBy: { due_date: 'desc' },
        take: 60,
      }),
      prisma.meetings.findMany({
        where: { agency_id: id },
        include: { brands: { select: { name: true } } },
        orderBy: { scheduled_at: 'desc' },
        take: 40,
      }),
      prisma.transactions.findMany({
        where: { agency_id: id, status: 'completed' },
        select: { type: true, amount: true },
      }),
      prisma.invoices.findMany({
        where: { agency_id: id },
        select: { direction: true, status: true, total_amount: true },
      }),
      prisma.payroll_records.count({ where: { agency_id: id, status: 'pending' } }),
      prisma.tax_records.count({ where: { agency_id: id, status: { in: ['pending', 'overdue'] } } }),
      getAgencyUsedStorageBytes(id),
    ])

  if (!agency) notFound()

  const social =
    agency.social_media &&
    typeof agency.social_media === 'object' &&
    !Array.isArray(agency.social_media)
      ? (agency.social_media as Record<string, unknown>)
      : {}

  const collectedIncome = txRaw
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + Number(t.amount), 0)
  const realizedExpense = txRaw
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + Number(t.amount), 0)
  const pendingReceivables = invoicesRaw
    .filter((i) => i.direction === 'outgoing' && (i.status === 'pending' || i.status === 'overdue'))
    .reduce((s, i) => s + Number(i.total_amount), 0)

  const detail: AdminAgencyDetailDTO = {
    id: agency.id,
    name: agency.name,
    status: agency.status ?? 'pending',
    isVerified: Boolean(agency.status === 'approved' && agency.is_verified),
    planTier: agency.plan_tier ?? 'trial',
    planExpiresAt: agency.plan_expires_at ? agency.plan_expires_at.toISOString().slice(0, 10) : '',
    maxBrands: agency.max_brands ?? null,
    maxEmployees: agency.max_employees ?? null,
    maxStorageGb: agency.max_storage_gb ?? null,
    usedStorageBytes,
    currency: normalizeCurrency(agency.currency),
    contactEmail: agency.contact_email,
    contactPhone: agency.contact_phone ?? '',
    establishedYear: agency.established_year ?? null,
    employeeCount: agency.employee_count ?? null,
    workModel: agency.work_model ?? '',
    address: agency.address ?? '',
    website: getSocialStr(social, 'website'),
    instagram: getSocialStr(social, 'instagram'),
    linkedin: getSocialStr(social, 'linkedin'),
    sector: getSocialStr(social, 'sector'),
    taxOffice: getSocialStr(social, 'tax_office'),
    taxId: getSocialStr(social, 'tax_id'),
    description: getSocialStr(social, 'description'),
    rejectionReason: agency.rejection_reason ?? null,
    createdAt: agency.created_at ? agency.created_at.toISOString() : null,
    brands: brandsRaw.map((b) => ({
      id: b.id,
      name: b.name,
      monthlyFee: Number(b.monthly_fee ?? 0),
      contactName: b.profiles[0]
        ? [b.profiles[0].first_name, b.profiles[0].last_name].filter(Boolean).join(' ')
        : '-',
      contactEmail: b.profiles[0]?.users?.email ?? '-',
      tasksCount: b._count.tasks,
      createdAt: b.created_at ? b.created_at.toISOString() : null,
    })),
    members: membersRaw.map((m) => ({
      id: m.id,
      fullName: [m.first_name, m.last_name].filter(Boolean).join(' ') || m.users?.email || 'Kullanıcı',
      email: m.users?.email ?? '-',
      role: m.role,
      isActive: m.is_active !== false,
      brandName: m.brands?.name ?? null,
      lastSignInAt: m.users?.last_sign_in_at ? m.users.last_sign_in_at.toISOString() : null,
    })),
    tasks: tasksRaw.map((t) => ({
      id: t.id,
      brandName: t.brands.name,
      assigneeName: t.profiles
        ? [t.profiles.first_name, t.profiles.last_name].filter(Boolean).join(' ')
        : 'Havuzda',
      platform: t.platform,
      content: t.content,
      status: t.status ?? 'unassigned',
      dueDate: t.due_date.toISOString().slice(0, 10),
    })),
    meetings: meetingsRaw.map((m) => ({
      id: m.id,
      title: m.title,
      brandName: m.brands?.name ?? 'İç Toplantı',
      platform: m.platform,
      status: m.status,
      scheduledAt: m.scheduled_at.toISOString(),
    })),
    financeSummary: {
      collectedIncome,
      realizedExpense,
      netCash: collectedIncome - realizedExpense,
      pendingReceivables,
      invoicesCount: invoicesRaw.length,
      pendingPayrollCount: payrollPending,
      pendingTaxCount: taxPending,
    },
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-12">
      <AdminAgencyDetailClientView agency={detail} />
    </div>
  )
}
