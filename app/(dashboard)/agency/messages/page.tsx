import type { Metadata } from 'next'
import { MessageSquare } from 'lucide-react'
import { requireAgencyOwner } from '@/lib/auth'

export const metadata: Metadata = {
  title: 'Mesajlar – SMAUP',
  description: 'Ajans içi ve müşterilerle anlık mesajlaşma modülü.',
}

export default async function AgencyMessagesPage() {
  await requireAgencyOwner()

  return (
    <div className="flex flex-1 items-center justify-center py-20">
      <div className="w-full max-w-lg rounded-3xl border border-slate-200/80 bg-white p-10 text-center shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-indigo-100 bg-indigo-50 dark:border-indigo-900/40 dark:bg-indigo-950/40">
          <MessageSquare className="h-8 w-8 text-indigo-600 dark:text-indigo-400" />
        </div>
        <h1 className="mb-2 text-2xl font-black tracking-tight text-slate-900 dark:text-slate-100">
          Ajans İçi & Müşteri Mesajlaşması
        </h1>
        <p className="text-xs sm:text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          Bu modül çok yakında kullanıma açılacaktır.
        </p>
      </div>
    </div>
  )
}
