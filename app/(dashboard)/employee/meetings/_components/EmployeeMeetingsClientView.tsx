'use client'

import { useMemo, useState } from 'react'
import { Video, Calendar, Clock, ExternalLink, LayoutGrid, List } from 'lucide-react'
import {
  MEETING_PLATFORMS,
  MEETING_STATUS_LABELS,
  PLANNER_BUCKETS,
  type MeetingItemDTO,
} from '@/lib/meetings-types'
import { getSafeExternalHref } from '@/lib/utils'
import { formatTimeWithSettings, getSavedSettings } from '@/lib/settings'

interface EmployeeMeetingsClientViewProps {
  meetings: MeetingItemDTO[]
}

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

export function EmployeeMeetingsClientView({ meetings }: EmployeeMeetingsClientViewProps) {
  const [viewMode, setViewMode] = useState<'planner' | 'list'>('planner')
  const [filterStatus, setFilterStatus] = useState<'upcoming' | 'completed' | 'all'>('upcoming')

  const filtered = useMemo(() => {
    if (filterStatus === 'upcoming') {
      return meetings.filter((m) => m.status === 'scheduled')
    }
    if (filterStatus === 'completed') {
      return meetings.filter((m) => m.status === 'completed')
    }
    return meetings
  }, [meetings, filterStatus])

  const renderCard = (m: MeetingItemDTO) => {
    const pCfg = MEETING_PLATFORMS[m.platform] ?? MEETING_PLATFORMS.other
    const stCfg = MEETING_STATUS_LABELS[m.status] ?? MEETING_STATUS_LABELS.scheduled
    const safeUrl = getSafeExternalHref(m.meetingUrl)

    return (
      <div
        key={m.id}
        className={`rounded-2xl border border-slate-200/90 border-l-4 ${pCfg.accentCls} bg-white p-4 shadow-2xs dark:border-[#272b37] dark:bg-[#1a1d25]`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10px] font-bold ${pCfg.badgeCls}`}
          >
            <Video className="h-3 w-3" />
            <span>{pCfg.label}</span>
          </span>
          <span className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-bold ${stCfg.badgeCls}`}>
            {stCfg.label}
          </span>
        </div>

        <h3 data-no-translate="true" className="mt-2.5 text-sm font-bold text-slate-900 dark:text-slate-100">
          {m.title}
        </h3>

        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1 font-semibold">
            <Calendar className="h-3.5 w-3.5 text-indigo-500" />
            <span>{formatMeetingDate(m.scheduledAt)}</span>
          </span>
          <span className="inline-flex items-center gap-1 font-semibold tabular-nums">
            <Clock className="h-3.5 w-3.5" />
            <span>
              {`${formatMeetingClock(m.scheduledAt)} • ${m.durationMinutes} dk`}
            </span>
          </span>
        </div>

        {m.brandName && (
          <div className="mt-2">
            <span
              data-no-translate="true"
              className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-[#222632] dark:text-slate-300"
            >
              {m.brandName}
            </span>
          </div>
        )}

        {m.description && (
          <p data-no-translate="true" className="mt-2 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
            {m.description}
          </p>
        )}

        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-[#272b37]">
          <div className="flex flex-wrap gap-1">
            {m.participants.slice(0, 3).map((p) => (
              <span
                key={p.id}
                data-no-translate="true"
                className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-[#222632] dark:text-slate-300"
              >
                {p.fullName}
              </span>
            ))}
          </div>

          {safeUrl ? (
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 transition-colors shrink-0"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Toplantıya Katıl</span>
            </a>
          ) : (
            <span className="text-[11px] italic text-slate-400">Bağlantı bekleniyor</span>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-[#272b37]">
        <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
          Dahil Olduğum Toplantılar
        </h1>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#16181f]">
            {(['upcoming', 'completed', 'all'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilterStatus(f)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer ${
                  filterStatus === f
                    ? 'bg-white text-indigo-600 shadow-2xs dark:bg-[#222632] dark:text-indigo-400'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {f === 'upcoming' ? 'Planlanan' : f === 'completed' ? 'Tamamlanan' : 'Tümü'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#16181f]">
            <button
              type="button"
              onClick={() => setViewMode('planner')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer ${
                viewMode === 'planner'
                  ? 'bg-white text-indigo-600 shadow-2xs dark:bg-[#222632] dark:text-indigo-400'
                  : 'text-slate-500'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Planner</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white text-indigo-600 shadow-2xs dark:bg-[#222632] dark:text-indigo-400'
                  : 'text-slate-500'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>Liste</span>
            </button>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white py-16 text-center shadow-2xs dark:border-[#272b37] dark:bg-[#16181f]">
          <Video className="mx-auto mb-2.5 h-9 w-9 text-slate-300 dark:text-slate-600" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
            Şu anda dahil edildiğiniz bir toplantı bulunmuyor.
          </p>
        </div>
      ) : viewMode === 'planner' ? (
        <div className="overflow-x-auto pb-2">
          <div className="grid min-w-[980px] grid-cols-5 gap-4">
            {PLANNER_BUCKETS.map((bucket) => {
              const items = filtered.filter((m) => m.plannerBucket === bucket.id)
              return (
                <div
                  key={bucket.id}
                  className="flex flex-col rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-[#272b37] dark:bg-[#14161d]"
                >
                  <div className="mb-3 flex items-center gap-2 px-1">
                    <span className={`h-2.5 w-2.5 rounded-full ${bucket.dotCls}`} />
                    <h2 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      {bucket.label}
                    </h2>
                    <span className="ml-auto rounded-md bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-[#1e222d]">
                      {items.length}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col gap-3">
                    {items.length === 0 ? (
                      <p className="py-6 text-center text-[11px] text-slate-400">Toplantı yok</p>
                    ) : (
                      items.map(renderCard)
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map(renderCard)}
        </div>
      )}
    </div>
  )
}
