import Link from 'next/link'
import { Lock, Building2, MessageSquare, ArrowLeft, BadgeCheck, Clock } from 'lucide-react'

interface PendingAgencyGateProps {
  moduleName: string
  description?: string
}

// Onay bekleyen (pending) ajanslar için kilitli modül ekranı
export function PendingAgencyGate({ moduleName, description }: PendingAgencyGateProps) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center justify-center py-12 text-center">
      <div className="w-full rounded-3xl border border-slate-200/90 bg-white p-8 sm:p-10 shadow-sm dark:border-[#272b37] dark:bg-[#16181f]">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-200/80 bg-amber-50 text-amber-600 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-400">
          <Lock className="h-7 w-7" />
        </div>

        <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300">
          <Clock className="h-3.5 w-3.5" />
          <span>Ajans Onayı Bekleniyor</span>
        </div>

        <h1 className="text-xl font-black tracking-tight text-slate-900 sm:text-2xl dark:text-slate-100">
          {moduleName} Modülü Şu An Kilitli
        </h1>

        <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {description ??
            'Ajans başvurunuz platform yöneticimiz tarafından incelenmektedir. Bilgileriniz onaylanıp Mavi Tik rozetiniz tanımlandığında bu modül otomatik olarak açılacaktır.'}
        </p>

        <div className="mt-6 rounded-2xl border border-sky-200/70 bg-sky-50/60 p-4 text-left text-xs text-sky-900 dark:border-sky-900/40 dark:bg-sky-950/25 dark:text-sky-200">
          <div className="flex items-start gap-2.5">
            <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-sky-500" />
            <p className="leading-relaxed">
              Onay sürecini hızlandırmak için <strong>Ajans Bilgileri</strong> sayfasından vergi,
              adres, telefon ve web sitesi alanlarınızı eksiksiz doldurabilir veya{' '}
              <strong>Mesajlar</strong> ekranından platform yöneticisine doğrudan ulaşabilirsiniz.
            </p>
          </div>
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/agency/organization"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-indigo-700"
          >
            <Building2 className="h-4 w-4" />
            <span>Ajans Bilgilerini Tamamla</span>
          </Link>

          <Link
            href="/agency/messages"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-200 dark:hover:bg-[#222632]"
          >
            <MessageSquare className="h-4 w-4 text-indigo-500" />
            <span>Platform Yöneticisine Yaz</span>
          </Link>

          <Link
            href="/agency"
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Genel Bakışa Dön</span>
          </Link>
        </div>
      </div>
    </div>
  )
}
