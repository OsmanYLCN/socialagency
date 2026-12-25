'use client'

import { useMemo, useState } from 'react'
import {
  BadgeCheck,
  Download,
  History,
  Megaphone,
  MessageSquare,
  Search,
  Users,
} from 'lucide-react'
import { downloadSafeCsv } from '@/lib/csv'
import { formatDateWithSettings } from '@/lib/settings'

export interface AdminAuditLogItem {
  id: string
  actorName: string
  actionType: string
  targetType: string
  targetLabel: string
  summary: string
  createdAt: string
}

interface AdminActivityClientViewProps {
  logs: AdminAuditLogItem[]
}

const CATEGORY_MAP: Record<string, { label: string; badge: string }> = {
  agency: {
    label: 'Ajans & Onay',
    badge:
      'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/50 dark:bg-sky-950/40 dark:text-sky-300',
  },
  user: {
    label: 'Kullanıcı',
    badge:
      'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900/50 dark:bg-indigo-950/40 dark:text-indigo-300',
  },
  announcement: {
    label: 'Duyuru',
    badge:
      'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300',
  },
  support_thread: {
    label: 'İletişim',
    badge:
      'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300',
  },
}

function getCategoryIcon(targetType: string) {
  switch (targetType) {
    case 'agency':
      return <BadgeCheck className="h-4 w-4 text-sky-500" />
    case 'user':
      return <Users className="h-4 w-4 text-indigo-500" />
    case 'announcement':
      return <Megaphone className="h-4 w-4 text-amber-500" />
    case 'support_thread':
      return <MessageSquare className="h-4 w-4 text-emerald-500" />
    default:
      return <History className="h-4 w-4 text-slate-400" />
  }
}

export function AdminActivityClientView({ logs }: AdminActivityClientViewProps) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<string>('all')

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr-TR')
    return logs.filter((item) => {
      if (category !== 'all' && item.targetType !== category) return false
      if (!q) return true
      return (
        item.summary.toLocaleLowerCase('tr-TR').includes(q) ||
        item.targetLabel.toLocaleLowerCase('tr-TR').includes(q) ||
        item.actorName.toLocaleLowerCase('tr-TR').includes(q)
      )
    })
  }, [logs, search, category])

  const handleExportCsv = () => {
    downloadSafeCsv(
      'smaup-islem-gecmisi.csv',
      ['Tarih', 'Yönetici', 'Kategori', 'Hedef', 'Özet'],
      filtered.map((item) => [
        formatDateWithSettings(item.createdAt),
        item.actorName,
        CATEGORY_MAP[item.targetType]?.label ?? item.targetType,
        item.targetLabel,
        item.summary,
      ])
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            İşlem Geçmişi
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Platform genelinde yapılan ajans onayları, hesap güncellemeleri ve duyuru kayıtları.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex w-fit items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-[#272b37] dark:bg-[#16181f] dark:text-slate-200 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          <span>CSV İndir</span>
        </button>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs sm:flex-row sm:items-center dark:border-[#272b37] dark:bg-[#16181f]">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ajans, kullanıcı veya işlem açıklaması ara..."
            className="h-9.5 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-xs text-slate-800 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="h-9.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 outline-none cursor-pointer dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-200"
        >
          <option value="all">Tüm İşlemler ({logs.length})</option>
          <option value="agency">Ajans & Onay</option>
          <option value="user">Kullanıcı Yönetimi</option>
          <option value="support_thread">İletişim & Destek</option>
          <option value="announcement">Toplu Duyurular</option>
        </select>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
        {filtered.length === 0 ? (
          <div className="py-16 text-center text-xs text-slate-500 dark:text-slate-400">
            Gösterilecek işlem kaydı bulunamadı.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-[#272b37]">
            {filtered.map((item) => {
              const meta = CATEGORY_MAP[item.targetType] ?? {
                label: 'Sistem',
                badge: 'border-slate-200 bg-slate-50 text-slate-600',
              }
              const timeStr = new Date(item.createdAt).toLocaleTimeString('tr-TR', {
                hour: '2-digit',
                minute: '2-digit',
                timeZone: 'Europe/Istanbul',
              })
              return (
                <div key={item.id} className="flex items-start gap-3.5 px-5 py-4">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-50 border border-slate-200/70 dark:border-[#272b37] dark:bg-[#1a1d25]">
                    {getCategoryIcon(item.targetType)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-bold ${meta.badge}`}
                      >
                        {meta.label}
                      </span>
                      <span
                        data-no-translate="true"
                        className="text-xs font-bold text-slate-800 dark:text-slate-200"
                      >
                        {item.targetLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      {item.summary}
                    </p>
                  </div>
                  <div className="shrink-0 text-right text-[11px] text-slate-400">
                    <p suppressHydrationWarning>{formatDateWithSettings(item.createdAt)}</p>
                    <p className="tabular-nums">{timeStr}</p>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
