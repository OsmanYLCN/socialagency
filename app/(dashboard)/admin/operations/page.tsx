import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { requireSuperAdmin } from '@/lib/auth'
import { ensureSuperAdminSchema } from '@/lib/super-admin-db'
import { ensureMeetingsSchema } from '@/lib/meetings-db'
import { normalizeCurrency } from '@/lib/currency'
import { getIstanbulDateString, getTaskDueStatus } from '@/lib/utils'
import {
  AdminOperationsClientView,
  type AdminOpsBrandItem,
  type AdminOpsTaskItem,
  type AdminOpsMeetingItem,
  type AdminOpsAgencyOption,
} from './_components/AdminOperationsClientView'

export const metadata: Metadata = {
  title: 'Operasyon & Gözetim – Süper Admin – SMAUP',
  description: 'Platform genelindeki tüm markaları, görevleri ve toplantıları ajanslar arası takip edin ve yönetin.',
}

export default async function AdminOperationsPage() {
  await requireSuperAdmin()
  await ensureSuperAdminSchema()
  await ensureMeetingsSchema()

  const todayStr = getIstanbulDateString()

  const [agenciesRaw, brandsRaw, tasksRaw, meetingsRaw] = await Promise.all([
    prisma.agencies.findMany({
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
    prisma.brands.findMany({
      include: {
        agencies: { select: { id: true, name: true, status: true, is_verified: true, currency: true } },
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
      take: 200,
    }),
    prisma.tasks.findMany({
      include: {
        agencies: { select: { id: true, name: true } },
        brands: { select: { name: true } },
        profiles: { select: { first_name: true, last_name: true } },
      },
      orderBy: { due_date: 'desc' },
      take: 200,
    }),
    prisma.meetings.findMany({
      include: {
        agencies: { select: { id: true, name: true } },
        brands: { select: { name: true } },
      },
      orderBy: { scheduled_at: 'desc' },
      take: 150,
    }),
  ])

  const agencies: AdminOpsAgencyOption[] = agenciesRaw.map((a) => ({
    id: a.id,
    name: a.name,
  }))

  const brands: AdminOpsBrandItem[] = brandsRaw.map((b) => ({
    id: b.id,
    name: b.name,
    monthlyFee: Number(b.monthly_fee ?? 0),
    currency: normalizeCurrency(b.agencies.currency),
    agencyId: b.agency_id,
    agencyName: b.agencies.name,
    agencyVerified: Boolean(b.agencies.status === 'approved' && b.agencies.is_verified),
    contactName: b.profiles[0]
      ? [b.profiles[0].first_name, b.profiles[0].last_name].filter(Boolean).join(' ') || '-'
      : '-',
    contactEmail: b.profiles[0]?.users?.email ?? '-',
    tasksCount: b._count.tasks,
    createdAt: b.created_at ? b.created_at.toISOString() : null,
  }))

  const tasks: AdminOpsTaskItem[] = tasksRaw.map((t) => {
    const dueDate = t.due_date.toISOString().slice(0, 10)
    const status = t.status ?? 'unassigned'
    const dueStatus = getTaskDueStatus(dueDate, status, todayStr)
    return {
      id: t.id,
      agencyId: t.agency_id ?? '',
      agencyName: t.agencies?.name ?? 'Ajans',
      brandName: t.brands.name,
      assigneeName: t.profiles
        ? [t.profiles.first_name, t.profiles.last_name].filter(Boolean).join(' ') || 'Çalışan'
        : 'Havuzda',
      platform: t.platform,
      content: t.content,
      status,
      dueDate,
      isOverdue: dueStatus.isOverdue,
    }
  })

  const meetings: AdminOpsMeetingItem[] = meetingsRaw.map((m) => ({
    id: m.id,
    agencyId: m.agency_id,
    agencyName: m.agencies.name,
    brandName: m.brands?.name ?? 'İç Toplantı',
    title: m.title,
    platform: m.platform,
    status: m.status,
    scheduledAt: m.scheduled_at.toISOString(),
  }))

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-12">
      <AdminOperationsClientView
        agencies={agencies}
        brands={brands}
        tasks={tasks}
        meetings={meetings}
      />
    </div>
  )
}
