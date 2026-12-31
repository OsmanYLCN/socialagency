'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { BadgeCheck, Building2, Check, Clock, Eye, Loader2, Mail, Phone } from 'lucide-react'
import { approveAgencyAction } from '@/app/actions/admin'
import { formatDateWithSettings } from '@/lib/settings'

export interface PendingAgencySummary {
  id: string
  name: string
  ownerName: string
  contactEmail: string
  contactPhone: string | null
  sector: string | null
  createdAt: string | null
}

interface AdminQuickApprovalListProps {
  pendingAgencies: PendingAgencySummary[]
}

export function AdminQuickApprovalList({ pendingAgencies }: AdminQuickApprovalListProps) {
  const router = useRouter()
  const [busyId, setBusyId] = useState<string | null>(null)
  const [dismissedIds, setDismissedIds] = useState<string[]>([])
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null)
  const [, startTransition] = useTransition()

  const visibleAgencies = pendingAgencies.filter((a) => !dismissedIds.includes(a.id))

  const handleQuickApprove = (agency: PendingAgencySummary) => {
    setFeedback({ text: `"${agency.name}" onaylandı ve Mavi Tik tanımlandı.` })
    setDismissedIds((prev) => (prev.includes(agency.id) ? prev : [...prev, agency.id]))
    setBusyId(agency.id)
    startTransition(async () => {
      const res = await approveAgencyAction(agency.id, true)
      setBusyId(null)
      if (res.error) {
        setDismissedIds((prev) => prev.filter((id) => id !== agency.id))
        setFeedback({ text: res.error, isError: true })
      } else {
        setFeedback({ text: res.message ?? `"${agency.name}" onaylandı ve Mavi Tik tanımlandı.` })
        router.refresh()
      }
    })
  }

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-[#272b37]">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
            <Clock className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Onay Bekleyen Ajans Başvuruları
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Bilgilerini inceleyip tek tıkla Mavi Tik ile onaylayabilirsiniz.
            </p>
          </div>
        </div>

        <Link
          href="/admin/agencies?tab=pending"
          className="text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-400"
        >
          Tümünü Yönet →
        </Link>
      </div>

      {feedback && (
        <div
          className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
            feedback.isError
              ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {visibleAgencies.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-10 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
            <Check className="h-6 w-6" />
          </div>
          <p className="mt-3 text-sm font-bold text-slate-800 dark:text-slate-200">
            Bekleyen ajans başvurusu yok
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Yeni bir ajans kayıt olduğunda burada ve bildirimlerde görünecektir.
          </p>
        </div>
      ) : (
        <div className="mt-4 divide-y divide-slate-100 dark:divide-[#272b37]">
          {visibleAgencies.map((agency) => {
            const isBusy = busyId === agency.id
            return (
              <div
                key={agency.id}
                className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Building2 className="h-4 w-4 shrink-0 text-slate-400" />
                    <span
                      data-no-translate="true"
                      className="truncate text-sm font-bold text-slate-900 dark:text-slate-100"
                    >
                      {agency.name}
                    </span>
                    {agency.sector && (
                      <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-300">
                        {agency.sector}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {agency.ownerName}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Mail className="h-3 w-3" />
                      <span data-no-translate="true">{agency.contactEmail}</span>
                    </span>
                    {agency.contactPhone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3 w-3" />
                        <span>{agency.contactPhone}</span>
                      </span>
                    )}
                    {agency.createdAt && (
                      <span suppressHydrationWarning>
                        Başvuru: {formatDateWithSettings(agency.createdAt)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    href={`/admin/agencies?agencyId=${agency.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-200 dark:hover:bg-[#222632]"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>İncele</span>
                  </Link>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleQuickApprove(agency)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-sky-700 disabled:opacity-50 cursor-pointer"
                  >
                    {isBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <BadgeCheck className="h-3.5 w-3.5" />
                    )}
                    <span>Onayla & Mavi Tik</span>
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
