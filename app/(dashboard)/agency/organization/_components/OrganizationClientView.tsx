'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import {
  Building2,
  Mail,
  Phone,
  MapPin,
  Globe,
  AtSign,
  Calendar,
  Users,
  Briefcase,
  Receipt,
  FileText,
  Check,
  Loader2,
  AlertCircle,
  Wallet,
  Landmark,
  ArrowRight,
  Clock,
} from 'lucide-react'
import { updateAgencyDetailsAction } from '@/app/actions/agency'
import { VerifiedBadge } from '@/components/dashboard/VerifiedBadge'
import {
  AGENCY_TIMEZONES,
  SUPPORTED_CURRENCIES,
  type CurrencyCode,
} from '@/lib/currency'

export interface AgencyDetailsDTO {
  id: string
  name: string
  status: string
  isVerified: boolean
  contactEmail: string
  contactPhone: string
  establishedYear: number | null
  employeeCount: number | null
  workModel: 'remote' | 'hybrid' | 'office' | null
  address: string
  mapsUrl: string
  createdAt: string | null
  website: string
  instagram: string
  linkedin: string
  sector: string
  taxOffice: string
  taxId: string
  description: string
  currency: CurrencyCode
  timezone: string
}

interface OrganizationClientViewProps {
  agency: AgencyDetailsDTO
}

const WORK_MODEL_OPTIONS = [
  { value: 'office', label: 'Tam Zamanlı Ofis' },
  { value: 'hybrid', label: 'Hibrit (Ofis + Uzaktan)' },
  { value: 'remote', label: 'Tamamen Uzaktan (Remote)' },
]

