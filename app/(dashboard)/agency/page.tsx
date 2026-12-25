import { prisma } from '@/lib/prisma'
import { isAgencyApproved, requireAgencyOwner } from '@/lib/auth'
import { getIstanbulDateString } from '@/lib/utils'
import { VerifiedBadge } from '@/components/dashboard/VerifiedBadge'
import { PendingAgencyDashboard } from './_components/PendingAgencyDashboard'
import { AgencyMetricsRow } from './_components/AgencyMetricsRow'
import { AgencyChartsRow, type ContentDistribution } from './_components/AgencyChartsRow'
import { AgencyActionButtons } from './_components/AgencyActionButtons'
import { AgencyRecentActivities, RecentActivityItem } from './_components/AgencyRecentActivities'
import { AgencyTaskPipeline, PipelineTaskItem } from './_components/AgencyTaskPipeline'
import { AgencyContentCalendar } from './_components/AgencyContentCalendar'
import { AgencyActiveBrands, BrandOverviewItem } from './_components/AgencyActiveBrands'
import {
  AgencyQuickApprovalQueue,
  type QuickApprovalTaskItem,
} from './_components/AgencyQuickApprovalQueue'
import { notification_type } from '@prisma/client'

function getActivityType(type: notification_type | null): RecentActivityItem['type'] {
  return type === notification_type.approval ? 'approval' : 'task'
}

// Bugünün Türkçe tarihini Istanbul saat dilimine göre biçimlendirir
function getFormattedDate(): string {
  const parts = getIstanbulDateString().split('-')
  const year = Number(parts[0])
  const monthIdx = Number(parts[1]) - 1
  const day = Number(parts[2])
  const utcDate = new Date(Date.UTC(year, monthIdx, day))
  const days = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi']
  const months = [
    'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
    'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
  ]
  return `${day} ${months[monthIdx]} ${year}, ${days[utcDate.getUTCDay()]}`
}

// Son altı ayın bilgilerini Istanbul saat dilimine göre hesaplar
function getLast6Months() {
  const monthNames = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara']
  const result: { month: string; year: number; monthIndex: number }[] = []
  const [yStr, mStr] = getIstanbulDateString().split('-')
  const baseYear = Number(yStr)
  const baseMonthIdx = Number(mStr) - 1

  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(baseYear, baseMonthIdx - i, 1))
    result.push({
      month: monthNames[d.getUTCMonth()],
      year: d.getUTCFullYear(),
      monthIndex: d.getUTCMonth(),
    })
  }
  return result
}

