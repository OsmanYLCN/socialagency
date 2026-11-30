import { Building2, Users, Clock, AlertCircle } from 'lucide-react'

interface MetricsProps {
  activeBrandsCount: number
  employeeCount: number
  todayTasksCount: number
  pendingApprovalCount: number
}

// Temel ajans metriklerini gösterir
export function AgencyMetricsRow({
  activeBrandsCount,
  employeeCount,
  todayTasksCount,
  pendingApprovalCount,
}: MetricsProps) {
  const metrics = [
    {
      label: 'Aktif Müşteri',
      value: activeBrandsCount,
      icon: Building2,
      iconBg: 'bg-indigo-50 text-indigo-600 border-indigo-100 dark:bg-indigo-950/40 dark:text-indigo-400 dark:border-indigo-900/40',
    },
    {
      label: 'Çalışan Sayısı',
      value: employeeCount,
      icon: Users,
      iconBg: 'bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900/40',
    },
    {
      label: 'Bugünkü Görevler',
      value: todayTasksCount,
      icon: Clock,
      iconBg: 'bg-sky-50 text-sky-600 border-sky-100 dark:bg-sky-950/40 dark:text-sky-400 dark:border-sky-900/40',
    },
    {
      label: 'Onay Bekleyen İşler',
      value: pendingApprovalCount,
      icon: AlertCircle,
      iconBg: 'bg-amber-50 text-amber-600 border-amber-100 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900/40',
    },
  ]

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {metrics.map((item) => {
        const Icon = item.icon
        return (
          <div
            key={item.label}
            className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white px-5 py-4.5 shadow-xs transition-all hover:border-slate-300 dark:border-[#272b37] dark:bg-[#16181f] dark:hover:border-[#383d4e]"
          >
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${item.iconBg}`}
            >
              <Icon className="h-5.5 w-5.5" />
            </div>
            <div className="flex min-w-0 flex-1 flex-col justify-center">
              <p className="truncate text-[11px] font-bold uppercase tracking-wider text-slate-400 leading-none">
                {item.label}
              </p>
              <p className="mt-2 text-2xl font-black tracking-tight text-slate-900 tabular-nums leading-none dark:text-slate-100">
                {item.value}
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
