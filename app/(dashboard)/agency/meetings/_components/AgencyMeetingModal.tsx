'use client'

import { useActionState, useEffect, useState } from 'react'
import {
  X,
  Video,
  Calendar,
  Clock,
  Link as LinkIcon,
  Users,
  Building2,
  Loader2,
  AlertCircle,
  Check,
  Layers,
} from 'lucide-react'
import {
  createMeetingAction,
  saveOrApproveMeetingAction,
} from '@/app/actions/meetings'
import {
  MEETING_PLATFORMS,
  PLANNER_BUCKETS,
  type MeetingBrandOption,
  type MeetingEmployeeOption,
  type MeetingItemDTO,
  type MeetingPlatform,
  type PlannerBucket,
} from '@/lib/meetings-types'

interface AgencyMeetingModalProps {
  mode: 'create' | 'edit' | 'approve'
  meeting: MeetingItemDTO | null
  defaultBucket?: PlannerBucket
  defaultDateStr?: string
  brands: MeetingBrandOption[]
  employees: MeetingEmployeeOption[]
  onClose: () => void
}

function getIstanbulDateInput(iso?: string): string {
  const d = iso ? new Date(iso) : new Date(Date.now() + 60 * 60 * 1000)
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d)
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026'
  const m = parts.find((p) => p.type === 'month')?.value ?? '12'
  const day = parts.find((p) => p.type === 'day')?.value ?? '10'
  return `${y}-${m}-${day}`
}

function getIstanbulTimeInput(iso?: string): string {
  if (!iso) return '14:00'
  const d = new Date(iso)
  return d.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Europe/Istanbul',
  })
}

