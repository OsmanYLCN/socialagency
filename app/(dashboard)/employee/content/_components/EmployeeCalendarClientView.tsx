'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { formatDateWithSettings } from '@/lib/settings'

export interface EmployeeCalendarTaskDTO {
  id: string
  brandId: string
  brandName: string
  assigneeId: string | null
  assigneeName: string
  platform: string
  content: string
  status: string
  dueDate: string
  note: string | null
}

const MONTH_NAMES = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
]

const WEEKDAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']

const STATUS_META: Record<string, { label: string; dot: string; badge: string }> = {
  unassigned: {
    label: 'İş Havuzu',
    dot: 'bg-slate-400',
    badge:
      'border-slate-200 bg-slate-50 text-slate-600 dark:border-[#242833] dark:bg-[#1b1e26] dark:text-slate-300',
  },
  assigned: {
    label: 'Üretimde',
    dot: 'bg-blue-500',
    badge:
      'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/50 dark:bg-blue-950/40 dark:text-blue-300',
  },
  pending_approval: {
    label: 'Onay Bekliyor',
    dot: 'bg-amber-500',
    badge:
      'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300',
  },
  revision_requested: {
    label: 'Revizyonda',
    dot: 'bg-rose-500',
    badge:
      'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300',
  },
  completed: {
    label: 'Tamamlandı',
    dot: 'bg-emerald-500',
    badge:
      'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300',
  },
}

function buildMonthGrid(year: number, monthIdx: number): Array<{ ymd: string; day: number; inMonth: boolean }> {
  const firstDay = new Date(Date.UTC(year, monthIdx, 1))
  const startOffset = (firstDay.getUTCDay() + 6) % 7 // Pazartesi = 0
  const daysInMonth = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate()

  const cells: Array<{ ymd: string; day: number; inMonth: boolean }> = []
  for (let i = startOffset - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(year, monthIdx, -i))
    cells.push({
      ymd: d.toISOString().slice(0, 10),
      day: d.getUTCDate(),
      inMonth: false,
    })
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const d = new Date(Date.UTC(year, monthIdx, day))
    cells.push({
      ymd: d.toISOString().slice(0, 10),
      day,
      inMonth: true,
    })
  }
  while (cells.length % 7 !== 0) {
    const nextIdx = cells.length - startOffset - daysInMonth + 1
    const d = new Date(Date.UTC(year, monthIdx + 1, nextIdx))
    cells.push({
      ymd: d.toISOString().slice(0, 10),
      day: d.getUTCDate(),
      inMonth: false,
    })
  }
  return cells
}

