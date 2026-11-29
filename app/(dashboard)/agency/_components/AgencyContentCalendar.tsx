import Link from 'next/link'
import { Calendar as CalendarIcon, ArrowUpRight } from 'lucide-react'
import {
  InstagramIcon,
  YoutubeIcon,
  TikTokIcon,
  XTwitterIcon,
  LinkedinIcon,
} from '@/components/icons/PlatformIcons'

interface ContentCalendarProps {
  weekSchedule?: Record<number, string[]>
}

function renderPlatformBadge(platform: string) {
  const p = platform.toLowerCase()
  switch (p) {
    case 'instagram':
      return (
        <span className="flex items-center gap-1 rounded-lg border border-rose-100 bg-rose-50/70 px-2 py-1 text-[10px] font-semibold text-rose-700 min-w-0 dark:border-rose-900/40 dark:bg-rose-950/40 dark:text-rose-300">
          <InstagramIcon className="h-3 w-3 shrink-0" />
          <span className="truncate">Instagram</span>
        </span>
      )
    case 'tiktok':
      return (
        <span className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100/80 px-2 py-1 text-[10px] font-semibold text-slate-800 min-w-0 dark:border-[#272b37] dark:bg-[#1e212b] dark:text-slate-200">
          <TikTokIcon className="h-3 w-3 shrink-0" />
          <span className="truncate">TikTok</span>
        </span>
      )
    case 'youtube':
      return (
        <span className="flex items-center gap-1 rounded-lg border border-red-100 bg-red-50/70 px-2 py-1 text-[10px] font-semibold text-red-700 min-w-0 dark:border-red-900/40 dark:bg-red-950/40 dark:text-red-300">
          <YoutubeIcon className="h-3 w-3 shrink-0" />
          <span className="truncate">YouTube</span>
        </span>
      )
    case 'x':
      return (
        <span className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-semibold text-slate-700 min-w-0 dark:border-[#272b37] dark:bg-[#1e212b] dark:text-slate-200">
          <XTwitterIcon className="h-3 w-3 shrink-0" />
          <span className="truncate">X</span>
        </span>
      )
    case 'linkedin':
      return (
        <span className="flex items-center gap-1 rounded-lg border border-sky-100 bg-sky-50/70 px-2 py-1 text-[10px] font-semibold text-sky-700 min-w-0 dark:border-sky-900/40 dark:bg-sky-950/40 dark:text-sky-300">
          <LinkedinIcon className="h-3 w-3 shrink-0" />
          <span className="truncate">LinkedIn</span>
        </span>
      )
    default:
      return null
  }
}

// Haftalık içerik takvimini gösterir
export function AgencyContentCalendar({ weekSchedule = {} }: ContentCalendarProps) {
  const days = [
    { num: 1, name: 'Pazartesi', short: 'Pzt' },
    { num: 2, name: 'Salı', short: 'Sal' },
    { num: 3, name: 'Çarşamba', short: 'Çar' },
    { num: 4, name: 'Perşembe', short: 'Per' },
    { num: 5, name: 'Cuma', short: 'Cum' },
    { num: 6, name: 'Cumartesi', short: 'Cmt' },
    { num: 7, name: 'Pazar', short: 'Paz' },
  ]

  return (
    <div className="w-full rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Haftalık İçerik Takvimi</h3>
          <p className="text-xs text-slate-400 dark:text-slate-400">Pazartesi&apos;den Pazar&apos;a haftalık planlanan yayın akışı ve şablonlar</p>
        </div>
        <Link
          href="/agency/content"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-indigo-600 transition-colors hover:bg-indigo-50 hover:border-indigo-200 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-indigo-400 dark:hover:bg-indigo-950/40 shrink-0"
        >
          <CalendarIcon className="h-3.5 w-3.5" />
          <span>İçerik Planını Aç</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7">
        {days.map((day) => {
          const scheduled = weekSchedule[day.num] ?? []

          return (
            <Link
              key={day.num}
              href="/agency/content"
              className="flex min-h-[140px] flex-col rounded-2xl border border-slate-200/80 bg-slate-50/40 p-3 transition-all hover:border-indigo-300 hover:bg-white hover:shadow-xs min-w-0 dark:border-[#272b37] dark:bg-[#14161d] dark:hover:border-indigo-500/40 dark:hover:bg-[#1a1d25]"
            >
              <div className="flex items-center justify-between gap-1 border-b border-slate-200/60 pb-2 min-w-0 dark:border-[#272b37]">
                <span className="text-xs font-bold text-slate-800 truncate dark:text-slate-200" title={day.name}>
                  <span className="hidden 2xl:inline">{day.name}</span>
                  <span className="2xl:hidden">{day.short}</span>
                </span>
                <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:border dark:border-[#272b37] dark:bg-[#1e212b] dark:text-slate-400">
                  <span className="hidden 2xl:inline">{day.short}</span>
                  <span className="2xl:hidden">#{day.num}</span>
                </span>
              </div>

              <div className="mt-3 flex flex-1 flex-col gap-1.5">
                {scheduled.length === 0 ? (
                  <div className="my-auto text-center text-xs text-slate-300 dark:text-slate-600">-</div>
                ) : (
                  scheduled.map((platform, idx) => (
                    <div key={idx}>{renderPlatformBadge(platform)}</div>
                  ))
                )}
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