export function AgencyMeetingModal({
  mode,
  meeting,
  defaultBucket = 'musteri_gorusmesi',
  defaultDateStr,
  brands,
  employees,
  onClose,
}: AgencyMeetingModalProps) {
  const isCreate = mode === 'create'
  const serverAction = isCreate ? createMeetingAction : saveOrApproveMeetingAction
  const [state, formAction, isPending] = useActionState(serverAction, null)

  const [platform, setPlatform] = useState<MeetingPlatform>(
    meeting?.platform ?? 'google_meet'
  )
  const [selectedParticipants, setSelectedParticipants] = useState<string[]>(
    meeting?.participants.map((p) => p.id) ?? []
  )

  useEffect(() => {
    if (state?.success) {
      onClose()
    }
  }, [state, onClose])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const toggleParticipant = (empId: string) => {
    setSelectedParticipants((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId]
    )
  }

  const initialDate = meeting
    ? getIstanbulDateInput(meeting.scheduledAt)
    : defaultDateStr || getIstanbulDateInput()
  const initialTime = meeting ? getIstanbulTimeInput(meeting.scheduledAt) : '14:00'

  const headingTitle =
    mode === 'approve'
      ? 'Müşteri Talebini Onayla & Planla'
      : mode === 'edit'
      ? 'Toplantıyı Düzenle'
      : 'Yeni Toplantı Oluştur'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-[#272b37] dark:bg-[#16181f]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Başlık */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-6 py-4 dark:border-[#272b37] dark:bg-[#14161d]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <Video className="h-4.5 w-4.5" />
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {headingTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#222632] dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form */}
        <form action={formAction} className="overflow-y-auto p-6 space-y-5">
          {!isCreate && meeting && (
            <>
              <input type="hidden" name="meeting_id" value={meeting.id} />
              <input type="hidden" name="mode" value={mode} />
            </>
          )}
          {selectedParticipants.map((pid) => (
            <input key={pid} type="hidden" name="participant_ids" value={pid} />
          ))}

          {mode === 'approve' && meeting && (
            <div className="rounded-2xl border border-amber-200/80 bg-amber-50/60 p-3.5 text-xs dark:border-amber-900/40 dark:bg-amber-950/20">
              <p className="font-bold text-amber-800 dark:text-amber-300">
                Müşteri Talebi: {meeting.brandName || meeting.requesterName || 'Müşteri'}
              </p>
              {meeting.requestNote && (
                <p data-no-translate="true" className="mt-1 text-amber-700 dark:text-amber-200/90">
                  {meeting.requestNote}
                </p>
              )}
            </div>
          )}

          {state?.error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/40 dark:text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{state.error}</span>
            </div>
          )}

          {/* Başlık */}
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Toplantı Başlığı / Gündem
            </label>
            <input
              type="text"
              name="title"
              required
              maxLength={255}
              defaultValue={meeting?.title ?? ''}
              placeholder="Örn: Aralık Ayı İçerik Stratejisi & Onay Görüşmesi"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100 dark:focus:ring-indigo-950/40"
            />
          </div>

          {/* Tarih, Saat, Süre */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 flex items-center gap-1 text-xs font-bold text-slate-700 dark:text-slate-300">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                <span>Tarih</span>
              </label>
              <input
                type="date"
                name="meeting_date"
                required
                defaultValue={initialDate}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1 text-xs font-bold text-slate-700 dark:text-slate-300">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                <span>Saat (TR)</span>
              </label>
              <input
                type="time"
                name="meeting_time"
                required
                defaultValue={initialTime}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                Süre
              </label>
              <select
                name="duration_minutes"
                defaultValue={String(meeting?.durationMinutes ?? 30)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              >
                <option value="15">15 Dakika</option>
                <option value="30">30 Dakika</option>
                <option value="45">45 Dakika</option>
                <option value="60">1 Saat</option>
                <option value="90">1.5 Saat</option>
                <option value="120">2 Saat</option>
              </select>
            </div>
          </div>

          {/* Platform Seçimi (Google Meet / Teams / Zoom / Diğer) */}
          <div>
            <label className="mb-2 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Görüşme Platformu
            </label>
            <input type="hidden" name="platform" value={platform} />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(Object.keys(MEETING_PLATFORMS) as MeetingPlatform[]).map((pKey) => {
                const cfg = MEETING_PLATFORMS[pKey]
                const active = platform === pKey
                return (
                  <button
                    key={pKey}
                    type="button"
                    onClick={() => setPlatform(pKey)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-500/20 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-300 dark:hover:bg-[#222632]'
                    }`}
                  >
                    <span>{cfg.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Toplantı URL'i */}
          <div>
            <label className="mb-1.5 flex items-center gap-1 text-xs font-bold text-slate-700 dark:text-slate-300">
              <LinkIcon className="h-3.5 w-3.5 text-indigo-500" />
              <span>Toplantı Bağlantısı (URL)</span>
            </label>
            <input
              type="url"
              name="meeting_url"
              defaultValue={meeting?.meetingUrl ?? ''}
              placeholder={MEETING_PLATFORMS[platform].placeholder}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100 dark:focus:ring-indigo-950/40"
            />
          </div>

          {/* Marka & Planner Kategorisi */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 flex items-center gap-1 text-xs font-bold text-slate-700 dark:text-slate-300">
                <Building2 className="h-3.5 w-3.5 text-slate-400" />
                <span>Müşteri / Marka (Opsiyonel)</span>
              </label>
              <select
                name="brand_id"
                defaultValue={meeting?.brandId ?? ''}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              >
                <option value="">Ajans İçi / Genel Toplantı</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1 text-xs font-bold text-slate-700 dark:text-slate-300">
                <Layers className="h-3.5 w-3.5 text-slate-400" />
                <span>Planner Kategorisi</span>
              </label>
              <select
                name="planner_bucket"
                defaultValue={meeting?.plannerBucket ?? defaultBucket}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              >
                {PLANNER_BUCKETS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Durum (Düzenleme Modunda) */}
          {mode === 'edit' && (
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                Toplantı Durumu
              </label>
              <select
                name="status"
                defaultValue={meeting?.status === 'requested' ? 'scheduled' : (meeting?.status ?? 'scheduled')}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              >
                <option value="scheduled">Planlandı</option>
                <option value="completed">Tamamlandı</option>
                <option value="cancelled">İptal Edildi</option>
              </select>
            </div>
          )}

          {/* Katılacak Çalışanları Seç */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                <Users className="h-3.5 w-3.5 text-indigo-500" />
                <span>{`Katılacak Çalışanlar (${selectedParticipants.length} seçili)`}</span>
              </label>
              {employees.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setSelectedParticipants(
                      selectedParticipants.length === employees.length
                        ? []
                        : employees.map((e) => e.id)
                    )
                  }
                  className="text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400 cursor-pointer"
                >
                  {selectedParticipants.length === employees.length ? 'Tümünü Kaldır' : 'Tümünü Seç'}
                </button>
              )}
            </div>

            {employees.length === 0 ? (
              <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-400">
                Henüz aktif çalışan bulunmuyor.
              </p>
            ) : (
              <div className="grid max-h-40 grid-cols-1 gap-2 overflow-y-auto rounded-2xl border border-slate-200/80 bg-slate-50/50 p-2.5 sm:grid-cols-2 dark:border-[#272b37] dark:bg-[#12141b]">
                {employees.map((emp) => {
                  const isSelected = selectedParticipants.includes(emp.id)
                  return (
                    <button
                      key={emp.id}
                      type="button"
                      onClick={() => toggleParticipant(emp.id)}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition-all cursor-pointer ${
                        isSelected
                          ? 'border-indigo-500 bg-indigo-50/90 text-indigo-900 dark:border-indigo-500/70 dark:bg-indigo-950/50 dark:text-indigo-100'
                          : 'border-slate-200/80 bg-white text-slate-700 hover:border-slate-300 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-300'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <p data-no-translate="true" className="font-bold truncate">
                          {emp.fullName}
                        </p>
                        {(emp.title || emp.department) && (
                          <p data-no-translate="true" className="text-[10px] text-slate-400 truncate">
                            {[emp.title, emp.department].filter(Boolean).join(' • ')}
                          </p>
                        )}
                      </div>
                      <span
                        className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border ${
                          isSelected
                            ? 'border-indigo-600 bg-indigo-600 text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {isSelected && <Check className="h-3 w-3" />}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Gündem / Notlar */}
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Toplantı Notu / Gündem Maddeleri
            </label>
            <textarea
              name="description"
              rows={2}
              defaultValue={meeting?.description ?? meeting?.requestNote ?? ''}
              placeholder="Görüşmede konuşulacak başlıklar, hazırlanması gereken dosyalar..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-indigo-500 focus:bg-white dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
            />
          </div>

          {/* Alt Butonlar */}
          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-[#272b37]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#222632] cursor-pointer"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm shadow-indigo-500/20 hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>
                {mode === 'approve'
                  ? 'Onayla ve Planla'
                  : mode === 'edit'
                  ? 'Değişiklikleri Kaydet'
                  : 'Toplantıyı Oluştur'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
