'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Bell, MessageSquare, RotateCcw, CheckCircle2, Info, ArrowUpRight } from 'lucide-react'
import { markNotificationAsReadAction } from '@/app/actions/notifications'

interface NotificationItem {
  id: string
  task_id?: string | null
  message: string
  type: string
  created_at: Date | string | null
  is_read?: boolean | null
}

interface EmployeeRecentNotificationsProps {
  notifications: NotificationItem[]
}

function formatTimeAgo(dateInput: Date | string | null): string {
  if (!dateInput) return 'Az önce'
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000)
  if (diffSec < 60) return 'Az önce'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin} dk önce`
  const diffHour = Math.floor(diffMin / 60)
  if (diffHour < 24) return `${diffHour} sa önce`
  const diffDay = Math.floor(diffHour / 24)
  return `${diffDay} gün önce`
}

function getNotificationIcon(type: string) {
  switch (type) {
    case 'revision':
      return <RotateCcw className="h-3.5 w-3.5 text-rose-500" />
    case 'comment':
      return <MessageSquare className="h-3.5 w-3.5 text-indigo-500" />
    case 'approval':
      return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
    default:
      return <Info className="h-3.5 w-3.5 text-blue-500" />
  }
}

export function EmployeeRecentNotifications({ notifications }: EmployeeRecentNotificationsProps) {
  const router = useRouter()
  const [readIds, setReadIds] = useState<Set<string>>(new Set())

  const handleItemClick = (n: NotificationItem) => {
    if (!n.is_read && !readIds.has(n.id)) {
      setReadIds((prev) => new Set(prev).add(n.id))
      markNotificationAsReadAction(n.id).catch(() => {})
    }
    if (n.task_id) {
      router.push(`/employee/tasks?taskId=${n.task_id}`)
    } else {
      router.push('/employee/tasks')
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-[#272b37]">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Son Bildirimler & Geri Bildirimler
          </h3>
        </div>
        <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
          Canlı Akış
        </span>
      </div>

      {notifications.length === 0 ? (
        <div className="py-8 text-center">
          <p className="text-xs text-slate-400 dark:text-slate-500">
            Henüz yeni bir bildiriminiz bulunmuyor.
          </p>
        </div>
      ) : (
        <div className="mt-3 space-y-2.5">
          {notifications.map((n) => {
            const isUnread = !n.is_read && !readIds.has(n.id)
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => handleItemClick(n)}
                className={`group flex w-full items-start gap-3 rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                  isUnread
                    ? 'border-indigo-200/80 bg-indigo-50/40 hover:bg-indigo-50/80 dark:border-indigo-900/50 dark:bg-indigo-950/20 dark:hover:bg-indigo-950/40'
                    : 'border-slate-100/80 bg-slate-50/50 hover:bg-slate-100/60 dark:border-[#272b37] dark:bg-[#1a1d25]/50 dark:hover:bg-[#202430]'
                }`}
              >
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white dark:bg-[#222632] shadow-2xs border border-slate-200/60 dark:border-[#2a2f3d]">
                  {getNotificationIcon(n.type)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className={`text-xs leading-snug group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors ${
                    isUnread ? 'font-bold text-slate-900 dark:text-slate-100' : 'text-slate-700 dark:text-slate-300'
                  }`}>
                    {n.message}
                  </p>
                  <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400 dark:text-slate-500">
                    <span>{formatTimeAgo(n.created_at)}</span>
                    <ArrowUpRight className="h-3 w-3 opacity-0 group-hover:opacity-100 text-indigo-500 transition-opacity" />
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
