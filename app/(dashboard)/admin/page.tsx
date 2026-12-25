import type { Metadata } from 'next'
import Link from 'next/link'
import {
  BadgeCheck,
  Building2,
  Clock,
  History,
  MessageSquare,
  ShieldCheck,
  Users,
  ArrowRight,
} from 'lucide-react'
import { prisma } from '@/lib/prisma'
import { requireSuperAdmin } from '@/lib/auth'
import { ensureSuperAdminSchema } from '@/lib/super-admin-db'
import { getIstanbulDateString } from '@/lib/utils'
import {
  AdminQuickApprovalList,
  type PendingAgencySummary,
} from './_components/AdminQuickApprovalList'

export const metadata: Metadata = {
  title: 'Süper Admin Paneli – SMAUP',
  description: 'Platform ajans başvuruları, doğrulama rozetleri, kullanıcı yönetimi ve iletişim merkezi.',
}

function getFormattedToday(): string {
  const parts = getIstanbulDateString().split('-')
  const year = Number(parts[0])
  const monthIdx = Number(parts[1]) - 1
  const day = Number(parts[2])
  const utcDate = new Date(Date.UTC(year, monthIdx, day))
  const days = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi']
  const months = [
    'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
    'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
  ]
  return `${day} ${months[monthIdx]} ${year}, ${days[utcDate.getUTCDay()]}`
}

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

