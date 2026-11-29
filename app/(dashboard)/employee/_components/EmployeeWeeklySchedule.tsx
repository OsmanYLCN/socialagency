'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Calendar, ArrowUpRight } from 'lucide-react'
import type { EmployeeTaskItem } from '../types'
import { getLocalDateString } from '@/lib/utils'
import { getSavedSettings, type WeekStartMode } from '@/lib/settings'

interface EmployeeWeeklyScheduleProps {
  tasks: EmployeeTaskItem[]
}

const DAYS_MONDAY = [
  { dayIndex: 1, label: 'Pzt' },
  { dayIndex: 2, label: 'Sal' },
  { dayIndex: 3, label: 'Çar' },
  { dayIndex: 4, label: 'Per' },
  { dayIndex: 5, label: 'Cum' },
  { dayIndex: 6, label: 'Cmt' },
  { dayIndex: 0, label: 'Paz' },
]

const DAYS_SUNDAY = [
  { dayIndex: 0, label: 'Paz' },
  { dayIndex: 1, label: 'Pzt' },
  { dayIndex: 2, label: 'Sal' },
  { dayIndex: 3, label: 'Çar' },
  { dayIndex: 4, label: 'Per' },
  { dayIndex: 5, label: 'Cum' },
  { dayIndex: 6, label: 'Cmt' },
]

export function EmployeeWeeklySchedule({ tasks }: EmployeeWeeklyScheduleProps) {
  const [weekStart, setWeekStart] = useState<WeekStartMode>('monday')

  useEffect(() => {
    const sync = () => setWeekStart(getSavedSettings().weekStart)
    sync()
    window.addEventListener('smaup-settings-changed', sync)
    return () => window.removeEventListener('smaup-settings-changed', sync)
  }, [])

  // Haftanın başlangıç gününü yerel saat dilimine göre bul (UTC kayması olmadan)
  const now = new Date()
  const todayStr = getLocalDateString(now)
  const todayDay = now.getDay()
  const startDay = new Date(now)

  if (weekStart === 'sunday') {
    startDay.setDate(now.getDate() - todayDay)
  } else {
    const diffToMonday = todayDay === 0 ? -6 : 1 - todayDay
    startDay.setDate(now.getDate() + diffToMonday)
  }
  startDay.setHours(0, 0, 0, 0)

  const orderedDays = weekStart === 'sunday' ? DAYS_SUNDAY : DAYS_MONDAY

  const weekDays = orderedDays.map((d, index) => {
    const currentDay = new Date(startDay)
    currentDay.setDate(startDay.getDate() + index)
    const dateStr = getLocalDateString(currentDay)
    const isToday = dateStr === todayStr

    const dayTasks = tasks.filter((t) => {
      const taskDate = t.due_date.slice(0, 10)
      return taskDate === dateStr
    })

    return {
      name: d.label,
      dateStr,
      dateNum: currentDay.getDate(),
      isToday,
      tasks: dayTasks,
    }
  })

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-[#272b37]">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Haftalık Teslim Takvimim
          </h3>
        </div>
        <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
          Bu Hafta
        </span>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-1 text-center">
        {weekDays.map((wd) => (
          <div
            key={wd.name}
            className={`flex flex-col items-center rounded-xl p-2 transition-all ${
              wd.isToday
                ? 'bg-indigo-50 border border-indigo-200/80 dark:bg-indigo-950/40 dark:border-indigo-900/60'
                : 'bg-slate-50/50 hover:bg-slate-100/60 dark:bg-[#1a1d25]/50 dark:hover:bg-[#202430]'
            }`}
          >
            <span className={`text-[10px] font-semibold uppercase ${
              wd.isToday ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500'
            }`}>
              {wd.name}
            </span>
            <span className={`mt-0.5 text-xs font-bold ${
              wd.isToday ? 'text-indigo-700 dark:text-indigo-300' : 'text-slate-700 dark:text-slate-300'
            }`}>
              {wd.dateNum}
            </span>

            {/* Görev adet noktası */}
            <div className="mt-1 flex items-center justify-center min-h-[16px]">
              {wd.tasks.length > 0 ? (
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-indigo-600 text-[9px] font-bold text-white shadow-xs">
                  {wd.tasks.length}
                </span>
              ) : (
                <span className="h-1 w-1 rounded-full bg-slate-200 dark:bg-slate-700" />
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Bu haftaki yaklaşan işler özeti */}
      <div className="mt-4 border-t border-slate-100 pt-3 dark:border-[#272b37]">
        <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
          Yaklaşan Teslimler
        </p>
        {tasks.filter(t => t.status !== 'completed').slice(0, 3).length === 0 ? (
          <p className="text-[11px] text-slate-400 dark:text-slate-500 py-1">
            Bu hafta bekleyen teslim göreviniz yok.
          </p>
        ) : (
          <div className="space-y-1.5">
            {tasks.filter(t => t.status !== 'completed').slice(0, 3).map(task => (
              <Link
                key={task.id}
                href={`/employee/tasks?taskId=${task.id}`}
                className="group flex items-center justify-between rounded-lg px-2 py-1.5 -mx-2 text-xs transition-colors hover:bg-slate-50 dark:hover:bg-[#1a1d25]"
              >
                <span className="font-medium text-slate-800 group-hover:text-indigo-600 dark:text-slate-200 dark:group-hover:text-indigo-400 truncate max-w-[155px] transition-colors">
                  {task.brand_name} ({task.content})
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
                  <span>{new Date(task.due_date).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })}</span>
                  <ArrowUpRight className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity text-indigo-500" />
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
