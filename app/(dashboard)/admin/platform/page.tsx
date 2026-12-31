import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { requireSuperAdmin } from '@/lib/auth'
import { ensureSuperAdminSchema } from '@/lib/super-admin-db'
import { ensureStorageSchema } from '@/lib/storage-db'
import { getPlatformSettings, type AgencyPlanTier } from '@/lib/platform-settings'
import { getIstanbulDateString } from '@/lib/utils'
import {
  AdminPlatformClientView,
  type ExpiringAgencyItem,
  type QuotaAlertItem,
} from './_components/AdminPlatformClientView'

export const metadata: Metadata = {
  title: 'Platform Kontrolleri – Süper Admin – SMAUP',
  description: 'Bakım modu, yeni ajans kayıt kontrolü, global duyuru bandı ve abonelik/kota takibi.',
}

function diffDaysFromToday(dateIso: string, todayYmd: string): number {
  const targetYmd = dateIso.slice(0, 10)
  const targetMs = Date.parse(`${targetYmd}T00:00:00Z`)
  const todayMs = Date.parse(`${todayYmd}T00:00:00Z`)
  if (!Number.isFinite(targetMs) || !Number.isFinite(todayMs)) return 0
  return Math.round((targetMs - todayMs) / (1000 * 60 * 60 * 24))
}

export default async function AdminPlatformPage() {
  await requireSuperAdmin()
  await ensureSuperAdminSchema()
  await ensureStorageSchema()

  const todayYmd = getIstanbulDateString()

  const [settings, agenciesRaw, employeeCountsRaw, storageUsageRaw] = await Promise.all([
    getPlatformSettings(),
    prisma.agencies.findMany({
      select: {
        id: true,
        name: true,
        status: true,
        is_verified: true,
        plan_tier: true,
        plan_expires_at: true,
        max_brands: true,
        max_employees: true,
        max_storage_gb: true,
        _count: { select: { brands: true } },
      },
      orderBy: { created_at: 'desc' },
    }),
    prisma.profiles.groupBy({
      by: ['agency_id'],
      where: {
        agency_id: { not: null },
        role: { in: ['agency_owner', 'employee'] },
      },
      _count: { _all: true },
    }),
    prisma.storage_files.groupBy({
      by: ['agency_id'],
      where: { status: { in: ['ready', 'trashed'] } },
      _sum: { size_bytes: true },
    }),
  ])

  const employeeCountByAgency = new Map<string, number>()
  for (const row of employeeCountsRaw) {
    if (row.agency_id) {
      employeeCountByAgency.set(row.agency_id, row._count._all)
    }
  }

  const storageBytesByAgency = new Map<string, number>()
  for (const row of storageUsageRaw) {
    storageBytesByAgency.set(row.agency_id, Number(row._sum.size_bytes ?? BigInt(0)))
  }

  const planCounts: Record<AgencyPlanTier, number> = {
    trial: 0,
    starter: 0,
    pro: 0,
    enterprise: 0,
  }

  const expiringAgencies: ExpiringAgencyItem[] = []
  const quotaAlerts: QuotaAlertItem[] = []

  for (const a of agenciesRaw) {
    const tier: AgencyPlanTier =
      a.plan_tier === 'starter' || a.plan_tier === 'pro' || a.plan_tier === 'enterprise'
        ? a.plan_tier
        : 'trial'
    planCounts[tier] += 1

    const isVerified = Boolean(a.status === 'approved' && a.is_verified)

    if (a.plan_expires_at) {
      const expiresIso = a.plan_expires_at.toISOString()
      expiringAgencies.push({
        id: a.id,
        name: a.name,
        isVerified,
        planTier: tier,
        expiresAt: expiresIso,
        daysRemaining: diffDaysFromToday(expiresIso, todayYmd),
      })
    }

    const brandsCount = a._count.brands
    const employeesCount = employeeCountByAgency.get(a.id) ?? 0
    const usedStorageBytes = storageBytesByAgency.get(a.id) ?? 0
    const brandRatio = a.max_brands ? brandsCount / a.max_brands : 0
    const employeeRatio = a.max_employees ? employeesCount / a.max_employees : 0
    const storageRatio = a.max_storage_gb
      ? usedStorageBytes / (a.max_storage_gb * 1024 * 1024 * 1024)
      : 0

    if (brandRatio >= 0.8 || employeeRatio >= 0.8 || storageRatio >= 0.8) {
      quotaAlerts.push({
        id: a.id,
        name: a.name,
        isVerified,
        planTier: tier,
        brandsCount,
        maxBrands: a.max_brands ?? null,
        employeesCount,
        maxEmployees: a.max_employees ?? null,
        usedStorageBytes,
        maxStorageGb: a.max_storage_gb ?? null,
      })
    }
  }

  expiringAgencies.sort((a, b) => a.daysRemaining - b.daysRemaining)

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-12">
      <AdminPlatformClientView
        settings={settings}
        planCounts={planCounts}
        expiringAgencies={expiringAgencies}
        quotaAlerts={quotaAlerts}
      />
    </div>
  )
}
