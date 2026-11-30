'use client'

import Link from 'next/link'
import { CheckSquare, Briefcase } from 'lucide-react'

interface EmployeeDashboardHeaderProps {
  employeeName: string
  agencyName: string
  employeeTitle?: string | null
  employeeDepartment?: string | null
  poolCount: number
  activeTasksCount: number
  formattedDate: string
}

export function EmployeeDashboardHeader({
  employeeName,
  poolCount,
}: EmployeeDashboardHeaderProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200/80 pb-5 dark:border-[#272b37]">
      <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
        Merhaba, {employeeName} 👋
      </h1>

      <div className="flex items-center gap-2.5 shrink-0">
        <Link
          href="/employee/tasks?tab=pool"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-[#272b37] dark:bg-[#16181f] dark:text-slate-200 dark:hover:bg-[#222632]"
        >
          <Briefcase className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <span>İş Havuzu</span>
          {poolCount > 0 && (
            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">
              {poolCount}
            </span>
          )}
        </Link>

        <Link
          href="/employee/tasks"
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-500"
        >
          <CheckSquare className="h-4 w-4" />
          <span>Tüm Görevlerim</span>
        </Link>
      </div>
    </div>
  )
}
