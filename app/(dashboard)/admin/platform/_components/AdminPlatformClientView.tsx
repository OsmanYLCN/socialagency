'use client'

import { useActionState, useState } from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Gauge,
  Info,
  Megaphone,
  Save,
  ShieldAlert,
  Sliders,
  UserPlus,
  Wrench,
} from 'lucide-react'
import { updatePlatformSettingsAction } from '@/app/actions/admin'
import { VerifiedBadge } from '@/components/dashboard/VerifiedBadge'
import {
  PLAN_TIER_META,
  type AgencyPlanTier,
  type BannerType,
  type PlatformSettingsDTO,
} from '@/lib/platform-settings'
import { formatDateWithSettings } from '@/lib/settings'
import { formatBytes } from '@/lib/storage-shared'

export interface ExpiringAgencyItem {
  id: string
  name: string
  isVerified: boolean
  planTier: AgencyPlanTier
  expiresAt: string
  daysRemaining: number
}

export interface QuotaAlertItem {
  id: string
  name: string
  isVerified: boolean
  planTier: AgencyPlanTier
  brandsCount: number
  maxBrands: number | null
  employeesCount: number
  maxEmployees: number | null
  usedStorageBytes: number
  maxStorageGb: number | null
}

const BANNER_PREVIEW_STYLES: Record<BannerType, { label: string; bar: string; icon: typeof Info }> = {
  info: {
    label: 'Bilgi (Mavi)',
    bar: 'border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/50 dark:text-sky-100',
    icon: Info,
  },
  warning: {
    label: 'Uyarı (Sarı)',
    bar: 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-100',
    icon: AlertTriangle,
  },
  success: {
    label: 'Başarı (Yeşil)',
    bar: 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-100',
    icon: CheckCircle2,
  },
  danger: {
    label: 'Kritik (Kırmızı)',
    bar: 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-100',
    icon: ShieldAlert,
  },
}

const PLAN_ORDER: AgencyPlanTier[] = ['trial', 'starter', 'pro', 'enterprise']

function ToggleSwitch({
  checked,
  onChange,
  label,
  danger = false,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  danger?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
        checked
          ? danger
            ? 'bg-rose-600'
            : 'bg-indigo-600'
          : 'bg-slate-200 dark:bg-[#2a2f3d]'
      }`}
    >
      <span
        className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform ${
          checked ? 'translate-x-5.5' : 'translate-x-1'
        }`}
      />
    </button>
  )
}