export function EmployeeCalendarClientView({
  tasks,
  brands,
  currentEmployeeId,
  todayYmd,
}: {
  tasks: EmployeeCalendarTaskDTO[]
  brands: Array<{ id: string; name: string }>
  currentEmployeeId: string
  todayYmd: string
}) {
  const [initYear, initMonth] = todayYmd.split('-').map(Number)
  const [viewYear, setViewYear] = useState(initYear)
  const [viewMonth, setViewMonth] = useState(initMonth - 1)
  const [selectedDate, setSelectedDate] = useState(todayYmd)
  const [onlyMine, setOnlyMine] = useState(false)
  const [brandFilter, setBrandFilter] = useState('all')
  const [platformFilter, setPlatformFilter] = useState('all')

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (onlyMine && t.assigneeId !== currentEmployeeId) return false
      if (brandFilter !== 'all' && t.brandId !== brandFilter) return false
      if (platformFilter !== 'all' && t.platform !== platformFilter) return false
      return true
    })
  }, [tasks, onlyMine, currentEmployeeId, brandFilter, platformFilter])

  const tasksByDate = useMemo(() => {
    const map = new Map<string, EmployeeCalendarTaskDTO[]>()
    for (const t of filteredTasks) {
      const list = map.get(t.dueDate)
      if (list) list.push(t)
      else map.set(t.dueDate, [t])
    }
    return map
  }, [filteredTasks])

  const cells = useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth])
  const selectedDayTasks = tasksByDate.get(selectedDate) ?? []

  function shiftMonth(delta: number) {
    const next = new Date(Date.UTC(viewYear, viewMonth + delta, 1))
    setViewYear(next.getUTCFullYear())
    setViewMonth(next.getUTCMonth())
  }

  return (
    <div className="space-y-5">
      {/* Başlık & Filtreler */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400">
            <CalendarIcon className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            İçerik Takvimi
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-slate-200 bg-white p-1 dark:border-[#242833] dark:bg-[#13151a]">
            <button
              type="button"
              onClick={() => setOnlyMine(false)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                !onlyMine
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300'
              }`}
            >
              Tüm Ajans
            </button>
            <button
              type="button"
              onClick={() => setOnlyMine(true)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                onlyMine
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300'
              }`}
            >
              Benim Görevlerim
            </button>
          </div>

          <select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            aria-label="Marka filtresi"
            className="h-9.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none dark:border-[#242833] dark:bg-[#13151a] dark:text-slate-200"
          >
            <option value="all">Tüm Markalar</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
            aria-label="Platform filtresi"
            className="h-9.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none dark:border-[#242833] dark:bg-[#13151a] dark:text-slate-200"
          >
            <option value="all">Tüm Platformlar</option>
            <option value="instagram">Instagram</option>
            <option value="tiktok">TikTok</option>
            <option value="youtube">YouTube</option>
            <option value="linkedin">LinkedIn</option>
            <option value="x">X (Twitter)</option>
          </select>
        </div>
      </div>

      {/* Takvim + Gün Detayı */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Aylık Izgara */}
        <div className="lg:col-span-8 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-[#242833] dark:bg-[#13151a]">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                title="Önceki Ay"
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-[#242833] dark:text-slate-300 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewYear(initYear)
                  setViewMonth(initMonth - 1)
                  setSelectedDate(todayYmd)
                }}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-[#242833] dark:text-slate-200 cursor-pointer"
              >
                Bugün
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                title="Sonraki Ay"
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-[#242833] dark:text-slate-300 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-slate-400">
            {WEEKDAYS.map((d) => (
              <div key={d} className="py-1.5">
                {d}
              </div>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1.5">
            {cells.map((cell) => {
              const dayTasks = tasksByDate.get(cell.ymd) ?? []
              const isToday = cell.ymd === todayYmd
              const isSelected = cell.ymd === selectedDate
              return (
                <button
                  key={cell.ymd}
                  type="button"
                  onClick={() => setSelectedDate(cell.ymd)}
                  className={`flex min-h-22 flex-col items-start rounded-xl border p-2 text-left transition-all cursor-pointer ${
                    isSelected
                      ? 'border-indigo-500 bg-indigo-50/40 ring-1 ring-indigo-500/30 dark:bg-indigo-950/30'
                      : cell.inMonth
                        ? 'border-slate-200/70 bg-white hover:border-slate-300 dark:border-[#242833] dark:bg-[#13151a]'
                        : 'border-transparent bg-slate-50/60 opacity-45 dark:bg-[#0e1015]'
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-lg text-xs font-bold tabular-nums ${
                      isToday
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {cell.day}
                  </span>

                  <div className="mt-1.5 w-full space-y-1">
                    {dayTasks.slice(0, 2).map((task) => {
                      const st = STATUS_META[task.status] ?? STATUS_META.unassigned
                      const isMine = task.assigneeId === currentEmployeeId
                      return (
                        <div
                          key={task.id}
                          className={`flex items-center gap-1 truncate rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                            isMine
                              ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-[#1b1e26] dark:text-slate-300'
                          }`}
                        >
                          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${st.dot}`} />
                          <span data-no-translate="true" className="truncate">
                            {task.brandName}
                          </span>
                        </div>
                      )
                    })}
                    {dayTasks.length > 2 && (
                      <p className="px-1 text-[10px] font-bold text-slate-400">
                        +{dayTasks.length - 2} içerik daha
                      </p>
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* Seçili Gün Detay Paneli */}
        <div className="lg:col-span-4 flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-[#242833] dark:bg-[#13151a]">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5 dark:border-[#242833]">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100" suppressHydrationWarning>
                {formatDateWithSettings(selectedDate)}
              </h3>
              <p className="text-[11px] text-slate-400">
                {selectedDayTasks.length} Görev
              </p>
            </div>
            <Link
              href="/employee/tasks"
              className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              <span>Görevlerim</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 flex-1 space-y-2.5 overflow-y-auto max-h-130">
            {selectedDayTasks.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                Bu tarihte henüz bir içerik görevi bulunmuyor
              </div>
            ) : (
              selectedDayTasks.map((task) => {
                const st = STATUS_META[task.status] ?? STATUS_META.unassigned
                const isMine = task.assigneeId === currentEmployeeId
                return (
                  <div
                    key={task.id}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 space-y-2 dark:border-[#242833] dark:bg-[#171a21]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        data-no-translate="true"
                        className="truncate text-xs font-bold text-slate-900 dark:text-slate-100"
                      >
                        {task.brandName}
                      </span>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${st.badge}`}
                      >
                        {st.label}
                      </span>
                    </div>

                    <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      {task.platform.toUpperCase()} • {task.content.toUpperCase()}
                    </p>

                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span data-no-translate={isMine ? undefined : 'true'}>
                        {isMine ? 'Size atandı' : task.assigneeName}
                      </span>
                    </div>

                    {task.note && (
                      <p className="line-clamp-2 rounded-lg bg-white px-2.5 py-1.5 text-[11px] text-slate-500 dark:bg-[#13151a] dark:text-slate-400">
                        {task.note}
                      </p>
                    )}
                  </div>
                )
              })
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
