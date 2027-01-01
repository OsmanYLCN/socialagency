'use client'

import { useActionState, useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowUpRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  PauseCircle,
  Phone,
  PlayCircle,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react'
import {
  adminCreateAgencyAction,
  approveAgencyAction,
  reactivateAgencyAction,
  rejectAgencyAction,
  suspendAgencyAction,
  toggleAgencyVerificationBadgeAction,
  updateAgencyAdminNotesAction,
} from '@/app/actions/admin'
import { adminStartSupportThreadAction } from '@/app/actions/support'
import { VerifiedBadge } from '@/components/dashboard/VerifiedBadge'
import { PLAN_TIER_META, type AgencyPlanTier } from '@/lib/platform-settings'
import { downloadSafeCsv } from '@/lib/csv'
import { generateSecurePassword, getSafeExternalHref, getSafeInstagramHref } from '@/lib/utils'
import { formatDateWithSettings } from '@/lib/settings'

export interface AdminAgencyItem {
  id: string
  name: string
  status: 'pending' | 'approved' | 'rejected' | 'suspended'
  isVerified: boolean
  verifiedAt: string | null
  rejectionReason: string | null
  adminNotes: string
  planTier: string
  planExpiresAt: string | null
  maxBrands: number | null
  maxEmployees: number | null
  contactEmail: string
  contactPhone: string | null
  address: string | null
  establishedYear: number | null
  employeeCount: number | null
  workModel: string | null
  website: string | null
  instagram: string | null
  linkedin: string | null
  sector: string | null
  taxOffice: string | null
  taxId: string | null
  description: string | null
  ownerName: string
  ownerEmail: string
  brandsCount: number
  employeesCount: number
  membersCount: number
  tasksCount: number
  createdAt: string | null
}

type StatusTab = 'all' | 'pending' | 'approved' | 'suspended' | 'rejected'

interface AdminAgenciesClientViewProps {
  agencies: AdminAgencyItem[]
  initialTab: StatusTab
  initialAgencyId?: string
}

const STATUS_BADGE: Record<AdminAgencyItem['status'], { label: string; className: string }> = {
  pending: {
    label: 'Onay Bekliyor',
    className:
      'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300',
  },
  approved: {
    label: 'Onaylı',
    className:
      'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300',
  },
  suspended: {
    label: 'Askıda',
    className:
      'border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-900/50 dark:bg-orange-950/40 dark:text-orange-300',
  },
  rejected: {
    label: 'Reddedildi',
    className:
      'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300',
  },
}

export function AdminAgenciesClientView({
  agencies,
  initialTab,
  initialAgencyId,
}: AdminAgenciesClientViewProps) {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<StatusTab>(initialTab)
  const [search, setSearch] = useState('')
  const [selectedAgencyId, setSelectedAgencyId] = useState<string | null>(initialAgencyId ?? null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null)

  const selectedAgency = useMemo(
    () => (selectedAgencyId ? agencies.find((a) => a.id === selectedAgencyId) ?? null : null),
    [agencies, selectedAgencyId]
  )

  const counts = useMemo(
    () => ({
      all: agencies.length,
      pending: agencies.filter((a) => a.status === 'pending').length,
      approved: agencies.filter((a) => a.status === 'approved').length,
      suspended: agencies.filter((a) => a.status === 'suspended').length,
      rejected: agencies.filter((a) => a.status === 'rejected').length,
    }),
    [agencies]
  )

  const filteredAgencies = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr-TR')
    return agencies.filter((a) => {
      if (activeTab !== 'all' && a.status !== activeTab) return false
      if (!q) return true
      return (
        a.name.toLocaleLowerCase('tr-TR').includes(q) ||
        a.ownerName.toLocaleLowerCase('tr-TR').includes(q) ||
        a.contactEmail.toLocaleLowerCase('tr-TR').includes(q) ||
        (a.sector ?? '').toLocaleLowerCase('tr-TR').includes(q)
      )
    })
  }, [agencies, activeTab, search])

  const TABS: Array<{ id: StatusTab; label: string; count: number }> = [
    { id: 'pending', label: 'Onay Bekleyenler', count: counts.pending },
    { id: 'approved', label: 'Onaylı & Mavi Tikli', count: counts.approved },
    { id: 'suspended', label: 'Askıya Alınanlar', count: counts.suspended },
    { id: 'rejected', label: 'Reddedilenler', count: counts.rejected },
    { id: 'all', label: 'Tümü', count: counts.all },
  ]

  const notifyFeedback = (text: string, isError = false) => {
    setFeedback({ text, isError })
    router.refresh()
  }

  const handleExportCsv = () => {
    downloadSafeCsv(
      'smaup-ajanslar.csv',
      [
        'Ajans Adı',
        'Durum',
        'Mavi Tik',
        'Paket',
        'Yetkili',
        'E-posta',
        'Telefon',
        'Sektör',
        'Marka Sayısı',
        'Çalışan Sayısı',
        'Görev Sayısı',
        'Kayıt Tarihi',
      ],
      filteredAgencies.map((a) => [
        a.name,
        STATUS_BADGE[a.status].label,
        a.isVerified ? 'Evet' : 'Hayır',
        PLAN_TIER_META[a.planTier as AgencyPlanTier]?.label ?? a.planTier,
        a.ownerName,
        a.contactEmail,
        a.contactPhone ?? '-',
        a.sector ?? '-',
        a.brandsCount,
        a.employeesCount,
        a.tasksCount,
        a.createdAt ? formatDateWithSettings(a.createdAt) : '-',
      ])
    )
  }

  return (
    <div className="space-y-6">
      {/* Başlık */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            Ajanslar & Onay Merkezi
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Ajans başvurularını inceleyin, paket/kota tanımlayın, yeni ajans oluşturun veya detaylı yönetin.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-[#272b37] dark:bg-[#16181f] dark:text-slate-200 dark:hover:bg-[#1e212b] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>CSV İndir</span>
          </button>

          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Yeni Ajans Oluştur</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold ${
            feedback.isError
              ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="rounded-lg p-1 hover:bg-black/5 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Sekmeler & Arama */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-2xs dark:border-[#272b37] dark:bg-[#16181f]">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-[#1e212b]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] tabular-nums ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : tab.id === 'pending' && tab.count > 0
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-[#222632] dark:text-slate-300'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            )
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ajans adı, yetkili, e-posta, sektör..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-[#272b37] dark:bg-[#16181f] dark:text-slate-100 dark:focus:ring-indigo-950/40"
          />
        </div>
      </div>

      {/* Ajans Listesi */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
        {filteredAgencies.length === 0 ? (
          <div className="py-16 text-center text-xs text-slate-500 dark:text-slate-400">
            Bu filtrede görüntülenecek ajans bulunamadı.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:border-[#272b37] dark:bg-[#14161d]">
                <tr>
                  <th className="px-5 py-3.5">Ajans & Sektör</th>
                  <th className="px-4 py-3.5">Yetkili & İletişim</th>
                  <th className="px-4 py-3.5">Paket & Kota</th>
                  <th className="px-4 py-3.5">Durum</th>
                  <th className="px-4 py-3.5">Kayıt Tarihi</th>
                  <th className="px-5 py-3.5 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#272b37]">
                {filteredAgencies.map((agency) => {
                  const badge = STATUS_BADGE[agency.status]
                  const planMeta =
                    PLAN_TIER_META[agency.planTier as AgencyPlanTier] ?? PLAN_TIER_META.trial
                  return (
                    <tr
                      key={agency.id}
                      onClick={() => setSelectedAgencyId(agency.id)}
                      className="transition-colors hover:bg-slate-50/70 cursor-pointer dark:hover:bg-[#1a1d25]"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <span
                            data-no-translate="true"
                            className="font-bold text-slate-900 dark:text-slate-100"
                          >
                            {agency.name}
                          </span>
                          {agency.isVerified && <VerifiedBadge size="sm" />}
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {agency.sector || 'Sektör belirtilmedi'}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-800 dark:text-slate-200">
                          {agency.ownerName}
                        </p>
                        <p
                          data-no-translate="true"
                          className="text-[11px] text-slate-500 dark:text-slate-400"
                        >
                          {agency.contactEmail}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-bold ${planMeta.badgeClass}`}
                        >
                          {planMeta.label}
                        </span>
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {agency.brandsCount}/{agency.maxBrands ?? '∞'} Marka •{' '}
                          {agency.employeesCount}/{agency.maxEmployees ?? '∞'} Çalışan
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-slate-500 dark:text-slate-400">
                        <span suppressHydrationWarning>
                          {agency.createdAt ? formatDateWithSettings(agency.createdAt) : '-'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setSelectedAgencyId(agency.id)
                            }}
                            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:border-indigo-300 hover:text-indigo-600 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-200 cursor-pointer"
                          >
                            Hızlı İncele
                          </button>
                          <Link
                            href={`/admin/agencies/${agency.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                          >
                            <span>Detay</span>
                            <ArrowUpRight className="h-3 w-3" />
                          </Link>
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

      {/* Ajans İnceleme Çekmecesi */}
      {selectedAgency && (
        <AgencyReviewDrawer
          key={selectedAgency.id}
          agency={selectedAgency}
          onClose={() => setSelectedAgencyId(null)}
          onFeedback={notifyFeedback}
        />
      )}

      {/* Manuel Yeni Ajans Oluşturma Modalı */}
      {isCreateOpen && (
        <AdminCreateAgencyModal
          onClose={() => setIsCreateOpen(false)}
          onSuccess={(msg) => {
            setIsCreateOpen(false)
            notifyFeedback(msg)
          }}
        />
      )}
    </div>
  )
}

function AgencyReviewDrawer({
  agency,
  onClose,
  onFeedback,
}: {
  agency: AdminAgencyItem
  onClose: () => void
  onFeedback: (text: string, isError?: boolean) => void
}) {
  const [isPending, startTransition] = useTransition()
  const [notes, setNotes] = useState(agency.adminNotes)
  const [reasonMode, setReasonMode] = useState<'reject' | 'suspend' | null>(null)
  const [reasonText, setReasonText] = useState('')
  const [showMessageBox, setShowMessageBox] = useState(false)

  const [msgState, msgFormAction, isMsgPending] = useActionState(
    async (
      prev: { success?: boolean; error?: string; message?: string } | null,
      formData: FormData
    ) => {
      const res = await adminStartSupportThreadAction(prev, formData)
      if (res.success) {
        setShowMessageBox(false)
        onFeedback(res.message ?? 'Mesaj gönderildi.')
      }
      return res
    },
    null
  )

  const safeWebsite = getSafeExternalHref(agency.website, true)
  const safeLinkedin = getSafeExternalHref(agency.linkedin, true)
  const safeInstagram = getSafeInstagramHref(agency.instagram)
  const statusBadge = STATUS_BADGE[agency.status]

  const runAction = (fn: () => Promise<{ success?: boolean; error?: string; message?: string }>) => {
    startTransition(async () => {
      const res = await fn()
      if (res.error) {
        onFeedback(res.error, true)
      } else {
        setReasonMode(null)
        setReasonText('')
        onFeedback(res.message ?? 'İşlem tamamlandı.')
      }
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl dark:border-l dark:border-[#272b37] dark:bg-[#14161d]">
        {/* Üst Başlık */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5 dark:border-[#272b37]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                data-no-translate="true"
                className="text-lg font-black text-slate-900 dark:text-slate-100"
              >
                {agency.name}
              </h2>
              {agency.isVerified && <VerifiedBadge showLabel />}
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusBadge.className}`}
              >
                {statusBadge.label}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Yetkili: <strong className="text-slate-700 dark:text-slate-200">{agency.ownerName}</strong> •{' '}
              <span data-no-translate="true">{agency.ownerEmail}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={`/admin/agencies/${agency.id}`}
              className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              <span>Tam Yönet</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#222632] cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Kaydırılabilir İçerik */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Hızlı Aksiyon Barı */}
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-3 dark:border-[#272b37] dark:bg-[#1a1d25]">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Yönetim Kararı & Doğrulama
            </p>

            <div className="flex flex-wrap gap-2">
              {agency.status === 'pending' && (
                <>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => runAction(() => approveAgencyAction(agency.id, true))}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-sky-700 disabled:opacity-50 cursor-pointer"
                  >
                    {isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <BadgeCheck className="h-4 w-4" />
                    )}
                    <span>Onayla & Mavi Tik Ver</span>
                  </button>

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => setReasonMode('reject')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300 cursor-pointer"
                  >
                    <XCircle className="h-4 w-4" />
                    <span>Başvuruyu Reddet</span>
                  </button>
                </>
              )}

              {agency.status === 'approved' && (
                <>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      runAction(() =>
                        toggleAgencyVerificationBadgeAction(agency.id, !agency.isVerified)
                      )
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                      agency.isVerified
                        ? 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-[#272b37] dark:bg-[#16181f] dark:text-slate-200'
                        : 'bg-sky-600 text-white hover:bg-sky-700'
                    }`}
                  >
                    <BadgeCheck className="h-4 w-4" />
                    <span>{agency.isVerified ? 'Mavi Tiki Kaldır' : 'Mavi Tik Ver'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => setReasonMode('suspend')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-orange-200 bg-orange-50 px-3.5 py-2 text-xs font-bold text-orange-700 hover:bg-orange-100 dark:border-orange-900/50 dark:bg-orange-950/40 dark:text-orange-300 cursor-pointer"
                  >
                    <PauseCircle className="h-4 w-4" />
                    <span>Askıya Al</span>
                  </button>
                </>
              )}

              {(agency.status === 'suspended' || agency.status === 'rejected') && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => runAction(() => reactivateAgencyAction(agency.id))}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                >
                  {isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <PlayCircle className="h-4 w-4" />
                  )}
                  <span>Yeniden Onayla & Aktifleştir</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowMessageBox((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900/50 dark:bg-indigo-950/40 dark:text-indigo-300 cursor-pointer"
              >
                <MessageSquare className="h-4 w-4" />
                <span>Ajansa Mesaj Gönder</span>
              </button>
            </div>

            {/* Red / Askıya Alma Gerekçe Kutusu */}
            {reasonMode && (
              <div className="mt-3 rounded-xl border border-rose-200 bg-white p-3.5 space-y-2.5 dark:border-rose-900/50 dark:bg-[#16181f]">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {reasonMode === 'reject'
                    ? 'Red Gerekçesi (Ajans sahibine girişte gösterilir)'
                    : 'Askıya Alma Notu (Opsiyonel)'}
                </p>
                <textarea
                  rows={2}
                  value={reasonText}
                  onChange={(e) => setReasonText(e.target.value)}
                  placeholder={
                    reasonMode === 'reject'
                      ? 'Örn: Vergi bilgileri veya ajans web sitesi doğrulanamadı.'
                      : 'Örn: Hesap incelemesi nedeniyle geçici olarak askıya alındı.'
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none focus:border-rose-400 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setReasonMode(null)
                      setReasonText('')
                    }}
                    className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 cursor-pointer"
                  >
                    Vazgeç
                  </button>
                  <button
                    type="button"
                    disabled={isPending || (reasonMode === 'reject' && !reasonText.trim())}
                    onClick={() =>
                      runAction(() =>
                        reasonMode === 'reject'
                          ? rejectAgencyAction(agency.id, reasonText)
                          : suspendAgencyAction(agency.id, reasonText)
                      )
                    }
                    className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                  >
                    {reasonMode === 'reject' ? 'Reddetmeyi Onayla' : 'Askıya Al'}
                  </button>
                </div>
              </div>
            )}

            {/* Ajansa Hızlı Mesaj Başlatma */}
            {showMessageBox && (
              <form
                action={msgFormAction}
                className="mt-3 rounded-xl border border-indigo-200 bg-white p-3.5 space-y-2.5 dark:border-indigo-900/50 dark:bg-[#16181f]"
              >
                <input type="hidden" name="agency_id" value={agency.id} />
                <input type="hidden" name="category" value="verification" />
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Ajans Sahibine Doğrudan Mesaj / Bilgi Talebi
                </p>
                {msgState?.error && (
                  <p className="text-xs font-semibold text-rose-600">{msgState.error}</p>
                )}
                <input
                  type="text"
                  name="subject"
                  required
                  defaultValue={
                    agency.status === 'pending'
                      ? 'Ajans başvurunuz hakkında ek bilgi talebi'
                      : 'Platform yönetiminden bilgilendirme'
                  }
                  className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                />
                <textarea
                  name="body"
                  rows={3}
                  required
                  placeholder="Ajans sahibine iletmek istediğiniz mesajı yazın..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowMessageBox(false)}
                    className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 cursor-pointer"
                  >
                    Vazgeç
                  </button>
                  <button
                    type="submit"
                    disabled={isMsgPending}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                  >
                    {isMsgPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    <span>Mesajı Gönder</span>
                  </button>
                </div>
              </form>
            )}
          </div>

          {agency.rejectionReason && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200/80 bg-rose-50/70 p-4 text-xs text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-bold">Kayıtlı Red / Askıya Alma Gerekçesi</p>
                <p className="mt-0.5">{agency.rejectionReason}</p>
              </div>
            </div>
          )}

          {/* Kullanım Özeti */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 text-center dark:border-[#272b37] dark:bg-[#1a1d25]">
              <p className="text-[11px] font-semibold text-slate-400">Marka / Müşteri</p>
              <p className="mt-1 text-lg font-black text-slate-900 tabular-nums dark:text-slate-100">
                {agency.brandsCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 text-center dark:border-[#272b37] dark:bg-[#1a1d25]">
              <p className="text-[11px] font-semibold text-slate-400">Kayıtlı Hesap</p>
              <p className="mt-1 text-lg font-black text-slate-900 tabular-nums dark:text-slate-100">
                {agency.membersCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 text-center dark:border-[#272b37] dark:bg-[#1a1d25]">
              <p className="text-[11px] font-semibold text-slate-400">Toplam Görev</p>
              <p className="mt-1 text-lg font-black text-slate-900 tabular-nums dark:text-slate-100">
                {agency.tasksCount}
              </p>
            </div>
          </div>

          {/* Kurumsal & İletişim Detayları */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3 text-xs dark:border-[#272b37] dark:bg-[#16181f]">
            <h3 className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
              <Building2 className="h-4 w-4 text-indigo-500" />
              <span>Kurumsal & İletişim Bilgileri</span>
            </h3>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                <Mail className="h-3.5 w-3.5 text-slate-400" />
                <span data-no-translate="true">{agency.contactEmail}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                <Phone className="h-3.5 w-3.5 text-slate-400" />
                <span>{agency.contactPhone || 'Telefon girilmemiş'}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                <span>
                  Kuruluş: {agency.establishedYear ?? '-'} • Ekip Kapasitesi:{' '}
                  {agency.employeeCount ?? '-'}
                </span>
              </div>
              <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                <Receipt className="h-3.5 w-3.5 text-slate-400" />
                <span>
                  Vergi: {agency.taxOffice || '-'} / {agency.taxId || '-'}
                </span>
              </div>
            </div>

            {agency.address && (
              <div className="flex items-start gap-2 pt-1 text-slate-600 dark:text-slate-300">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>{agency.address}</span>
              </div>
            )}

            {agency.description && (
              <p className="rounded-xl bg-slate-50 p-3 text-slate-600 leading-relaxed dark:bg-[#1a1d25] dark:text-slate-300">
                {agency.description}
              </p>
            )}

            {/* Dijital Bağlantılar */}
            <div className="flex flex-wrap gap-2 pt-1">
              {safeWebsite && (
                <a
                  href={safeWebsite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-indigo-600 hover:bg-indigo-50 dark:border-[#272b37] dark:text-indigo-400"
                >
                  <Globe className="h-3 w-3" />
                  <span>Web Sitesi</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
              {safeInstagram && (
                <a
                  href={safeInstagram.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-fuchsia-600 hover:bg-fuchsia-50 dark:border-[#272b37] dark:text-fuchsia-400"
                >
                  <span>@{safeInstagram.handle}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
              {safeLinkedin && (
                <a
                  href={safeLinkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-blue-600 hover:bg-blue-50 dark:border-[#272b37] dark:text-blue-400"
                >
                  <span>LinkedIn</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
              {!safeWebsite && !safeInstagram && !safeLinkedin && (
                <span className="text-[11px] text-slate-400">Dijital kanal bağlantısı eklenmemiş.</span>
              )}
            </div>
          </div>

          {/* İç Yönetici Notu */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3 dark:border-[#272b37] dark:bg-[#16181f]">
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                İç Yönetici Notları (Sadece Süper Admin Görür)
              </h3>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Ajansla yapılan telefon görüşmeleri veya doğrulama detaylarını not alabilirsiniz.
              </p>
            </div>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ajans hakkında dahili notlar..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
            />
            <div className="flex justify-end">
              <button
                type="button"
                disabled={isPending}
                onClick={() => runAction(() => updateAgencyAdminNotesAction(agency.id, notes))}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-500 cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Notu Kaydet</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function AdminCreateAgencyModal({
  onClose,
  onSuccess,
}: {
  onClose: () => void
  onSuccess: (msg: string) => void
}) {
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)

  const [state, formAction, isPending] = useActionState(
    async (
      prev: { success?: boolean; error?: string; message?: string } | null,
      formData: FormData
    ) => {
      const res = await adminCreateAgencyAction(prev, formData)
      if (res.success) {
        onSuccess(res.message ?? 'Yeni ajans oluşturuldu.')
      }
      return res
    },
    null
  )

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-[#272b37] dark:bg-[#16181f]">
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-[#272b37]">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Yeni Ajans & Yetkili Hesabı Oluştur
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Telefon veya satış görüşmesiyle gelen bir ajansı doğrudan sisteme açın.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {state?.error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
            {state.error}
          </div>
        )}

        <form action={formAction} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Ajans Adı <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="agency_name"
                required
                placeholder="Örn: Nova Dijital Ajans"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Yetkili Ad Soyad <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="owner_name"
                required
                placeholder="Örn: Mehmet Kaya"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Giriş E-postası <span className="text-rose-500">*</span>
              </label>
              <input
                type="email"
                name="email"
                required
                placeholder="kurucu@ajans.com"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Telefon
              </label>
              <input
                type="tel"
                name="phone"
                maxLength={24}
                placeholder="+90 5XX XXX XX XX / +1 415 555 0199"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Başlangıç Şifresi <span className="text-rose-500">*</span>
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type={showPw ? 'text' : 'password'}
                  name="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="En az 6 karakter"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-3 pr-9 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((p) => !p)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPassword(generateSecurePassword())
                  setShowPw(true)
                }}
                title="Güvenli şifre üret"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-300 cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Başlangıç Paketi
              </label>
              <select
                name="plan_tier"
                defaultValue="starter"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 outline-none cursor-pointer dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              >
                <option value="trial">Deneme (5 Marka / 3 Çalışan)</option>
                <option value="starter">Başlangıç (15 Marka / 8 Çalışan)</option>
                <option value="pro">Profesyonel (50 Marka / 25 Çalışan)</option>
                <option value="enterprise">Kurumsal (Sınırsız)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Sektör / Uzmanlık
              </label>
              <input
                type="text"
                name="sector"
                placeholder="Örn: 360° Dijital Pazarlama"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Web Sitesi
              </label>
              <input
                type="text"
                name="website"
                placeholder="https://ajans.com"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Adres
              </label>
              <input
                type="text"
                name="address"
                placeholder="İlçe / İl"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 rounded-xl border border-sky-200/80 bg-sky-50/50 px-3.5 py-2.5 text-xs font-semibold text-sky-900 cursor-pointer dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-200">
            <input
              type="checkbox"
              name="approve_now"
              value="true"
              defaultChecked
              className="h-4 w-4 rounded border-sky-300 text-sky-600 focus:ring-sky-500"
            />
            <span>Oluştururken hemen onayla ve Mavi Tik rozeti tanımla</span>
          </label>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-[#272b37]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-[#272b37] dark:text-slate-300 cursor-pointer"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Ajansı Oluştur</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
