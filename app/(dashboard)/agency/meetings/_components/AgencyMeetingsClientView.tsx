'use client'

import { useMemo, useState, useTransition } from 'react'
import {
  Video,
  Plus,
  Calendar,
  Clock,
  ExternalLink,
  CheckCircle2,
  XCircle,
  Pencil,
  Trash2,
  LayoutGrid,
  CalendarDays,
  List,
  ChevronLeft,
  ChevronRight,
  Users,
  AlertCircle,
  Inbox,
} from 'lucide-react'
import {
  MEETING_PLATFORMS,
  MEETING_STATUS_LABELS,
  PLANNER_BUCKETS,
  type MeetingBrandOption,
  type MeetingEmployeeOption,
  type MeetingItemDTO,
  type PlannerBucket,
} from '@/lib/meetings-types'
import { deleteMeetingAction, updateMeetingStatusAction } from '@/app/actions/meetings'
import { getSafeExternalHref } from '@/lib/utils'
import { formatTimeWithSettings, getSavedSettings } from '@/lib/settings'
import { AgencyMeetingModal } from './AgencyMeetingModal'

interface AgencyMeetingsClientViewProps {
  agencyName: string
  meetings: MeetingItemDTO[]
  brands: MeetingBrandOption[]
  employees: MeetingEmployeeOption[]
}

type ViewMode = 'planner' | 'weekly' | 'list'

function formatMeetingDate(iso: string): string {
  const settings = getSavedSettings()
  const locale = settings.language === 'en' ? 'en-US' : 'tr-TR'
  return new Date(iso).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    weekday: 'short',
    timeZone: settings.timezone || 'Europe/Istanbul',
  })
}

function formatMeetingClock(iso: string): string {
  return formatTimeWithSettings(iso)
}

function getIstanbulDateKey(d: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d)
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026'
  const m = parts.find((p) => p.type === 'month')?.value ?? '12'
  const day = parts.find((p) => p.type === 'day')?.value ?? '10'
  return `${y}-${m}-${day}`
}

function getMondayOfWeek(offsetWeeks: number): Date {
  const now = new Date()
  const day = now.getDay() // 0 = Sun
  const diffToMon = day === 0 ? -6 : 1 - day
  const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMon + offsetWeeks * 7)
  return mon
}