// Geçen süreyi kısa metne dönüştürür
function formatTimeAgo(date: Date): string {
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000)
  if (diffSec < 60) return 'Az önce'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin} dk önce`
  const diffHour = Math.floor(diffMin / 60)
  if (diffHour < 24) return `${diffHour} sa önce`
  const diffDay = Math.floor(diffHour / 24)
  return `${diffDay} gün önce`
}

// Ajans sahibinin ana yönetim panelini gösterir
export default async function AgencyPage() {
  const user = await requireAgencyOwner()
  const agencyId = user.agencyId

  // Onay bekleyen ajanslara kısıtlı önizleme panelini göster
  if (!isAgencyApproved(user)) {
    const pendingAgency = await prisma.agencies.findUnique({
      where: { id: agencyId },
      select: {
        name: true,
        contact_phone: true,
        address: true,
        social_media: true,
      },
    })
    const socialObj =
      pendingAgency?.social_media &&
      typeof pendingAgency.social_media === 'object' &&
      !Array.isArray(pendingAgency.social_media)
        ? (pendingAgency.social_media as Record<string, unknown>)
        : {}

    const ownerName =
      [user.firstName, user.lastName].filter(Boolean).join(' ') || 'Ajans Yöneticisi'

    return (
      <PendingAgencyDashboard
        agencyName={pendingAgency?.name ?? 'Ajansım'}
        ownerName={ownerName}
        checklist={{
          hasContactPhone: Boolean(pendingAgency?.contact_phone?.trim()),
          hasAddress: Boolean(pendingAgency?.address?.trim()),
          hasWebsiteOrSocial: Boolean(
            socialObj.website || socialObj.instagram || socialObj.linkedin
          ),
          hasSector: Boolean(socialObj.sector),
          hasTaxInfo: Boolean(socialObj.tax_office && socialObj.tax_id),
        }}
      />
    )
  }

  let agencyName = 'Ajansım'
  let activeBrandsCount = 0
  let employeeCount = 0
  let todayTasksCount = 0
  let pendingApprovalCount = 0

  let brandsList: { id: string; name: string }[] = []
  let employeesList: { id: string; name: string }[] = []
  let brandOverviewItems: BrandOverviewItem[] = []

  let monthlyGrowth = getLast6Months().map((m) => ({ month: m.month, count: 0 }))
  let completionRate = 0
  let completedTasksCount = 0
  let totalTasksCount = 0
  let contentDistribution: ContentDistribution = {
    reels: 0,
    post: 0,
    story: 0,
    carousel: 0,
    shorts: 0,
    tweet: 0,
  }

  let pipeline: {
    planned: PipelineTaskItem[]
    inProgress: PipelineTaskItem[]
    revisionRequested: PipelineTaskItem[]
    shared: PipelineTaskItem[]
    pendingApproval: PipelineTaskItem[]
  } = {
    planned: [],
    inProgress: [],
    revisionRequested: [],
    shared: [],
    pendingApproval: [],
  }

  const weekSchedule: Record<number, string[]> = {
    1: [],
    2: [],
    3: [],
    4: [],
    5: [],
    6: [],
    7: [],
  }

  let recentActivities: RecentActivityItem[] = []

  const [agency, brands, employees, tasks, templates, notifications] = await Promise.all([
    prisma.agencies.findUnique({
      where: { id: agencyId },
      select: { name: true },
    }),
    prisma.brands.findMany({
      where: { agency_id: agencyId },
      include: {
        profiles: {
          where: { role: 'customer' },
          select: { first_name: true, last_name: true },
        },
        tasks: {
          where: { is_active: true },
          select: { id: true, status: true },
        },
      },
      orderBy: { created_at: 'desc' },
    }),
    prisma.profiles.findMany({
      where: { agency_id: agencyId, role: 'employee' },
      select: { id: true, first_name: true, last_name: true, salary: true },
    }),
    prisma.tasks.findMany({
      where: { agency_id: agencyId, is_active: true },
      select: {
        id: true,
        platform: true,
        content: true,
        status: true,
        due_date: true,
        content_url: true,
        assignment_note: true,
        created_at: true,
        brands: { select: { name: true } },
        profiles: { select: { first_name: true, last_name: true } },
      },
      orderBy: { created_at: 'desc' },
    }),
    prisma.content_templates.findMany({
      where: { brands: { agency_id: agencyId }, is_active: true },
      select: { day_of_week: true, platform: true },
    }),
    prisma.notifications.findMany({
      where: { profile_id: user.id },
      take: 6,
      orderBy: { created_at: 'desc' },
    }),
  ])

  if (agency?.name) {
    agencyName = agency.name
  }

  activeBrandsCount = brands.length
  employeeCount = employees.length

  const todayStr = getIstanbulDateString()

  todayTasksCount = tasks.filter((t) => {
    if (!t.due_date) return false
    return t.due_date.toISOString().slice(0, 10) === todayStr
  }).length

  pendingApprovalCount = tasks.filter((t) => t.status === 'pending_approval').length

  brandsList = brands.map((b) => ({ id: b.id, name: b.name }))
  employeesList = employees.map((e) => ({
    id: e.id,
    name: [e.first_name, e.last_name].filter(Boolean).join(' ') || 'İsimsiz Çalışan',
  }))

  totalTasksCount = tasks.length
  completedTasksCount = tasks.filter((t) => t.status === 'completed').length
  completionRate =
    totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0

  contentDistribution = {
    reels: tasks.filter((t) => t.content === 'reels').length,
    post: tasks.filter((t) => t.content === 'post').length,
    story: tasks.filter((t) => t.content === 'story').length,
    carousel: tasks.filter((t) => t.content === 'carousel').length,
    shorts: tasks.filter((t) => t.content === 'shorts').length,
    tweet: tasks.filter((t) => t.content === 'tweet').length,
  }

  const last6 = getLast6Months()
  monthlyGrowth = last6.map((m) => {
    const countInMonth = brands.filter((b) => {
      if (!b.created_at) return false
      const [yStr, mStr] = getIstanbulDateString(new Date(b.created_at)).split('-')
      return Number(yStr) === m.year && Number(mStr) - 1 === m.monthIndex
    }).length
    return { month: m.month, count: countInMonth }
  })

  brandOverviewItems = brands.slice(0, 8).map((b) => {
    const customerProfile = b.profiles?.[0]
    const manager = customerProfile
      ? [customerProfile.first_name, customerProfile.last_name]
          .filter((p) => p && p !== '(Müşteri)')
          .join(' ') || 'Atanmadı'
      : 'Atanmadı'
    const activeTasks = b.tasks.filter((t) => t.status !== 'completed').length
    return {
      id: b.id,
      name: b.name,
      managerName: manager,
      activeTasksCount: activeTasks,
    }
  })

  const mapTaskItem = (t: (typeof tasks)[number]): PipelineTaskItem => ({
    id: t.id,
    platform: t.platform,
    content: t.content,
    title: `${t.brands?.name || 'Marka'} – ${t.content}`,
  })

  pipeline = {
    planned: tasks.filter((t) => t.status === 'unassigned').map(mapTaskItem),
    inProgress: tasks.filter((t) => t.status === 'assigned').map(mapTaskItem),
    revisionRequested: tasks.filter((t) => t.status === 'revision_requested').map(mapTaskItem),
    shared: tasks.filter((t) => t.status === 'completed').map(mapTaskItem),
    pendingApproval: tasks.filter((t) => t.status === 'pending_approval').map(mapTaskItem),
  }

  const quickApprovalTasks: QuickApprovalTaskItem[] = tasks
    .filter((t) => t.status === 'pending_approval')
    .slice(0, 6)
    .map((t) => ({
      id: t.id,
      brandName: t.brands?.name || 'Bilinmeyen Marka',
      assigneeName: t.profiles
        ? [t.profiles.first_name, t.profiles.last_name].filter(Boolean).join(' ') || 'Ekip Üyesi'
        : 'Atanmadı',
      platform: t.platform,
      content: t.content,
      dueDate: t.due_date ? t.due_date.toISOString() : new Date().toISOString(),
      contentUrl: t.content_url,
      assignmentNote: t.assignment_note,
    }))

  tasks.forEach((t) => {
    if (!t.due_date) return
    const d = new Date(t.due_date)
    const jsDay = d.getUTCDay()
    const dayKey = jsDay === 0 ? 7 : jsDay
    if (weekSchedule[dayKey] && !weekSchedule[dayKey].includes(t.platform)) {
      weekSchedule[dayKey].push(t.platform)
    }
  })
  templates.forEach((tmpl) => {
    const dayKey = tmpl.day_of_week
    if (weekSchedule[dayKey] && !weekSchedule[dayKey].includes(tmpl.platform)) {
      weekSchedule[dayKey].push(tmpl.platform)
    }
  })

  if (notifications && notifications.length > 0) {
    recentActivities = notifications.map((n) => ({
      id: n.id,
      title: n.message,
      subtitle: n.type,
      timeAgo: n.created_at ? formatTimeAgo(new Date(n.created_at)) : 'Yakın zamanda',
      type: getActivityType(n.type),
      href: n.task_id ? `/agency/tasks?taskId=${n.task_id}` : '/agency/tasks',
    }))
  } else {
    const activityList: RecentActivityItem[] = []
    tasks.slice(0, 3).forEach((t) => {
      activityList.push({
        id: t.id,
        title: `Yeni görev: ${t.brands?.name || 'Marka'}`,
        subtitle: `${t.platform} için ${t.content} oluşturuldu`,
        timeAgo: t.created_at ? formatTimeAgo(new Date(t.created_at)) : 'Yeni',
        type: 'task',
        href: `/agency/tasks?taskId=${t.id}`,
      })
    })
    brands.slice(0, 2).forEach((b) => {
      activityList.push({
        id: b.id,
        title: `Müşteri eklendi: ${b.name}`,
        subtitle: 'Ajans portföyüne katıldı',
        timeAgo: b.created_at ? formatTimeAgo(new Date(b.created_at)) : 'Yeni',
        type: 'brand',
        href: `/agency/tasks?brandId=${b.id}`,
      })
    })
    recentActivities = activityList
  }

  const currentDateStr = getFormattedDate()

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-12">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            {agencyName} Genel Bakış
          </h1>
          {user.agencyVerified && <VerifiedBadge size="lg" />}
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-xl border border-slate-200/80 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-2xs dark:border-[#272b37] dark:bg-[#16181f] dark:text-slate-300">
            {currentDateStr}
          </span>
        </div>
      </div>

      <AgencyMetricsRow
        activeBrandsCount={activeBrandsCount}
        employeeCount={employeeCount}
        todayTasksCount={todayTasksCount}
        pendingApprovalCount={pendingApprovalCount}
      />

      {/* Hızlı Onay Masası (Onay bekleyen teslimler varsa doğrudan gösterilir) */}
      <AgencyQuickApprovalQueue tasks={quickApprovalTasks} />

      <AgencyChartsRow
        monthlyGrowth={monthlyGrowth}
        completionRate={completionRate}
        completedTasksCount={completedTasksCount}
        totalTasksCount={totalTasksCount}
        contentDistribution={contentDistribution}
      />

      <AgencyActionButtons brands={brandsList} employees={employeesList} />

      <AgencyRecentActivities activities={recentActivities} />

      <AgencyTaskPipeline pipeline={pipeline} />

      <AgencyContentCalendar weekSchedule={weekSchedule} />

      <AgencyActiveBrands brands={brandOverviewItems} />
    </div>
  )
}
