'use client'

import { useState, useActionState } from 'react'
import Link from 'next/link'
import { CheckSquare, Building2, X, Loader2, Check } from 'lucide-react'
import { createTaskAction } from '@/app/actions/agency'
import { getLocalDateString } from '@/lib/utils'

interface BrandOption {
  id: string
  name: string
}

interface EmployeeOption {
  id: string
  name: string
}

interface ActionButtonsProps {
  brands?: BrandOption[]
  employees?: EmployeeOption[]
}

// Ajans hızlı işlem butonlarını gösterir
export function AgencyActionButtons({ brands = [], employees = [] }: ActionButtonsProps) {
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false)

  const [taskState, taskActionRun, isTaskPending] = useActionState(
    async (prevState: { success?: boolean; error?: string } | null, formData: FormData) => {
      const result = await createTaskAction(prevState, formData)
      if (result.success) {
        setIsTaskModalOpen(false)
      }
      return result
    },
    null
  )

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setIsTaskModalOpen(true)}
          className="group flex items-center justify-center gap-3 rounded-2xl border-2 border-indigo-200/90 bg-white dark:border-indigo-900/50 dark:bg-[#16181f] dark:text-indigo-300 dark:hover:bg-indigo-950/30 px-6 py-4 text-sm font-bold text-indigo-700 shadow-xs transition-all duration-200 hover:border-indigo-400 hover:bg-indigo-50/40 hover:shadow-sm active:scale-[0.99] cursor-pointer"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400 transition-transform duration-200 group-hover:scale-110">
            <CheckSquare className="h-4.5 w-4.5" />
          </div>
          <span>Yeni Görev Ata</span>
        </button>

        <Link
          href="/agency/customers"
          className="group flex items-center justify-center gap-3 rounded-2xl border-2 border-slate-200/90 bg-white dark:border-[#272b37] dark:bg-[#16181f] dark:text-slate-100 dark:hover:bg-[#1e212b] px-6 py-4 text-sm font-bold text-slate-800 shadow-xs transition-all duration-200 hover:border-indigo-300 hover:bg-indigo-50/30 hover:shadow-sm active:scale-[0.99]"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400 transition-transform duration-200 group-hover:scale-110">
            <Building2 className="h-4.5 w-4.5" />
          </div>
          <span>Müşteri ve Marka Yönetimi</span>
        </Link>
      </div>

      {isTaskModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-[#272b37] bg-white dark:bg-[#16181f] p-6 shadow-xl animate-in zoom-in-95 duration-150">
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
                  <CheckSquare className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Yeni Görev Ata</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Marka ve platform belirleyerek görevi planlayın</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsTaskModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1e212b] hover:text-slate-600 dark:hover:text-slate-300 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {taskState?.error && (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {taskState.error}
              </div>
            )}

            <form action={taskActionRun} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Marka Seçin</label>
                <select
                  name="brand_id"
                  required
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100 dark:focus:ring-indigo-950/40"
                >
                  <option value="">Bir marka seçin...</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                  {brands.length === 0 && (
                    <option value="" disabled>
                      (Henüz kayıtlı marka yok, önce Müşteriler sayfasından marka ekleyin)
                    </option>
                  )}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Platform</label>
                  <select
                    name="platform"
                    required
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100 dark:focus:ring-indigo-950/40"
                  >
                    <option value="instagram">Instagram</option>
                    <option value="tiktok">TikTok</option>
                    <option value="youtube">YouTube</option>
                    <option value="x">X (Twitter)</option>
                    <option value="linkedin">LinkedIn</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">İçerik Türü</label>
                  <select
                    name="content"
                    required
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100 dark:focus:ring-indigo-950/40"
                  >
                    <option value="reels">Reels</option>
                    <option value="post">Post</option>
                    <option value="story">Story</option>
                    <option value="carousel">Carousel</option>
                    <option value="shorts">Shorts</option>
                    <option value="tweet">Tweet / Metin</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Teslim Tarihi</label>
                  <input
                    type="date"
                    name="due_date"
                    required
                    defaultValue={getLocalDateString()}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100 dark:focus:ring-indigo-950/40"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Atanan Çalışan</label>
                  <select
                    name="assignee_id"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100 dark:focus:ring-indigo-950/40"
                  >
                    <option value="">Atama Yapma (Boşta)</option>
                    {employees.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">Açıklama / Not</label>
                <textarea
                  name="note"
                  rows={2}
                  placeholder="İçerik hakkında detaylar..."
                  className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100 dark:placeholder-slate-500 dark:focus:ring-indigo-950/40"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  İçerik / Referans Linki <span className="font-normal text-slate-400">(İsteğe Bağlı)</span>
                </label>
                <input
                  type="url"
                  name="content_url"
                  placeholder="https://drive.google.com/... veya https://figma.com/..."
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100 dark:placeholder-slate-500 dark:focus:ring-indigo-950/40"
                />
              </div>

              <div className="mt-6 flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsTaskModalOpen(false)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#222632] cursor-pointer transition-colors"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={isTaskPending}
                  className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition-all hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  {isTaskPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                  <span>{isTaskPending ? 'Kaydediliyor...' : 'Görevi Ata'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
