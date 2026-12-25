import Link from 'next/link'
import {
  Clock,
  CheckCircle2,
  Circle,
  Lock,
  Building2,
  MessageSquare,
  Users,
  UserCheck,
  CheckSquare,
  Calendar,
  Wallet,
  Video,
  BadgeCheck,
  ArrowRight,
} from 'lucide-react'

interface PendingAgencyDashboardProps {
  agencyName: string
  ownerName: string
  checklist: {
    hasContactPhone: boolean
    hasAddress: boolean
    hasWebsiteOrSocial: boolean
    hasSector: boolean
    hasTaxInfo: boolean
  }
}

const LOCKED_MODULES = [
  {
    title: 'Müşteriler & Markalar',
    description: 'Müşteri hesapları oluşturun, sözleşme tutarlarını ve marka panellerini yönetin.',
    icon: Users,
  },
  {
    title: 'Çalışanlar & Ekip',
    description: 'Ekip arkadaşlarınızı davet edin, departman ve maaş kayıtlarını düzenleyin.',
    icon: UserCheck,
  },
  {
    title: 'Görev Yönetimi',
    description: 'Kanban panosu ve iş havuzu üzerinden içerik üretim akışını yönetin.',
    icon: CheckSquare,
  },
  {
    title: 'İçerik Planı & Takvim',
    description: 'Haftalık rutin şablonlar oluşturun ve tek tıkla otomatik görev üretin.',
    icon: Calendar,
  },
  {
    title: 'Finans & Muhasebe',
    description: 'Faturalar, personel bordroları, vergi takvimi ve kârlılık analizini takip edin.',
    icon: Wallet,
  },
  {
    title: 'Toplantılar & Planner',
    description: 'Müşteri taleplerini yönetin, Google Meet / Teams / Zoom toplantıları planlayın.',
    icon: Video,
  },
]

// Onay bekleyen ajanslar için kısıtlı önizleme ve kurulum paneli
export function PendingAgencyDashboard({
  agencyName,
  ownerName,
  checklist,
}: PendingAgencyDashboardProps) {
  const steps = [
    { label: 'Ajans hesabı oluşturuldu', done: true },
    { label: 'Kurumsal telefon numarası eklendi', done: checklist.hasContactPhone },
    { label: 'Ajans adresi girildi', done: checklist.hasAddress },
    { label: 'Web sitesi veya sosyal medya hesabı eklendi', done: checklist.hasWebsiteOrSocial },
    { label: 'Sektör / uzmanlık alanı belirtildi', done: checklist.hasSector },
    { label: 'Vergi dairesi ve vergi numarası dolduruldu', done: checklist.hasTaxInfo },
  ]

  const completedCount = steps.filter((s) => s.done).length
  const progressPct = Math.round((completedCount / steps.length) * 100)

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-12">
      {/* Üst Başlık */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            Hoş Geldiniz, {ownerName}
          </h1>
          <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            {agencyName} — Kısıtlı Önizleme Modu
          </p>
        </div>

        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1.5 text-xs font-bold text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300">
          <Clock className="h-3.5 w-3.5" />
          <span>Onay Bekleniyor</span>
        </span>
      </div>

      {/* Ana İnceleme Kartı */}
      <div className="rounded-3xl border border-amber-200/80 bg-linear-to-br from-amber-50/80 via-white to-sky-50/60 p-6 sm:p-8 shadow-xs dark:border-amber-900/40 dark:from-amber-950/20 dark:via-[#16181f] dark:to-sky-950/20">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-200/80 bg-white/90 px-3 py-1 text-[11px] font-bold text-sky-700 dark:border-sky-800/60 dark:bg-sky-950/50 dark:text-sky-300">
              <BadgeCheck className="h-3.5 w-3.5 text-sky-500" />
              <span>Onay Sonrası Mavi Tik & Tam Erişim</span>
            </div>
            <h2 className="text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl dark:text-slate-100">
              Ajans başvurunuz platform yöneticimiz tarafından inceleniyor
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Güvenli bir B2B ajans ağı sunmak için yeni kayıt olan tüm ajansları kısa bir
              doğrulama sürecinden geçiriyoruz. Başvurunuz onaylandığında ajansınıza{' '}
              <strong>Mavi Tik</strong> rozeti tanımlanacak ve tüm yönetim modülleri anında
              açılacaktır.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href="/agency/organization"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-indigo-700"
            >
              <Building2 className="h-4 w-4" />
              <span>Ajans Bilgilerini Güncelle</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/agency/messages"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-200 dark:hover:bg-[#222632]"
            >
              <MessageSquare className="h-4 w-4 text-indigo-500" />
              <span>Yöneticiyle İletişime Geç</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Başvuru Hazırlık Listesi + İletişim Kutusu */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-[#272b37]">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Onay Hazırlık Profili
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Eksiksiz kurumsal profil başvurunuzun hızlı onaylanmasını sağlar.
              </p>
            </div>
            <span className="rounded-xl bg-indigo-50 px-3 py-1 text-xs font-black text-indigo-700 tabular-nums dark:bg-indigo-950/50 dark:text-indigo-300">
              %{progressPct}
            </span>
          </div>

          <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#1e212b]">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {steps.map((step) => (
              <div
                key={step.label}
                className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                  step.done
                    ? 'border-emerald-200/70 bg-emerald-50/40 text-emerald-800 dark:border-emerald-900/40 dark:bg-emerald-950/20 dark:text-emerald-300'
                    : 'border-slate-200/80 bg-slate-50/60 text-slate-600 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-400'
                }`}
              >
                {step.done ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 text-slate-300 dark:text-slate-600" />
                )}
                <span>{step.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
          <div className="space-y-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
              <MessageSquare className="h-5 w-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Sorunuz mu var?
            </h3>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Başvurunuzla ilgili ek bilgi paylaşmak veya onay süreci hakkında soru sormak için
              platform yöneticimize doğrudan mesaj gönderebilirsiniz.
            </p>
          </div>

          <Link
            href="/agency/messages"
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-2.5 text-xs font-bold text-indigo-700 transition-colors hover:bg-indigo-100 dark:border-indigo-900/50 dark:bg-indigo-950/40 dark:text-indigo-300 dark:hover:bg-indigo-950/70"
          >
            <span>Destek Mesajı Gönder</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Onay Sonrası Açılacak Modüller Önizlemesi */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Onay & Mavi Tik Sonrası Açılacak Modüller
          </h3>
          <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
            6 modül kilitli
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {LOCKED_MODULES.map((mod) => {
            const Icon = mod.icon
            return (
              <div
                key={mod.title}
                className="relative rounded-2xl border border-slate-200/80 bg-white/80 p-5 opacity-85 dark:border-[#272b37] dark:bg-[#16181f]/80"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-[#1e212b] dark:text-slate-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-bold text-slate-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-400">
                    <Lock className="h-2.5 w-2.5" />
                    <span>Kilitli</span>
                  </span>
                </div>
                <h4 className="mt-3.5 text-sm font-bold text-slate-800 dark:text-slate-200">
                  {mod.title}
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {mod.description}
                </p>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