export function AgencyMeetingsClientView({
  meetings,
  brands,
  employees,
}: AgencyMeetingsClientViewProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('planner')
  const [weekOffset, setWeekOffset] = useState(0)
  const [statusFilter, setStatusFilter] = useState<'all' | 'scheduled' | 'completed' | 'cancelled'>('all')
  const [modalState, setModalState] = useState<{
    mode: 'create' | 'edit' | 'approve'
    meeting: MeetingItemDTO | null
    defaultBucket?: PlannerBucket
    defaultDateStr?: string
  } | null>(null)
  const [feedbackErr, setFeedbackErr] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const nowMs = useMemo(() => new Date().getTime(), [])
  const todayKey = useMemo(() => getIstanbulDateKey(new Date()), [])

  const pendingRequests = useMemo(
    () => meetings.filter((m) => m.status === 'requested'),
    [meetings]
  )

  const plannerMeetings = useMemo(
    () => meetings.filter((m) => m.status !== 'requested'),
    [meetings]
  )

  const upcomingCount = useMemo(
    () =>
      meetings.filter(
        (m) => m.status === 'scheduled' && new Date(m.scheduledAt).getTime() >= nowMs - 30 * 60000
      ).length,
    [meetings, nowMs]
  )

  const todayCount = useMemo(
    () =>
      meetings.filter(
        (m) => m.status === 'scheduled' && getIstanbulDateKey(new Date(m.scheduledAt)) === todayKey
      ).length,
    [meetings, todayKey]
  )

  const completedCount = useMemo(
    () => meetings.filter((m) => m.status === 'completed').length,
    [meetings]
  )

  const weekDays = useMemo(() => {
    const start = getMondayOfWeek(weekOffset)
    const LABELS = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar']
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
      return {
        label: LABELS[i],
        shortDate: d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }),
        key: getIstanbulDateKey(d),
      }
    })
  }, [weekOffset])

  const filteredListMeetings = useMemo(() => {
    if (statusFilter === 'all') return meetings
    return meetings.filter((m) => m.status === statusFilter)
  }, [meetings, statusFilter])

  const handleStatusChange = (id: string, nextStatus: 'completed' | 'cancelled' | 'rejected') => {
    setFeedbackErr(null)
    startTransition(async () => {
      const res = await updateMeetingStatusAction(id, nextStatus)
      if (res?.error) setFeedbackErr(res.error)
    })
  }

  const handleDelete = (id: string) => {
    setFeedbackErr(null)
    startTransition(async () => {
      const res = await deleteMeetingAction(id)
      if (res?.error) setFeedbackErr(res.error)
    })
  }

  const renderMeetingCard = (m: MeetingItemDTO) => {
    const platformCfg = MEETING_PLATFORMS[m.platform] ?? MEETING_PLATFORMS.other
    const statusCfg = MEETING_STATUS_LABELS[m.status] ?? MEETING_STATUS_LABELS.scheduled
    const safeUrl = getSafeExternalHref(m.meetingUrl)
    const isToday = getIstanbulDateKey(new Date(m.scheduledAt)) === todayKey

    return (
      <div
        key={m.id}
        className={`group rounded-2xl border border-slate-200/90 border-l-4 ${platformCfg.accentCls} bg-white p-3.5 shadow-2xs transition-all hover:shadow-md dark:border-[#272b37] dark:bg-[#1a1d25]`}
      >
        {/* Üst Etiketler: Platform & Durum */}
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10px] font-bold ${platformCfg.badgeCls}`}
          >
            <Video className="h-2.5 w-2.5" />
            <span>{platformCfg.label}</span>
          </span>
          <span
            className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${statusCfg.badgeCls}`}
          >
            {statusCfg.label}
          </span>
        </div>

        {/* Başlık */}
        <h4
          data-no-translate="true"
          className="mt-2.5 text-xs font-bold text-slate-900 leading-snug dark:text-slate-100"
        >
          {m.title}
        </h4>

        {/* Tarih & Saat & Marka */}
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span
            className={`inline-flex items-center gap-1 font-semibold ${
              isToday ? 'text-indigo-600 dark:text-indigo-400' : ''
            }`}
          >
            <Calendar className="h-3 w-3" />
            <span>{formatMeetingDate(m.scheduledAt)}</span>
          </span>
          <span className="inline-flex items-center gap-1 font-semibold tabular-nums">
            <Clock className="h-3 w-3" />
            <span>
              {`${formatMeetingClock(m.scheduledAt)} • ${m.durationMinutes} dk`}
            </span>
          </span>
        </div>

        {m.brandName && (
          <div className="mt-2">
            <span
              data-no-translate="true"
              className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-[#222632] dark:text-slate-300"
            >
              {m.brandName}
            </span>
          </div>
        )}

        {/* Katılımcı Çalışanlar */}
        {m.participants.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1">
            {m.participants.slice(0, 3).map((p) => (
              <span
                key={p.id}
                data-no-translate="true"
                className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:border-[#2e3446] dark:bg-[#14161d] dark:text-slate-300"
              >
                {p.fullName}
              </span>
            ))}
            {m.participants.length > 3 && (
              <span className="text-[10px] font-semibold text-slate-400">
                +{m.participants.length - 3}
              </span>
            )}
          </div>
        )}

        {/* Katıl & Aksiyon Butonları */}
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-[#272b37]">
          {safeUrl ? (
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-700 transition-colors"
            >
              <ExternalLink className="h-3 w-3" />
              <span>Katıl</span>
            </a>
          ) : (
            <span className="text-[10px] italic text-slate-400">Link girilmedi</span>
          )}

          <div className="flex items-center gap-1">
            {m.status === 'scheduled' && (
              <button
                type="button"
                title="Tamamlandı Olarak İşaretle"
                disabled={isPending}
                onClick={() => handleStatusChange(m.id, 'completed')}
                className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/40 cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              title="Düzenle"
              onClick={() => setModalState({ mode: 'edit', meeting: m })}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#222632] dark:hover:text-slate-200 cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Sil"
              disabled={isPending}
              onClick={() => handleDelete(m.id)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Üst Başlık & + Toplantı Oluştur */}
      <div className="flex flex-col gap-4 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-[#272b37]">
        <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
          Toplantılar & Planner
        </h1>

        <button
          type="button"
          onClick={() => setModalState({ mode: 'create', meeting: null })}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm shadow-indigo-500/20 hover:bg-indigo-700 transition-all cursor-pointer shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Yeni Toplantı Oluştur</span>
        </button>
      </div>

      {/* KPI Kartları */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-[#272b37] dark:bg-[#16181f]">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Yaklaşan Toplantı
            </p>
            <p className="mt-1.5 text-2xl font-black text-slate-900 tabular-nums dark:text-slate-100">
              {upcomingCount}
            </p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
            <Video className="h-5 w-5" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-[#272b37] dark:bg-[#16181f]">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Bugün Planlanan
            </p>
            <p className="mt-1.5 text-2xl font-black text-slate-900 tabular-nums dark:text-slate-100">
              {todayCount}
            </p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400">
            <Calendar className="h-5 w-5" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-[#272b37] dark:bg-[#16181f]">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Müşteri Talepleri
            </p>
            <p className="mt-1.5 text-2xl font-black text-amber-600 tabular-nums dark:text-amber-400">
              {pendingRequests.length}
            </p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
            <Inbox className="h-5 w-5" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-[#272b37] dark:bg-[#16181f]">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Tamamlanan
            </p>
            <p className="mt-1.5 text-2xl font-black text-emerald-600 tabular-nums dark:text-emerald-400">
              {completedCount}
            </p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        </div>
      </div>

      {feedbackErr && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{feedbackErr}</span>
        </div>
      )}

      {/* Müşterilerden Gelen Bekleyen Toplantı Talepleri */}
      {pendingRequests.length > 0 && (
        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-5 space-y-3 dark:border-amber-900/40 dark:bg-amber-950/15">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Inbox className="h-4.5 w-4.5 text-amber-600 dark:text-amber-400" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {`Müşteri Toplantı Talepleri (${pendingRequests.length})`}
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {pendingRequests.map((req) => {
              const pCfg = MEETING_PLATFORMS[req.platform] ?? MEETING_PLATFORMS.other
              return (
                <div
                  key={req.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-200/80 bg-white p-4 shadow-2xs dark:border-[#272b37] dark:bg-[#16181f]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        data-no-translate="true"
                        className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                      >
                        {req.brandName || req.requesterName || 'Müşteri Talebi'}
                      </span>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${pCfg.badgeCls}`}
                      >
                        {pCfg.label}
                      </span>
                    </div>

                    <h3
                      data-no-translate="true"
                      className="mt-2 text-sm font-bold text-slate-900 dark:text-slate-100"
                    >
                      {req.title}
                    </h3>

                    <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                      {`İstenen Zaman: ${formatMeetingDate(req.scheduledAt)} • ${formatMeetingClock(req.scheduledAt)} (${req.durationMinutes} dk)`}
                    </p>

                    {req.requestNote && (
                      <p
                        data-no-translate="true"
                        className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-[#1a1d25] dark:text-slate-300"
                      >
                        {req.requestNote}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setModalState({ mode: 'approve', meeting: req })}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
                    >
                      <Users className="h-3.5 w-3.5" />
                      <span>Onayla & Çalışan Seç</span>
                    </button>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleStatusChange(req.id, 'rejected')}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:bg-[#1a1d25] dark:text-rose-400 dark:hover:bg-rose-950/30 cursor-pointer"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Reddet</span>
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Görünüm Değiştirici Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-2xs sm:flex-row sm:items-center sm:justify-between dark:border-[#272b37] dark:bg-[#16181f]">
        <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#12141b]">
          <button
            type="button"
            onClick={() => setViewMode('planner')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'planner'
                ? 'bg-white text-indigo-600 shadow-2xs dark:bg-[#1e222d] dark:text-indigo-400'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>Planner Panosu</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('weekly')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'weekly'
                ? 'bg-white text-indigo-600 shadow-2xs dark:bg-[#1e222d] dark:text-indigo-400'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5" />
            <span>Haftalık Takvim</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'list'
                ? 'bg-white text-indigo-600 shadow-2xs dark:bg-[#1e222d] dark:text-indigo-400'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            <span>Ajanda Listesi</span>
          </button>
        </div>

        {viewMode === 'weekly' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setWeekOffset((w) => w - 1)}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-[#272b37] dark:text-slate-300 dark:hover:bg-[#222632] cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setWeekOffset(0)}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-[#272b37] dark:text-slate-200 dark:hover:bg-[#222632] cursor-pointer"
            >
              {weekOffset === 0
                ? 'Bu Hafta'
                : `${weekDays[0]?.shortDate} - ${weekDays[6]?.shortDate}`}
            </button>
            <button
              type="button"
              onClick={() => setWeekOffset((w) => w + 1)}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-[#272b37] dark:text-slate-300 dark:hover:bg-[#222632] cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {viewMode === 'list' && (
          <div className="flex items-center gap-1.5">
            {(['all', 'scheduled', 'completed', 'cancelled'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                  statusFilter === st
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-[#1a1d25] dark:text-slate-300'
                }`}
              >
                {st === 'all'
                  ? 'Tümü'
                  : st === 'scheduled'
                  ? 'Planlandı'
                  : st === 'completed'
                  ? 'Tamamlandı'
                  : 'İptal'}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 1. TEAMS PLANNER PANOSU */}
      {viewMode === 'planner' && (
        <div className="overflow-x-auto pb-2">
          <div className="grid min-w-[1120px] grid-cols-5 gap-4">
            {PLANNER_BUCKETS.map((bucket) => {
              const bucketItems = plannerMeetings.filter((m) => m.plannerBucket === bucket.id)
              return (
                <div
                  key={bucket.id}
                  className="flex flex-col rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-[#272b37] dark:bg-[#14161d]"
                >
                  <div className="mb-3 flex items-center justify-between px-1">
                    <div className="flex items-center gap-2">
                      <span className={`h-2.5 w-2.5 rounded-full ${bucket.dotCls}`} />
                      <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        {bucket.label}
                      </h3>
                      <span className="rounded-md bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-[#1e222d] dark:text-slate-400">
                        {bucketItems.length}
                      </span>
                    </div>
                    <button
                      type="button"
                      title="Bu Kategoriye Toplantı Ekle"
                      onClick={() =>
                        setModalState({
                          mode: 'create',
                          meeting: null,
                          defaultBucket: bucket.id,
                        })
                      }
                      className="flex h-6 w-6 items-center justify-center rounded-lg text-slate-400 hover:bg-white hover:text-indigo-600 dark:hover:bg-[#1e222d] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex flex-1 flex-col gap-3">
                    {bucketItems.length === 0 ? (
                      <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-8 text-center dark:border-[#272b37]">
                        <p className="text-[11px] text-slate-400">Toplantı yok</p>
                        <button
                          type="button"
                          onClick={() =>
                            setModalState({
                              mode: 'create',
                              meeting: null,
                              defaultBucket: bucket.id,
                            })
                          }
                          className="mt-1.5 text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400 cursor-pointer"
                        >
                          + Planla
                        </button>
                      </div>
                    ) : (
                      bucketItems.map(renderMeetingCard)
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* 2. HAFTALIK PLANNER TAKVİMİ */}
      {viewMode === 'weekly' && (
        <div className="overflow-x-auto pb-2">
          <div className="grid min-w-[1120px] grid-cols-7 gap-3">
            {weekDays.map((day) => {
              const dayItems = plannerMeetings.filter(
                (m) => getIstanbulDateKey(new Date(m.scheduledAt)) === day.key
              )
              const isTodayCol = day.key === todayKey
              return (
                <div
                  key={day.key}
                  className={`flex min-h-64 flex-col rounded-2xl border p-3 ${
                    isTodayCol
                      ? 'border-indigo-300 bg-indigo-50/30 dark:border-indigo-700/60 dark:bg-indigo-950/15'
                      : 'border-slate-200/80 bg-slate-50/60 dark:border-[#272b37] dark:bg-[#14161d]'
                  }`}
                >
                  <div className="mb-3 flex items-center justify-between border-b border-slate-200/70 pb-2 dark:border-[#272b37]">
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {day.label}
                      </p>
                      <p className="text-[11px] text-slate-400">{day.shortDate}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setModalState({
                          mode: 'create',
                          meeting: null,
                          defaultDateStr: day.key,
                        })
                      }
                      className="flex h-6 w-6 items-center justify-center rounded-lg text-slate-400 hover:bg-white hover:text-indigo-600 dark:hover:bg-[#1e222d] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex flex-1 flex-col gap-2.5">
                    {dayItems.length === 0 ? (
                      <p className="py-8 text-center text-[11px] text-slate-400">—</p>
                    ) : (
                      dayItems.map(renderMeetingCard)
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* 3. LİSTE / AJANDA GÖRÜNÜMÜ */}
      {viewMode === 'list' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs dark:border-[#272b37] dark:bg-[#16181f]">
          {filteredListMeetings.length === 0 ? (
            <div className="py-16 text-center">
              <Video className="mx-auto mb-2 h-8 w-8 text-slate-300 dark:text-slate-600" />
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Bu filtrede toplantı kaydı bulunmuyor.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:border-[#272b37] dark:bg-[#1a1d25]">
                    <th className="px-4 py-3">Tarih & Saat</th>
                    <th className="px-4 py-3">Toplantı & Marka</th>
                    <th className="px-4 py-3">Platform</th>
                    <th className="px-4 py-3">Katılımcı Çalışanlar</th>
                    <th className="px-4 py-3">Durum</th>
                    <th className="px-4 py-3 text-right">Bağlantı & İşlem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#272b37]/60">
                  {filteredListMeetings.map((m) => {
                    const pCfg = MEETING_PLATFORMS[m.platform] ?? MEETING_PLATFORMS.other
                    const stCfg = MEETING_STATUS_LABELS[m.status] ?? MEETING_STATUS_LABELS.scheduled
                    const safeUrl = getSafeExternalHref(m.meetingUrl)
                    return (
                      <tr key={m.id} className="hover:bg-slate-50/60 dark:hover:bg-[#1a1d25]/60">
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span className="block font-bold text-slate-800 dark:text-slate-200">
                            {formatMeetingDate(m.scheduledAt)}
                          </span>
                          <span className="text-[11px] text-slate-400 tabular-nums">
                            {`${formatMeetingClock(m.scheduledAt)} (${m.durationMinutes} dk)`}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <p data-no-translate="true" className="font-bold text-slate-900 dark:text-slate-100">
                            {m.title}
                          </p>
                          {m.brandName && (
                            <span data-no-translate="true" className="text-[11px] text-slate-500">
                              {m.brandName}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span className={`inline-flex rounded-lg border px-2 py-0.5 text-[11px] font-bold ${pCfg.badgeCls}`}>
                            {pCfg.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          {m.participants.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {m.participants.map((p) => (
                                <span
                                  key={p.id}
                                  data-no-translate="true"
                                  className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700 dark:bg-[#222632] dark:text-slate-300"
                                >
                                  {p.fullName}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span className={`inline-flex rounded-lg border px-2 py-0.5 text-[11px] font-bold ${stCfg.badgeCls}`}>
                            {stCfg.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {safeUrl && (
                              <a
                                href={safeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-indigo-700"
                              >
                                <ExternalLink className="h-3 w-3" />
                                <span>Katıl</span>
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setModalState({
                                  mode: m.status === 'requested' ? 'approve' : 'edit',
                                  meeting: m,
                                })
                              }
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#222632] cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleDelete(m.id)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {modalState && (
        <AgencyMeetingModal
          key={`${modalState.mode}-${modalState.meeting?.id ?? 'new'}-${modalState.defaultBucket ?? ''}-${modalState.defaultDateStr ?? ''}`}
          mode={modalState.mode}
          meeting={modalState.meeting}
          defaultBucket={modalState.defaultBucket}
          defaultDateStr={modalState.defaultDateStr}
          brands={brands}
          employees={employees}
          onClose={() => setModalState(null)}
        />
      )}
    </div>
  )
}
