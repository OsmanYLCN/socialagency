'use client'

import { useActionState, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Building2,
  Calendar,
  Check,
  CheckSquare,
  Crown,
  Loader2,
  LogOut,
  PauseCircle,
  PlayCircle,
  Power,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import {
  adminDeleteAgencyAction,
  adminDeleteBrandAction,
  adminDeleteMeetingAction,
  adminDeleteTaskAction,
  adminRevokeUserSessionsAction,
  adminUpdateAgencyAction,
  adminUpdateAgencyPlanAction,
  approveAgencyAction,
  reactivateAgencyAction,
  suspendAgencyAction,
  toggleAgencyVerificationBadgeAction,
  toggleUserActiveStatusAction,
} from '@/app/actions/admin'
import { VerifiedBadge } from '@/components/dashboard/VerifiedBadge'
import { PLAN_TIER_META, type AgencyPlanTier } from '@/lib/platform-settings'
import { formatBytes } from '@/lib/storage-shared'
import { formatDateWithSettings } from '@/lib/settings'
import { formatCompactMoney, type CurrencyCode } from '@/lib/currency'

export interface AdminAgencyDetailDTO {
  id: string
  name: string
  status: 'pending' | 'approved' | 'rejected' | 'suspended'
  isVerified: boolean
  planTier: string
  planExpiresAt: string
  maxBrands: number | null
  maxEmployees: number | null
  maxStorageGb: number | null
  usedStorageBytes: number
  currency: CurrencyCode
  contactEmail: string
  contactPhone: string
  establishedYear: number | null
  employeeCount: number | null
  workModel: string
  address: string
  website: string
  instagram: string
  linkedin: string
  sector: string
  taxOffice: string
  taxId: string
  description: string
  rejectionReason: string | null
  createdAt: string | null
  brands: {
    id: string
    name: string
    monthlyFee: number
    contactName: string
    contactEmail: string
    tasksCount: number
    createdAt: string | null
  }[]
  members: {
    id: string
    fullName: string
    email: string
    role: string
    isActive: boolean
    brandName: string | null
    lastSignInAt: string | null
  }[]
  tasks: {
    id: string
    brandName: string
    assigneeName: string
    platform: string
    content: string
    status: string
    dueDate: string
  }[]
  meetings: {
    id: string
    title: string
    brandName: string
    platform: string
    status: string
    scheduledAt: string
  }[]
  financeSummary: {
    collectedIncome: number
    realizedExpense: number
    netCash: number
    pendingReceivables: number
    invoicesCount: number
    pendingPayrollCount: number
    pendingTaxCount: number
  }
}

type DetailTab = 'general' | 'plan' | 'brands' | 'members' | 'operations' | 'finance'

function formatTRY(n: number, currency: CurrencyCode = 'TRY'): string {
  return formatCompactMoney(n, currency)
}

const ROLE_LABELS: Record<string, string> = {
  agency_owner: 'Ajans Sahibi',
  employee: 'Çalışan',
  customer: 'Müşteri',
}

export function AdminAgencyDetailClientView({ agency }: { agency: AdminAgencyDetailDTO }) {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<DetailTab>('general')
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null)
  const [confirmDeleteText, setConfirmDeleteText] = useState('')
  const [isPending, startTransition] = useTransition()

  const employeesCount = agency.members.filter((m) => m.role === 'employee').length
  const planMeta = PLAN_TIER_META[agency.planTier as AgencyPlanTier] ?? PLAN_TIER_META.trial

  const [editState, editFormAction, isEditPending] = useActionState(
    async (
      prev: { success?: boolean; error?: string; message?: string } | null,
      formData: FormData
    ) => {
      const res = await adminUpdateAgencyAction(prev, formData)
      if (res.success) {
        setFeedback({ text: res.message ?? 'Ajans bilgileri güncellendi.' })
        router.refresh()
      }
      return res
    },
    null
  )

  const [planState, planFormAction, isPlanPending] = useActionState(
    async (
      prev: { success?: boolean; error?: string; message?: string } | null,
      formData: FormData
    ) => {
      const res = await adminUpdateAgencyPlanAction(prev, formData)
      if (res.success) {
        setFeedback({ text: res.message ?? 'Paket ve kotalar kaydedildi.' })
        router.refresh()
      }
      return res
    },
    null
  )

  const [deleteState, deleteFormAction, isDeletePending] = useActionState(
    async (
      prev: { success?: boolean; error?: string; message?: string } | null,
      formData: FormData
    ) => {
      const res = await adminDeleteAgencyAction(prev, formData)
      if (res.success) {
        router.push('/admin/agencies')
        router.refresh()
      }
      return res
    },
    null
  )

  const runQuickAction = (
    fn: () => Promise<{ success?: boolean; error?: string; message?: string }>
  ) => {
    setFeedback(null)
    startTransition(async () => {
      const res = await fn()
      if (res.error) setFeedback({ text: res.error, isError: true })
      else {
        setFeedback({ text: res.message ?? 'İşlem tamamlandı.' })
        router.refresh()
      }
    })
  }

  const TABS: Array<{ id: DetailTab; label: string; icon: React.ElementType; count?: number }> = [
    { id: 'general', label: 'Bilgiler & Durum', icon: Building2 },
    { id: 'plan', label: 'Paket & Kota', icon: Crown },
    { id: 'brands', label: 'Markalar', icon: Users, count: agency.brands.length },
    { id: 'members', label: 'Ekip & Hesaplar', icon: Users, count: agency.members.length },
    {
      id: 'operations',
      label: 'Görev & Toplantı',
      icon: CheckSquare,
      count: agency.tasks.length + agency.meetings.length,
    },
    { id: 'finance', label: 'Finans Özeti', icon: Wallet },
  ]

  return (
    <div className="space-y-6">
      {/* Üst Navigasyon ve Başlık */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200/80 pb-5 lg:flex-row lg:items-center dark:border-[#272b37]">
        <div className="space-y-1.5">
          <Link
            href="/admin/agencies"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600 dark:text-slate-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Ajanslar Listesine Dön</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1
              data-no-translate="true"
              className="text-xl font-black tracking-tight text-slate-900 sm:text-2xl dark:text-slate-100"
            >
              {agency.name}
            </h1>
            {agency.isVerified && <VerifiedBadge showLabel />}
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${planMeta.badgeClass}`}
            >
              {planMeta.label}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {agency.status === 'pending' && (
            <button
              type="button"
              disabled={isPending}
              onClick={() => runQuickAction(() => approveAgencyAction(agency.id, true))}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-50 cursor-pointer"
            >
              <BadgeCheck className="h-4 w-4" />
              <span>Onayla & Mavi Tik Ver</span>
            </button>
          )}
          {agency.status === 'approved' && (
            <>
              <button
                type="button"
                disabled={isPending}
                onClick={() =>
                  runQuickAction(() =>
                    toggleAgencyVerificationBadgeAction(agency.id, !agency.isVerified)
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-[#272b37] dark:bg-[#16181f] dark:text-slate-200 cursor-pointer"
              >
                <BadgeCheck className="h-4 w-4 text-sky-500" />
                <span>{agency.isVerified ? 'Mavi Tiki Kaldır' : 'Mavi Tik Ver'}</span>
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  if (window.confirm(`"${agency.name}" ajansını askıya almak istiyor musunuz?`)) {
                    runQuickAction(() => suspendAgencyAction(agency.id))
                  }
                }}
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
              onClick={() => runQuickAction(() => reactivateAgencyAction(agency.id))}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              <PlayCircle className="h-4 w-4" />
              <span>Yeniden Aktifleştir</span>
            </button>
          )}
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

      {/* Sekme Çubuğu */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-2xs dark:border-[#272b37] dark:bg-[#16181f]">
        {TABS.map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-[#1e212b]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] tabular-nums ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 text-slate-600 dark:bg-[#222632] dark:text-slate-300'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* 1. SEKME: KURUMSAL BİLGİLERİ DÜZENLEME & KALICI SİLME */}
      {activeTab === 'general' && (
        <div className="space-y-6">
          <form
            action={editFormAction}
            className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-5 dark:border-[#272b37] dark:bg-[#16181f]"
          >
            <input type="hidden" name="agency_id" value={agency.id} />
            <div className="border-b border-slate-100 pb-3 dark:border-[#272b37]">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Ajans Bilgilerini Düzenle
              </h2>
            </div>

            {editState?.error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
                {editState.error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Ajans Adı <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="name"
                  required
                  defaultValue={agency.name}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  İletişim E-postası <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  name="contact_email"
                  required
                  defaultValue={agency.contactEmail}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Telefon
                </label>
                <input
                  type="text"
                  name="contact_phone"
                  defaultValue={agency.contactPhone}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Sektör
                </label>
                <input
                  type="text"
                  name="sector"
                  defaultValue={agency.sector}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Kuruluş Yılı
                </label>
                <input
                  type="number"
                  name="established_year"
                  defaultValue={agency.establishedYear ?? ''}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Çalışma Modeli
                </label>
                <select
                  name="work_model"
                  defaultValue={agency.workModel}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none cursor-pointer dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                >
                  <option value="">Seçilmedi</option>
                  <option value="office">Ofis</option>
                  <option value="hybrid">Hibrit</option>
                  <option value="remote">Uzaktan</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Web Sitesi
                </label>
                <input
                  type="text"
                  name="website"
                  defaultValue={agency.website}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Instagram
                </label>
                <input
                  type="text"
                  name="instagram"
                  defaultValue={agency.instagram}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  LinkedIn
                </label>
                <input
                  type="text"
                  name="linkedin"
                  defaultValue={agency.linkedin}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Vergi Dairesi
                </label>
                <input
                  type="text"
                  name="tax_office"
                  defaultValue={agency.taxOffice}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Vergi / TC No
                </label>
                <input
                  type="text"
                  name="tax_id"
                  defaultValue={agency.taxId}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Ekip Kapasitesi
                </label>
                <input
                  type="number"
                  name="employee_count"
                  defaultValue={agency.employeeCount ?? ''}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Adres
              </label>
              <input
                type="text"
                name="address"
                defaultValue={agency.address}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Açıklama / Biyografi
              </label>
              <textarea
                name="description"
                rows={3}
                defaultValue={agency.description}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isEditPending}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                {isEditPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                <span>Değişiklikleri Kaydet</span>
              </button>
            </div>
          </form>

          {/* Tehlikeli Bölge: Ajansı Kalıcı Sil */}
          <div className="rounded-2xl border border-rose-200/90 bg-rose-50/40 p-6 space-y-4 dark:border-rose-900/50 dark:bg-rose-950/20">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-rose-900 dark:text-rose-200">
                  Ajansı Kalıcı Olarak Sil
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-rose-700/90 dark:text-rose-300/80">
                  Bu işlem ajansı, bağlı tüm markaları, çalışan ve müşteri hesaplarını, görevleri,
                  toplantıları ve finans kayıtlarını geri döndürülemez şekilde siler.
                </p>
              </div>
            </div>

            {deleteState?.error && (
              <p className="text-xs font-bold text-rose-600 dark:text-rose-400">{deleteState.error}</p>
            )}

            <form action={deleteFormAction} className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <input type="hidden" name="agency_id" value={agency.id} />
              <input
                type="text"
                name="confirm_name"
                value={confirmDeleteText}
                onChange={(e) => setConfirmDeleteText(e.target.value)}
                placeholder={`Onay için ajans adını yazın: ${agency.name}`}
                className="h-10 flex-1 rounded-xl border border-rose-200 bg-white px-3 text-xs text-slate-900 outline-none focus:border-rose-500 dark:border-rose-900/50 dark:bg-[#16181f] dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={
                  isDeletePending ||
                  confirmDeleteText.trim().toLocaleLowerCase('tr-TR') !==
                    agency.name.trim().toLocaleLowerCase('tr-TR')
                }
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-40 cursor-pointer"
              >
                {isDeletePending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                <span>Kalıcı Olarak Sil</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 2. SEKME: PAKET / ABONELİK & KOTA YÖNETİMİ */}
      {activeTab === 'plan' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4 dark:border-[#272b37] dark:bg-[#16181f]">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Canlı Kota Kullanımı
              </h2>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-600 dark:text-slate-300">Marka / Müşteri Kotası</span>
                  <span className="tabular-nums text-slate-900 dark:text-slate-100">
                    {agency.brands.length} / {agency.maxBrands ?? 'Sınırsız'}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#1e212b]">
                  <div
                    className="h-full rounded-full bg-indigo-600"
                    style={{
                      width: agency.maxBrands
                        ? `${Math.min(100, Math.round((agency.brands.length / agency.maxBrands) * 100))}%`
                        : '15%',
                    }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-600 dark:text-slate-300">Çalışan Kotası</span>
                  <span className="tabular-nums text-slate-900 dark:text-slate-100">
                    {employeesCount} / {agency.maxEmployees ?? 'Sınırsız'}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#1e212b]">
                  <div
                    className="h-full rounded-full bg-emerald-500"
                    style={{
                      width: agency.maxEmployees
                        ? `${Math.min(100, Math.round((employeesCount / agency.maxEmployees) * 100))}%`
                        : '15%',
                    }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-600 dark:text-slate-300">Medya Kasası Depolama</span>
                  <span className="tabular-nums text-slate-900 dark:text-slate-100">
                    {formatBytes(agency.usedStorageBytes)} /{' '}
                    {agency.maxStorageGb ? `${agency.maxStorageGb} GB` : 'Sınırsız'}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#1e212b]">
                  <div
                    className="h-full rounded-full bg-sky-500"
                    style={{
                      width: agency.maxStorageGb
                        ? `${Math.min(100, Math.round((agency.usedStorageBytes / (agency.maxStorageGb * 1024 * 1024 * 1024)) * 100))}%`
                        : '12%',
                    }}
                  />
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600 dark:bg-[#1a1d25] dark:text-slate-300">
                <p>
                  <strong>Aktif Paket:</strong> {planMeta.label}
                </p>
                <p className="mt-1">
                  <strong>Bitiş Tarihi:</strong>{' '}
                  {agency.planExpiresAt ? formatDateWithSettings(agency.planExpiresAt) : 'Süresiz'}
                </p>
              </div>
            </div>
          </div>

          <form
            action={planFormAction}
            className="lg:col-span-7 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4 dark:border-[#272b37] dark:bg-[#16181f]"
          >
            <input type="hidden" name="agency_id" value={agency.id} />
            <h2 className="border-b border-slate-100 pb-3 text-sm font-bold text-slate-900 dark:border-[#272b37] dark:text-slate-100">
              Paket & Kullanım Limitlerini Güncelle
            </h2>

            {planState?.error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                {planState.error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Abonelik Paketi
                </label>
                <select
                  name="plan_tier"
                  defaultValue={agency.planTier}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 outline-none cursor-pointer dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                >
                  <option value="trial">Deneme (Trial)</option>
                  <option value="starter">Başlangıç</option>
                  <option value="pro">Profesyonel</option>
                  <option value="enterprise">Kurumsal (Sınırsız)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Abonelik Bitiş Tarihi (Boş = Süresiz)
                </label>
                <input
                  type="date"
                  name="plan_expires_at"
                  defaultValue={agency.planExpiresAt}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Maksimum Marka / Müşteri (Boş = Sınırsız)
                </label>
                <input
                  type="number"
                  name="max_brands"
                  min="1"
                  defaultValue={agency.maxBrands ?? ''}
                  placeholder="Sınırsız"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Maksimum Çalışan (Boş = Sınırsız)
                </label>
                <input
                  type="number"
                  name="max_employees"
                  min="1"
                  defaultValue={agency.maxEmployees ?? ''}
                  placeholder="Sınırsız"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Maksimum Medya Depolama — GB (Boş = Sınırsız)
                </label>
                <input
                  type="number"
                  name="max_storage_gb"
                  min="1"
                  defaultValue={agency.maxStorageGb ?? ''}
                  placeholder="Sınırsız"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={isPlanPending}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                {isPlanPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                <span>Paketi & Kotaları Kaydet</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 3. SEKME: MARKALAR & MÜŞTERİLER */}
      {activeTab === 'brands' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
          {agency.brands.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-500">Bu ajansa bağlı marka bulunmuyor.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:border-[#272b37] dark:bg-[#14161d]">
                  <tr>
                    <th className="px-5 py-3.5">Marka</th>
                    <th className="px-4 py-3.5">Müşteri Yetkilisi</th>
                    <th className="px-4 py-3.5">Aylık Ücret</th>
                    <th className="px-4 py-3.5">Görevler</th>
                    <th className="px-5 py-3.5 text-right">Müdahale</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#272b37]">
                  {agency.brands.map((brand) => (
                    <tr key={brand.id}>
                      <td className="px-5 py-3.5 font-bold text-slate-900 dark:text-slate-100">
                        {brand.name}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-700 dark:text-slate-200">{brand.contactName}</p>
                        <p className="text-[11px] text-slate-400">{brand.contactEmail}</p>
                      </td>
                      <td className="px-4 py-3.5 font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                        {formatTRY(brand.monthlyFee, agency.currency)}
                      </td>
                      <td className="px-4 py-3.5 tabular-nums text-slate-500">{brand.tasksCount}</td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => {
                            if (window.confirm(`"${brand.name}" markasını ve bağlı görevlerini silmek istiyor musunuz?`)) {
                              runQuickAction(() => adminDeleteBrandAction(brand.id))
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Kaldır</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 4. SEKME: EKİP & HESAPLAR */}
      {activeTab === 'members' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:border-[#272b37] dark:bg-[#14161d]">
                <tr>
                  <th className="px-5 py-3.5">Kullanıcı</th>
                  <th className="px-4 py-3.5">Rol</th>
                  <th className="px-4 py-3.5">Durum</th>
                  <th className="px-4 py-3.5">Son Giriş</th>
                  <th className="px-5 py-3.5 text-right">Kontrol</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#272b37]">
                {agency.members.map((m) => (
                  <tr key={m.id}>
                    <td className="px-5 py-3.5">
                      <p className="font-bold text-slate-900 dark:text-slate-100">{m.fullName}</p>
                      <p className="text-[11px] text-slate-400">{m.email}</p>
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-slate-700 dark:text-slate-300">
                      {ROLE_LABELS[m.role] ?? m.role}
                      {m.brandName && <span className="ml-1 text-slate-400">({m.brandName})</span>}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          m.isActive
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-500 dark:bg-[#222632] dark:text-slate-400'
                        }`}
                      >
                        {m.isActive ? 'Aktif' : 'Pasif'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-slate-500">
                      <span suppressHydrationWarning>
                        {m.lastSignInAt ? formatDateWithSettings(m.lastSignInAt) : 'Yok'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => runQuickAction(() => adminRevokeUserSessionsAction(m.id))}
                          title="Tüm cihazlardan çıkış yaptır"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-300 cursor-pointer"
                        >
                          <LogOut className="h-3 w-3" />
                          <span>Oturum Kapat</span>
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            runQuickAction(() => toggleUserActiveStatusAction(m.id, !m.isActive))
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-200 cursor-pointer"
                        >
                          <Power className="h-3 w-3" />
                          <span>{m.isActive ? 'Pasife Al' : 'Aktifleştir'}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. SEKME: GÖREVLER & TOPLANTILAR */}
      {activeTab === 'operations' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
            <h3 className="mb-3 border-b border-slate-100 pb-3 text-sm font-bold text-slate-900 dark:border-[#272b37] dark:text-slate-100">
              Son Görevler ({agency.tasks.length})
            </h3>
            {agency.tasks.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">Görev kaydı yok.</p>
            ) : (
              <div className="max-h-110 overflow-y-auto divide-y divide-slate-100 dark:divide-[#272b37]">
                {agency.tasks.map((t) => (
                  <div key={t.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-bold text-slate-800 dark:text-slate-200">
                        {t.brandName} • {t.platform.toUpperCase()} {t.content}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {t.assigneeName} • {t.status} •{' '}
                        <span suppressHydrationWarning>{formatDateWithSettings(t.dueDate)}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        if (window.confirm('Bu görevi kalıcı olarak silmek istiyor musunuz?')) {
                          runQuickAction(() => adminDeleteTaskAction(t.id))
                        }
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
            <h3 className="mb-3 border-b border-slate-100 pb-3 text-sm font-bold text-slate-900 dark:border-[#272b37] dark:text-slate-100">
              Son Toplantılar ({agency.meetings.length})
            </h3>
            {agency.meetings.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">Toplantı kaydı yok.</p>
            ) : (
              <div className="max-h-110 overflow-y-auto divide-y divide-slate-100 dark:divide-[#272b37]">
                {agency.meetings.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-bold text-slate-800 dark:text-slate-200">{m.title}</p>
                      <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
                        <Calendar className="h-3 w-3" />
                        <span suppressHydrationWarning>{formatDateWithSettings(m.scheduledAt)}</span> •{' '}
                        {m.brandName} • {m.status}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        if (window.confirm(`"${m.title}" toplantısını silmek istiyor musunuz?`)) {
                          runQuickAction(() => adminDeleteMeetingAction(m.id))
                        }
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6. SEKME: FİNANS ÖZETİ (SALT OKUNUR YÖNETİCİ ÖZETİ) */}
      {activeTab === 'finance' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Toplam Tahsilat
            </p>
            <p className="mt-2 text-2xl font-black text-emerald-600 tabular-nums dark:text-emerald-400">
              {formatTRY(agency.financeSummary.collectedIncome, agency.currency)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Toplam Gider
            </p>
            <p className="mt-2 text-2xl font-black text-rose-600 tabular-nums dark:text-rose-400">
              {formatTRY(agency.financeSummary.realizedExpense, agency.currency)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Net Nakit
            </p>
            <p className="mt-2 text-2xl font-black text-slate-900 tabular-nums dark:text-slate-100">
              {formatTRY(agency.financeSummary.netCash, agency.currency)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Bekleyen Alacak / Kayıt
            </p>
            <p className="mt-2 text-2xl font-black text-amber-600 tabular-nums dark:text-amber-400">
              {formatTRY(agency.financeSummary.pendingReceivables, agency.currency)}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              {agency.financeSummary.invoicesCount} Fatura • {agency.financeSummary.pendingPayrollCount}{' '}
              Bordro • {agency.financeSummary.pendingTaxCount} Vergi
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