export function OrganizationClientView({ agency }: OrganizationClientViewProps) {
  const [agencyState, agencyFormAction, isAgencyPending] = useActionState(updateAgencyDetailsAction, null)

  return (
    <div className="space-y-6">
      {/* Üst Başlık ve Finans Kısayolu */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-center dark:border-[#272b37]">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            Ajans Bilgileri
          </h1>
          {agency.isVerified ? (
            <VerifiedBadge showLabel />
          ) : agency.status === 'pending' ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300">
              <Clock className="h-3.5 w-3.5" />
              <span>Onay Bekleniyor</span>
            </span>
          ) : null}
        </div>

        {agency.status === 'approved' && (
          <Link
            href="/agency/finance"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 shadow-xs transition-all hover:border-indigo-300 hover:bg-indigo-50/40 hover:text-indigo-700 shrink-0 dark:border-[#272b37] dark:bg-[#16181f] dark:text-slate-200 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-950/30"
          >
            <Wallet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span>Finans Yönetimine Git</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>

      {agency.status === 'pending' && (
        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 px-4 py-3.5 text-xs leading-relaxed text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          Ajans başvurunuz inceleme aşamasındadır. Kurumsal bilgilerinizi, vergi detaylarınızı ve
          dijital kanallarınızı eksiksiz kaydetmeniz doğrulama ve <strong>Mavi Tik</strong> onay
          sürecinizi hızlandıracaktır.
        </div>
      )}

      {/* AJANS KURUMSAL BİLGİLERİ FORMU */}
      <form action={agencyFormAction} className="space-y-6">
        {agencyState?.error && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{agencyState.error}</span>
          </div>
        )}

        {agencyState?.success && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
            <Check className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{agencyState.message}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Sol 2 Kolon: Kurumsal Kimlik, İletişim ve Adres */}
          <div className="space-y-6 lg:col-span-2">
            {/* 1. Kurumsal Kimlik */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-5 dark:border-[#272b37] dark:bg-[#16181f]">
              <div className="border-b border-slate-100 pb-3.5 dark:border-[#272b37]">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Kurumsal Kimlik & Operasyon Yapısı
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Ajans Adı <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      name="name"
                      required
                      defaultValue={agency.name}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Uzmanlık / Ana Sektör
                  </label>
                  <div className="relative">
                    <Briefcase className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      name="sector"
                      defaultValue={agency.sector}
                      placeholder="Örn: 360° Dijital Pazarlama & Sosyal Medya"
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Çalışma Modeli
                  </label>
                  <select
                    name="work_model"
                    defaultValue={agency.workModel ?? ''}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                  >
                    <option value="">Seçiniz...</option>
                    {WORK_MODEL_OPTIONS.map((w) => (
                      <option key={w.value} value={w.value}>
                        {w.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Kuruluş Yılı
                    </label>
                    <div className="relative">
                      <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="number"
                        name="established_year"
                        min="1950"
                        max="2030"
                        defaultValue={agency.establishedYear ?? ''}
                        placeholder="2021"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Kapasite (Kişi)
                    </label>
                    <div className="relative">
                      <Users className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="number"
                        name="employee_count"
                        min="1"
                        defaultValue={agency.employeeCount ?? ''}
                        placeholder="15"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Kurumsal Tanıtım & Vizyon Notu
                </label>
                <div className="relative">
                  <FileText className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <textarea
                    name="description"
                    rows={3}
                    defaultValue={agency.description}
                    placeholder="Ajansınızın hizmet kapsamı ve operasyonel çalışma prensipleri..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                  />
                </div>
              </div>
            </div>

            {/* 2. İletişim & Adres Bilgileri */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-5 dark:border-[#272b37] dark:bg-[#16181f]">
              <div className="border-b border-slate-100 pb-3.5 dark:border-[#272b37]">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  İletişim, Merkez Ofis Adresi & Lokasyon
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Resmi İletişim E-postası <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      name="contact_email"
                      required
                      defaultValue={agency.contactEmail}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Kurumsal Telefon
                  </label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      name="contact_phone"
                      defaultValue={agency.contactPhone}
                      placeholder="+90 (212) 000 00 00 / +1 (415) 555-0199"
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Açık Merkez Ofis Adresi
                </label>
                <div className="relative">
                  <MapPin className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <textarea
                    name="address"
                    rows={2}
                    defaultValue={agency.address}
                    placeholder="Maslak Mah. Büyükdere Cad. No:123 Sarıyer / İstanbul"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Google Maps Konum Bağlantısı (URL)
                </label>
                <div className="relative">
                  <Globe className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="url"
                    name="maps_url"
                    defaultValue={agency.mapsUrl}
                    placeholder="https://maps.google.com/..."
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Sağ 1 Kolon: Dijital Varlıklar & Vergi Kayıtları */}
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4 dark:border-[#272b37] dark:bg-[#16181f]">
              <div className="border-b border-slate-100 pb-3.5 dark:border-[#272b37]">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Dijital Varlıklar & Sosyal Medya
                </h2>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Resmi Web Sitesi
                </label>
                <div className="relative">
                  <Globe className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    name="website"
                    defaultValue={agency.website}
                    placeholder="https://ajansiniz.com"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Instagram Hesabı
                </label>
                <div className="relative">
                  <AtSign className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    name="instagram"
                    defaultValue={agency.instagram}
                    placeholder="@ajansiniz"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  LinkedIn Şirket Sayfası
                </label>
                <div className="relative">
                  <Globe className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    name="linkedin"
                    defaultValue={agency.linkedin}
                    placeholder="linkedin.com/company/..."
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4 dark:border-[#272b37] dark:bg-[#16181f]">
              <div className="border-b border-slate-100 pb-3.5 dark:border-[#272b37]">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Vergi & Resmi Fatura Bilgileri
                </h2>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Vergi Dairesi
                </label>
                <div className="relative">
                  <Landmark className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    name="tax_office"
                    defaultValue={agency.taxOffice}
                    placeholder="Örn: Zincirlikuyu V.D."
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Vergi Numarası / VKN
                </label>
                <div className="relative">
                  <Receipt className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    name="tax_id"
                    defaultValue={agency.taxId}
                    placeholder="1234567890"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm font-mono text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Varsayılan Para Birimi
                </label>
                <select
                  name="currency"
                  defaultValue={agency.currency}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                >
                  {SUPPORTED_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                  Finans, fatura, bordro, müşteri ve ekip tutarlarında kullanılır.
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Ajans Saat Dilimi
                </label>
                <select
                  name="timezone"
                  defaultValue={agency.timezone}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                >
                  {AGENCY_TIMEZONES.map((tz) => (
                    <option key={tz.value} value={tz.value}>
                      {tz.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isAgencyPending}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60 transition-all cursor-pointer"
                >
                  {isAgencyPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Kaydediliyor...</span>
                    </>
                  ) : (
                    <>
                      <Check className="h-4 w-4" />
                      <span>Kurumsal Bilgileri Kaydet</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </form>
    </div>
  )
}
