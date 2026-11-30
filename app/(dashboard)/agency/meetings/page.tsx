import type { Metadata } from 'next'
import { Video } from 'lucide-react'
import { requireAgencyOwner } from '@/lib/auth'

export const metadata: Metadata = {
  title: 'Toplantılar – SMAUP',
  description: 'Ajans ve müşteri video görüşme ve randevu planlama modülü.',
}

export default async function AgencyMeetingsPage() {
  await requireAgencyOwner()

  return (
    <div className="flex flex-1 items-center justify-center py-20">
      <div className="w-full max-w-lg rounded-3xl border border-slate-200/80 bg-white p-10 text-center shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-blue-100 bg-blue-50 dark:border-blue-900/40 dark:bg-blue-950/40">
          <Video className="h-8 w-8 text-blue-600 dark:text-blue-400" />
        </div>
        <h1 className="mb-2 text-2xl font-black tracking-tight text-slate-900 dark:text-slate-100">
          Online Görüşmeler & Takvim
        </h1>
        <p className="text-xs sm:text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          Bu modül çok yakında kullanıma açılacaktır.
        </p>
      </div>
    </div>
  )
}