export function AdminPlatformClientView({
  settings,
  planCounts,
  expiringAgencies,
  quotaAlerts,
}: {
  settings: PlatformSettingsDTO
  planCounts: Record<AgencyPlanTier, number>
  expiringAgencies: ExpiringAgencyItem[]
  quotaAlerts: QuotaAlertItem[]
}) {
  const [state, formAction, isPending] = useActionState(updatePlatformSettingsAction, null)

  const [maintenanceMode, setMaintenanceMode] = useState(settings.maintenanceMode)
  const [maintenanceMessage, setMaintenanceMessage] = useState(settings.maintenanceMessage)
  const [registrationOpen, setRegistrationOpen] = useState(settings.registrationOpen)
  const [registrationClosedMessage, setRegistrationClosedMessage] = useState(
    settings.registrationClosedMessage
  )
  const [bannerEnabled, setBannerEnabled] = useState(settings.bannerEnabled)
  const [bannerType, setBannerType] = useState<BannerType>(settings.bannerType)
  const [bannerText, setBannerText] = useState(settings.bannerText)

  const PreviewIcon = BANNER_PREVIEW_STYLES[bannerType].icon

  return (
    <div className="space-y-6">
      {/* Başlık */}
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400">
            <Sliders className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            Platform Kontrolleri
          </h1>
        </div>
        {settings.updatedAt && (
          <span
            className="w-fit rounded-xl border border-slate-200/80 bg-white px-3 py-1.5 text-xs font-semibold text-slate-500 dark:border-[#272b37] dark:bg-[#16181f] dark:text-slate-400"
            suppressHydrationWarning
          >
            Son güncelleme: {formatDateWithSettings(settings.updatedAt)}
          </span>
        )}
      </div>

      {/* Durum Mesajı */}
      {state?.error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
          {state.error}
        </div>
      )}
      {state?.success && state.message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
          {state.message}
        </div>
      )}

      {/* Sistem Kontrolleri Formu */}
      <form action={formAction} className="space-y-5">
        <input type="hidden" name="maintenance_mode" value={maintenanceMode ? 'true' : 'false'} />
        <input type="hidden" name="registration_open" value={registrationOpen ? 'true' : 'false'} />
        <input type="hidden" name="banner_enabled" value={bannerEnabled ? 'true' : 'false'} />
        <input type="hidden" name="banner_type" value={bannerType} />

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* 1. Bakım Modu */}
          <div
            className={`rounded-2xl border p-6 shadow-xs transition-colors ${
              maintenanceMode
                ? 'border-rose-300 bg-rose-50/30 dark:border-rose-900/60 dark:bg-rose-950/15'
                : 'border-slate-200/80 bg-white dark:border-[#272b37] dark:bg-[#16181f]'
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
                  <Wrench className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Bakım Modu
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {maintenanceMode ? 'Şu an aktif — panel erişimi kilitli' : 'Kapalı — sistem normal çalışıyor'}
                  </p>
                </div>
              </div>
              <ToggleSwitch
                checked={maintenanceMode}
                onChange={setMaintenanceMode}
                label="Bakım Modu"
                danger
              />
            </div>

            <div className="mt-4 space-y-2">
              <label
                htmlFor="maintenance_message"
                className="block text-xs font-bold text-slate-700 dark:text-slate-300"
              >
                Kullanıcılara Gösterilecek Bakım Mesajı
              </label>
              <textarea
                id="maintenance_message"
                name="maintenance_message"
                rows={3}
                maxLength={1000}
                value={maintenanceMessage}
                onChange={(e) => setMaintenanceMessage(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-indigo-500 focus:bg-white dark:border-[#272b37] dark:bg-[#12141b] dark:text-slate-100"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Bakım modu açıldığında tüm ajanslar, çalışanlar ve müşteriler bakım ekranını görür; Süper Admin hesapları paneli kullanmaya devam eder.
              </p>
            </div>
          </div>

          {/* 2. Yeni Ajans Kayıtları */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
                  <UserPlus className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Yeni Ajans Kayıtları
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {registrationOpen
                      ? 'Açık — yeni ajanslar kayıt formuyla başvurabilir'
                      : 'Kapalı — kayıt sayfası geçici olarak durduruldu'}
                  </p>
                </div>
              </div>
              <ToggleSwitch
                checked={registrationOpen}
                onChange={setRegistrationOpen}
                label="Yeni Ajans Kayıtları"
              />
            </div>

            <div className="mt-4 space-y-2">
              <label
                htmlFor="registration_closed_message"
                className="block text-xs font-bold text-slate-700 dark:text-slate-300"
              >
                Kayıtlar Kapalıyken Gösterilecek Mesaj
              </label>
              <textarea
                id="registration_closed_message"
                name="registration_closed_message"
                rows={3}
                maxLength={1000}
                value={registrationClosedMessage}
                onChange={(e) => setRegistrationClosedMessage(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-indigo-500 focus:bg-white dark:border-[#272b37] dark:bg-[#12141b] dark:text-slate-100"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Kayıtlar kapalı olsa bile Süper Admin olarak &ldquo;Ajanslar&rdquo; sayfasından manuel ajans oluşturabilirsiniz.
              </p>
            </div>
          </div>
        </div>

        {/* 3. Global Üst Duyuru Bandı */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
                <Megaphone className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Global Üst Duyuru Bandı
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tüm giriş yapmış kullanıcıların ekranının en üstünde sabit duyuru şeridi yayınlayın.
                </p>
              </div>
            </div>
            <ToggleSwitch
              checked={bannerEnabled}
              onChange={setBannerEnabled}
              label="Global Üst Duyuru Bandı"
            />
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <label
                htmlFor="banner_text"
                className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300"
              >
                Duyuru Metni
              </label>
              <input
                id="banner_text"
                name="banner_text"
                type="text"
                maxLength={400}
                value={bannerText}
                onChange={(e) => setBannerText(e.target.value)}
                placeholder="Örn: Cumartesi 02:00-03:00 arası kısa planlı güncelleme yapılacaktır."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-indigo-500 focus:bg-white dark:border-[#272b37] dark:bg-[#12141b] dark:text-slate-100"
              />
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                Band Rengi / Önem Derecesi
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(['info', 'warning', 'success', 'danger'] as BannerType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setBannerType(type)}
                    className={`rounded-xl border px-2.5 py-2 text-[11px] font-bold transition-colors ${
                      bannerType === type
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-[#272b37] dark:bg-[#12141b] dark:text-slate-300'
                    }`}
                  >
                    {BANNER_PREVIEW_STYLES[type].label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Canlı Önizleme */}
          <div className="mt-4">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Canlı Önizleme
            </span>
            <div
              className={`flex items-center gap-2.5 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
                BANNER_PREVIEW_STYLES[bannerType].bar
              } ${!bannerEnabled ? 'opacity-60' : ''}`}
            >
              <PreviewIcon className="h-4 w-4 shrink-0" />
              <span className="truncate">
                {bannerText.trim() || 'Duyuru metni yazdığınızda burada önizlemesini görürsünüz.'}
              </span>
              {!bannerEnabled && (
                <span className="ml-auto shrink-0 rounded-full bg-black/10 px-2 py-0.5 text-[10px] font-bold">
                  Pasif
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Kaydet Çubuğu */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{isPending ? 'Kaydediliyor...' : 'Ayarları Kaydet ve Anında Uygula'}</span>
          </button>
        </div>
      </form>

      {/* Paket Dağılımı */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-[#272b37]">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Ajans Paket & Abonelik Dağılımı
          </h2>
          <Link
            href="/admin/agencies"
            className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            <span>Tüm Ajanslar</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PLAN_ORDER.map((tier) => {
            const meta = PLAN_TIER_META[tier]
            return (
              <div
                key={tier}
                className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 dark:border-[#272b37] dark:bg-[#12141b]"
              >
                <span
                  className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
                >
                  {meta.label}
                </span>
                <p className="mt-3 text-2xl font-black tabular-nums text-slate-900 dark:text-slate-100">
                  {planCounts[tier]}
                </p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Varsayılan: {meta.defaultMaxBrands ?? 'Sınırsız'} marka •{' '}
                  {meta.defaultMaxEmployees ?? 'Sınırsız'} ekip •{' '}
                  {meta.defaultMaxStorageGb ? `${meta.defaultMaxStorageGb} GB` : 'Sınırsız'}
                </p>
              </div>
            )
          })}
        </div>
      </div>

      {/* Süresi Yaklaşan Abonelikler & Kota Uyarıları */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Süresi Tanımlı Abonelikler */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4 dark:border-[#272b37]">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
              <CalendarClock className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Bitiş Tarihi Tanımlı Abonelikler
            </h2>
          </div>

          {expiringAgencies.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              Bitiş tarihi tanımlanmış ajans aboneliği bulunmuyor.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100 dark:divide-[#272b37]">
              {expiringAgencies.map((item) => {
                const isExpired = item.daysRemaining < 0
                const isSoon = item.daysRemaining >= 0 && item.daysRemaining <= 14
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 py-3 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          data-no-translate="true"
                          className="truncate font-bold text-slate-900 dark:text-slate-100"
                        >
                          {item.name}
                        </span>
                        {item.isVerified && <VerifiedBadge size="sm" />}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {PLAN_TIER_META[item.planTier].label} •{' '}
                        <span suppressHydrationWarning>
                          {formatDateWithSettings(item.expiresAt)}
                        </span>
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                          isExpired
                            ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300'
                            : isSoon
                              ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
                        }`}
                      >
                        {isExpired
                          ? `${Math.abs(item.daysRemaining)} gün geçti`
                          : item.daysRemaining === 0
                            ? 'Bugün bitiyor'
                            : `${item.daysRemaining} gün kaldı`}
                      </span>
                      <Link
                        href={`/admin/agencies/${item.id}`}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-indigo-600 hover:bg-slate-50 dark:border-[#272b37] dark:text-indigo-400 dark:hover:bg-[#1e212b]"
                      >
                        Yönet
                      </Link>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Kota Sınırına Yaklaşan Ajanslar */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4 dark:border-[#272b37]">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
              <Gauge className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Kota Sınırına Yaklaşan Ajanslar (%80+)
            </h2>
          </div>

          {quotaAlerts.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              Kota sınırına yaklaşan veya limitini dolduran ajans bulunmuyor.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100 dark:divide-[#272b37]">
              {quotaAlerts.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-3 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        data-no-translate="true"
                        className="truncate font-bold text-slate-900 dark:text-slate-100"
                      >
                        {item.name}
                      </span>
                      {item.isVerified && <VerifiedBadge size="sm" />}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      Marka: {item.brandsCount}/{item.maxBrands ?? '∞'} • Ekip:{' '}
                      {item.employeesCount}/{item.maxEmployees ?? '∞'} • Kasa:{' '}
                      {formatBytes(item.usedStorageBytes)}/
                      {item.maxStorageGb ? `${item.maxStorageGb} GB` : '∞'}
                    </p>
                  </div>
                  <Link
                    href={`/admin/agencies/${item.id}`}
                    className="shrink-0 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-indigo-600 hover:bg-slate-50 dark:border-[#272b37] dark:text-indigo-400 dark:hover:bg-[#1e212b]"
                  >
                    Kota Artır
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
