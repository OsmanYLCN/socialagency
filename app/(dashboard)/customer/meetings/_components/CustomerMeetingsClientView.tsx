'use client'

import { useActionState, useState } from 'react'
import {
  Video,
  Plus,
  Calendar,
  Clock,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  Loader2,
  X,
} from 'lucide-react'
import {
  MEETING_PLATFORMS,
  MEETING_STATUS_LABELS,
  type MeetingItemDTO,
  type MeetingPlatform,
} from '@/lib/meetings-types'
import { requestCustomerMeetingAction } from '@/app/actions/meetings'
import { getSafeExternalHref } from '@/lib/utils'

interface CustomerMeetingsClientViewProps {
  brandName: string
  meetings: MeetingItemDTO[]
}

function getDefaultTomorrowDate(): string {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000)
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d)
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026'
  const m = parts.find((p) => p.type === 'month')?.value ?? '12'
  const day = parts.find((p) => p.type === 'day')?.value ?? '11'
  return `${y}-${m}-${day}`
}

function formatMeetingDate(iso: string): string {
  return new Date(iso).toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'short',
    weekday: 'short',
    timeZone: 'Europe/Istanbul',
  })
}

function formatMeetingClock(iso: string): string {
  return new Date(iso).toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Istanbul',
  })
}

function RequestMeetingModal({ onClose }: { onClose: () => void }) {
  const [state, formAction, isPending] = useActionState(requestCustomerMeetingAction, null)
  const [platform, setPlatform] = useState<MeetingPlatform>('google_meet')

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-[#272b37] dark:bg-[#16181f]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-6 py-4 dark:border-[#272b37] dark:bg-[#14161d]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <Video className="h-4.5 w-4.5" />
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Ajans Sahibinden Toplantı Talep Et
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-[#222632] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {state?.success ? (
          <div className="space-y-4 p-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Toplantı Talebiniz İletildi!
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ajans yöneticisi talebinizi onaylayıp görüşme linkini oluşturduğunda bildirim alacaksınız.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer"
            >
              Tamam
            </button>
          </div>
        ) : (
          <form action={formAction} className="space-y-4 p-6">
            {state?.error && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{state.error}</span>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                Görüşme Konusu
              </label>
              <input
                type="text"
                name="title"
                required
                maxLength={255}
                placeholder="Örn: Yeni Kampanya Brifi & İçerik Planlama"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Tercih Edilen Tarih
                </label>
                <input
                  type="date"
                  name="meeting_date"
                  required
                  defaultValue={getDefaultTomorrowDate()}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs text-slate-900 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Saat (TR)
                </label>
                <input
                  type="time"
                  name="meeting_time"
                  required
                  defaultValue="14:00"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs text-slate-900 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Tahmini Süre
                </label>
                <select
                  name="duration_minutes"
                  defaultValue="30"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-900 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                >
                  <option value="15">15 Dakika</option>
                  <option value="30">30 Dakika</option>
                  <option value="45">45 Dakika</option>
                  <option value="60">1 Saat</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                Tercih Edilen Platform
              </label>
              <input type="hidden" name="platform" value={platform} />
              <div className="grid grid-cols-3 gap-2">
                {(['google_meet', 'teams', 'zoom'] as MeetingPlatform[]).map((pKey) => (
                  <button
                    key={pKey}
                    type="button"
                    onClick={() => setPlatform(pKey)}
                    className={`rounded-xl border px-3 py-2 text-xs font-bold transition-all cursor-pointer ${
                      platform === pKey
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'border-slate-200 bg-white text-slate-600 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-300'
                    }`}
                  >
                    {MEETING_PLATFORMS[pKey].label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                Talep Notu (Opsiyonel)
              </label>
              <textarea
                name="request_note"
                rows={3}
                placeholder="Görüşmede konuşmak istediğiniz konuları veya alternatif saatlerinizi yazabilirsiniz..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-[#272b37]">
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
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Talep Gönder</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

export function CustomerMeetingsClientView({
  brandName,
  meetings,
}: CustomerMeetingsClientViewProps) {
  const [modalOpen, setModalOpen] = useState(false)

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-[#272b37]">
        <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
          {brandName} — Toplantılar & Talepler
        </h1>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm shadow-indigo-500/20 hover:bg-indigo-700 transition-all cursor-pointer shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Toplantı Talep Et</span>
        </button>
      </div>

      {meetings.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white py-16 text-center shadow-2xs dark:border-[#272b37] dark:bg-[#16181f]">
          <Video className="mx-auto mb-3 h-9 w-9 text-slate-300 dark:text-slate-600" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            Henüz planlanmış bir toplantınız bulunmuyor
          </p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Ajans Sahibinden Toplantı Talep Et</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {meetings.map((m) => {
            const pCfg = MEETING_PLATFORMS[m.platform] ?? MEETING_PLATFORMS.other
            const stCfg = MEETING_STATUS_LABELS[m.status] ?? MEETING_STATUS_LABELS.requested
            const safeUrl = getSafeExternalHref(m.meetingUrl)
            return (
              <div
                key={m.id}
                className={`flex flex-col justify-between rounded-2xl border border-slate-200/90 border-l-4 ${pCfg.accentCls} bg-white p-5 shadow-2xs dark:border-[#272b37] dark:bg-[#1a1d25]`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10px] font-bold ${pCfg.badgeCls}`}
                    >
                      <Video className="h-3 w-3" />
                      <span>{pCfg.label}</span>
                    </span>
                    <span
                      className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-bold ${stCfg.badgeCls}`}
                    >
                      {stCfg.label}
                    </span>
                  </div>

                  <h3
                    data-no-translate="true"
                    className="mt-3 text-sm font-bold text-slate-900 dark:text-slate-100"
                  >
                    {m.title}
                  </h3>

                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                      <span>{formatMeetingDate(m.scheduledAt)}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold tabular-nums">
                      <Clock className="h-3.5 w-3.5" />
                      <span>
                        {`${formatMeetingClock(m.scheduledAt)} • ${m.durationMinutes} dk`}
                      </span>
                    </span>
                  </div>

                  {(m.description || m.requestNote) && (
                    <p
                      data-no-translate="true"
                      className="mt-2.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-2"
                    >
                      {m.description || m.requestNote}
                    </p>
                  )}

                  {m.status === 'rejected' && m.rejectionReason && (
                    <p
                      data-no-translate="true"
                      className="mt-2 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] font-medium text-rose-700 dark:bg-rose-950/30 dark:text-rose-300"
                    >
                      {m.rejectionReason}
                    </p>
                  )}
                </div>

                <div className="mt-4 border-t border-slate-100 pt-3 dark:border-[#272b37]">
                  {m.status === 'scheduled' && safeUrl ? (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-700 transition-colors"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Toplantıya Katıl</span>
                    </a>
                  ) : m.status === 'requested' ? (
                    <p className="text-center text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                      Ajans yöneticisi onayı ve bağlantı linki bekleniyor
                    </p>
                  ) : (
                    <p className="text-center text-[11px] text-slate-400">{stCfg.label}</p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {modalOpen && <RequestMeetingModal onClose={() => setModalOpen(false)} />}
    </div>
  )
}