export default async function AdminPage() {
  await requireSuperAdmin()
  await ensureSuperAdminSchema()

  const [
    agenciesCount,
    pendingAgenciesRaw,
    verifiedAgenciesCount,
    totalUsersCount,
    openThreadsRaw,
    recentLogsRaw,
  ] = await Promise.all([
    prisma.agencies.count(),
    prisma.agencies.findMany({
      where: { status: 'pending' },
      include: {
        profiles: {
          where: { role: 'agency_owner' },
          select: { first_name: true, last_name: true },
          take: 1,
        },
      },
      orderBy: { created_at: 'desc' },
      take: 6,
    }),
    prisma.agencies.count({
      where: { status: 'approved', is_verified: true },
    }),
    prisma.profiles.count({
      where: { is_active: { not: false } },
    }),
    prisma.support_threads.findMany({
      where: { status: { in: ['open', 'answered'] } },
      include: {
        agencies: { select: { name: true, status: true, is_verified: true } },
        support_messages: {
          orderBy: { created_at: 'desc' },
          take: 1,
          select: { body: true, sender_role: true, is_read_by_admin: true },
        },
      },
      orderBy: { last_message_at: 'desc' },
      take: 5,
    }),
    prisma.admin_audit_logs.findMany({
      orderBy: { created_at: 'desc' },
      take: 6,
    }),
  ])

  const pendingAgencies: PendingAgencySummary[] = pendingAgenciesRaw.map((a) => {
    const owner = a.profiles[0]
    const social =
      a.social_media && typeof a.social_media === 'object' && !Array.isArray(a.social_media)
        ? (a.social_media as Record<string, unknown>)
        : {}
    return {
      id: a.id,
      name: a.name,
      ownerName: owner
        ? [owner.first_name, owner.last_name].filter(Boolean).join(' ') || 'Ajans Sahibi'
        : 'Ajans Sahibi',
      contactEmail: a.contact_email,
      contactPhone: a.contact_phone,
      sector: typeof social.sector === 'string' && social.sector.trim() ? social.sector.trim() : null,
      createdAt: a.created_at ? a.created_at.toISOString() : null,
    }
  })

  const pendingCount = await prisma.agencies.count({ where: { status: 'pending' } })
  const unreadThreadsCount = openThreadsRaw.filter(
    (t) => t.support_messages[0] && !t.support_messages[0].is_read_by_admin
  ).length

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-12">
      {/* Başlık */}
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            Platform Yönetim Merkezi
          </h1>
        </div>
        <span className="w-fit rounded-xl border border-slate-200/80 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-2xs dark:border-[#272b37] dark:bg-[#16181f] dark:text-slate-300">
          {getFormattedToday()}
        </span>
      </div>

      {/* 4'lü KPI Kartları */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link
          href="/admin/agencies?tab=pending"
          className="flex items-center gap-4 rounded-2xl border border-amber-200/90 bg-amber-50/40 px-5 py-4.5 shadow-xs transition-all hover:border-amber-300 dark:border-amber-900/50 dark:bg-amber-950/20"
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-200 bg-amber-100/70 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/60 dark:text-amber-300">
            <Clock className="h-5.5 w-5.5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-bold uppercase tracking-wider text-amber-700/80 dark:text-amber-300/80">
              Onay Bekleyen
            </p>
            <p className="mt-1.5 text-2xl font-black tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
              {pendingCount}
            </p>
          </div>
        </Link>

        <Link
          href="/admin/agencies?tab=approved"
          className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white px-5 py-4.5 shadow-xs transition-all hover:border-sky-300 dark:border-[#272b37] dark:bg-[#16181f] dark:hover:border-sky-800"
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-sky-100 bg-sky-50 text-sky-600 dark:border-sky-900/40 dark:bg-sky-950/50 dark:text-sky-400">
            <BadgeCheck className="h-5.5 w-5.5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Mavi Tikli Ajans
            </p>
            <p className="mt-1.5 text-2xl font-black tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
              {verifiedAgenciesCount}
            </p>
          </div>
        </Link>

        <Link
          href="/admin/agencies"
          className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white px-5 py-4.5 shadow-xs transition-all hover:border-slate-300 dark:border-[#272b37] dark:bg-[#16181f] dark:hover:border-[#383d4e]"
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-indigo-100 bg-indigo-50 text-indigo-600 dark:border-indigo-900/40 dark:bg-indigo-950/50 dark:text-indigo-400">
            <Building2 className="h-5.5 w-5.5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Toplam Ajans
            </p>
            <p className="mt-1.5 text-2xl font-black tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
              {agenciesCount}
            </p>
          </div>
        </Link>

        <Link
          href="/admin/users"
          className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white px-5 py-4.5 shadow-xs transition-all hover:border-slate-300 dark:border-[#272b37] dark:bg-[#16181f] dark:hover:border-[#383d4e]"
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-emerald-100 bg-emerald-50 text-emerald-600 dark:border-emerald-900/40 dark:bg-emerald-950/50 dark:text-emerald-400">
            <Users className="h-5.5 w-5.5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Aktif Kullanıcı
            </p>
            <p className="mt-1.5 text-2xl font-black tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
              {totalUsersCount}
            </p>
          </div>
        </Link>
      </div>

      {/* Onay Kuyruğu */}
      <AdminQuickApprovalList pendingAgencies={pendingAgencies} />

      {/* Alt Satır: Destek Mesajları + Son Yönetici İşlemleri */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Açık Destek Konuşmaları */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-[#272b37]">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
                <MessageSquare className="h-4 w-4" />
              </div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Açık Destek & Ajans Mesajları
              </h2>
              {unreadThreadsCount > 0 && (
                <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white">
                  {unreadThreadsCount} yeni
                </span>
              )}
            </div>
            <Link
              href="/admin/messages"
              className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              <span>Merkeze Git</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {openThreadsRaw.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              Şu an açık destek veya iletişim mesajı bulunmuyor.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100 dark:divide-[#272b37]">
              {openThreadsRaw.map((thread) => {
                const lastMsg = thread.support_messages[0]
                const isUnread = lastMsg && !lastMsg.is_read_by_admin
                return (
                  <Link
                    key={thread.id}
                    href={`/admin/messages?threadId=${thread.id}`}
                    className="flex items-start justify-between gap-3 py-3 transition-colors hover:bg-slate-50/70 -mx-2 px-2 rounded-xl dark:hover:bg-[#1a1d25]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        {isUnread && (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-rose-500" />
                        )}
                        <p className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                          {thread.subject}
                        </p>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                        <span data-no-translate="true" className="font-semibold">
                          {thread.agencies.name}
                        </span>
                        {lastMsg ? ` • ${lastMsg.body}` : ''}
                      </p>
                    </div>
                    <span className="shrink-0 text-[10px] font-medium text-slate-400">
                      {formatTimeAgo(thread.last_message_at)}
                    </span>
                  </Link>
                )
              })}
            </div>
          )}
        </div>

        {/* Son Yönetici İşlemleri */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-[#272b37]">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-[#1e212b] dark:text-slate-300">
                <History className="h-4 w-4" />
              </div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Son Yönetici İşlemleri
              </h2>
            </div>
            <Link
              href="/admin/activity"
              className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              <span>Tüm Geçmiş</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentLogsRaw.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              Henüz kayıtlı yönetici işlemi bulunmuyor.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100 dark:divide-[#272b37]">
              {recentLogsRaw.map((log) => (
                <div key={log.id} className="flex items-start justify-between gap-3 py-3">
                  <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {log.summary}
                  </p>
                  <span className="shrink-0 text-[10px] font-medium text-slate-400">
                    {formatTimeAgo(log.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
