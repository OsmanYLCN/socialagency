'use client'

import { useActionState, useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, MessageSquare, Plus, Send, ShieldCheck, X } from 'lucide-react'
import {
  createSupportThreadAction,
  markSupportThreadReadAction,
  sendSupportMessageAction,
} from '@/app/actions/support'
import { formatDateWithSettings } from '@/lib/settings'

export interface AgencySupportThreadItem {
  id: string
  subject: string
  category: string
  status: 'open' | 'answered' | 'resolved'
  lastMessageAt: string
  unreadCount: number
  messages: {
    id: string
    senderRole: string
    senderName: string
    body: string
    createdAt: string
  }[]
}

interface AgencySupportClientViewProps {
  threads: AgencySupportThreadItem[]
  isPendingAgency: boolean
}

const STATUS_META: Record<'open' | 'answered' | 'resolved', { label: string; className: string }> = {
  open: {
    label: 'İnceleniyor',
    className:
      'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300',
  },
  answered: {
    label: 'Yanıtlandı',
    className:
      'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900/50 dark:bg-indigo-950/40 dark:text-indigo-300',
  },
  resolved: {
    label: 'Çözüldü',
    className:
      'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300',
  },
}

const CATEGORY_LABELS: Record<string, string> = {
  verification: 'Onay & Mavi Tik',
  account: 'Hesap & Erişim',
  technical: 'Teknik Destek',
  billing: 'Abonelik & Finans',
  general: 'Genel İletişim',
}

export function AgencySupportClientView({
  threads,
  isPendingAgency,
}: AgencySupportClientViewProps) {
  const router = useRouter()
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(threads[0]?.id ?? null)
  const [isNewOpen, setIsNewOpen] = useState(false)
  const [replyText, setReplyText] = useState('')
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null)
  const [isPending, startTransition] = useTransition()

  const selectedThread = useMemo(
    () => (selectedThreadId ? threads.find((t) => t.id === selectedThreadId) ?? null : null),
    [threads, selectedThreadId]
  )

  const handleSelectThread = (thread: AgencySupportThreadItem) => {
    setSelectedThreadId(thread.id)
    if (thread.unreadCount > 0) {
      startTransition(async () => {
        await markSupportThreadReadAction(thread.id)
        router.refresh()
      })
    }
  }

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedThread || !replyText.trim()) return
    const text = replyText.trim()
    setFeedback(null)
    startTransition(async () => {
      const res = await sendSupportMessageAction(selectedThread.id, text)
      if (res.error) {
        setFeedback({ text: res.error, isError: true })
      } else {
        setReplyText('')
        router.refresh()
      }
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            Platform Destek & İletişim
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {isPendingAgency
              ? 'Ajans başvurunuz ve Mavi Tik onay süreci hakkında platform yöneticimize doğrudan yazabilirsiniz.'
              : 'Platform yöneticisi ile destek taleplerinizi ve yazışmalarınızı buradan takip edebilirsiniz.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsNewOpen(true)}
          className="inline-flex w-fit items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Yeni Mesaj / Talep Oluştur</span>
        </button>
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

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Sol Liste */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden dark:border-[#272b37] dark:bg-[#16181f]">
          <div className="border-b border-slate-100 px-4 py-3.5 text-xs font-bold text-slate-700 dark:border-[#272b37] dark:text-slate-200">
            Konuşmalarım ({threads.length})
          </div>
          <div className="max-h-135 overflow-y-auto divide-y divide-slate-100 dark:divide-[#272b37]">
            {threads.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                Henüz mesajınız yok. Platform yöneticimize ilk mesajınızı gönderebilirsiniz.
              </div>
            ) : (
              threads.map((thread) => {
                const isSelected = selectedThread?.id === thread.id
                const meta = STATUS_META[thread.status] ?? STATUS_META.open
                const lastMsg = thread.messages[thread.messages.length - 1]
                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => handleSelectThread(thread)}
                    className={`w-full px-4 py-3.5 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-50/70 dark:bg-indigo-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-[#1a1d25]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {thread.unreadCount > 0 && (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-indigo-500" />
                        )}
                        <span className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                          {thread.subject}
                        </span>
                      </div>
                      <span
                        className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${meta.className}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                    {lastMsg && (
                      <p className="mt-1 truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {lastMsg.body}
                      </p>
                    )}
                    <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-400">
                      <span>{CATEGORY_LABELS[thread.category] ?? thread.category}</span>
                      <span suppressHydrationWarning>
                        {formatDateWithSettings(thread.lastMessageAt)}
                      </span>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </div>

        {/* Sağ Konuşma Alanı */}
        <div className="lg:col-span-8 flex min-h-135 flex-col rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden dark:border-[#272b37] dark:bg-[#16181f]">
          {!selectedThread ? (
            <div className="flex flex-1 flex-col items-center justify-center p-10 text-center text-xs text-slate-500 dark:text-slate-400">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
                <MessageSquare className="h-6 w-6" />
              </div>
              <p className="font-bold text-slate-800 dark:text-slate-200">
                Platform Yönetimi Destek Hattı
              </p>
              <p className="mt-1 max-w-sm">
                Onay süreci, hesap yönetimi veya platform hakkında sorularınız için yeni bir mesaj
                başlatabilirsiniz.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-[#272b37]">
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                    {selectedThread.subject}
                  </h2>
                  <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <ShieldCheck className="h-3.5 w-3.5 text-indigo-500" />
                    <span>SMAUP Platform Yönetimi • {CATEGORY_LABELS[selectedThread.category] ?? selectedThread.category}</span>
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                    (STATUS_META[selectedThread.status] ?? STATUS_META.open).className
                  }`}
                >
                  {(STATUS_META[selectedThread.status] ?? STATUS_META.open).label}
                </span>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/40 p-5 dark:bg-[#11131a]">
                {selectedThread.messages.map((msg) => {
                  const isMine = msg.senderRole === 'agency_owner'
                  const timeStr = new Date(msg.createdAt).toLocaleTimeString('tr-TR', {
                    hour: '2-digit',
                    minute: '2-digit',
                    timeZone: 'Europe/Istanbul',
                  })
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[80%] rounded-2xl px-4 py-3 text-xs leading-relaxed shadow-2xs ${
                          isMine
                            ? 'bg-indigo-600 text-white'
                            : 'border border-slate-200/80 bg-white text-slate-800 dark:border-[#272b37] dark:bg-[#16181f] dark:text-slate-100'
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between gap-4 text-[10px] opacity-80">
                          <span className="font-bold">
                            {isMine ? 'Siz' : `${msg.senderName} (Platform Yönetimi)`}
                          </span>
                          <span suppressHydrationWarning>
                            {formatDateWithSettings(msg.createdAt)} {timeStr}
                          </span>
                        </div>
                        <p className="whitespace-pre-wrap">{msg.body}</p>
                      </div>
                    </div>
                  )
                })}
              </div>

              <form
                onSubmit={handleSendReply}
                className="flex items-end gap-2 border-t border-slate-100 bg-white p-4 dark:border-[#272b37] dark:bg-[#16181f]"
              >
                <textarea
                  rows={2}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Yanıtınızı yazın..."
                  className="flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                />
                <button
                  type="submit"
                  disabled={isPending || !replyText.trim()}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  {isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>Gönder</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Yeni Destek Talebi Modalı */}
      {isNewOpen && (
        <NewAgencySupportModal
          defaultCategory={isPendingAgency ? 'verification' : 'general'}
          onClose={() => setIsNewOpen(false)}
          onCreated={(threadId, msg) => {
            setIsNewOpen(false)
            if (threadId) setSelectedThreadId(threadId)
            setFeedback({ text: msg })
            router.refresh()
          }}
        />
      )}
    </div>
  )
}

function NewAgencySupportModal({
  defaultCategory,
  onClose,
  onCreated,
}: {
  defaultCategory: string
  onClose: () => void
  onCreated: (threadId: string | undefined, msg: string) => void
}) {
  const [state, formAction, isPending] = useActionState(
    async (
      prev: { success?: boolean; error?: string; message?: string; threadId?: string } | null,
      formData: FormData
    ) => {
      const res = await createSupportThreadAction(prev, formData)
      if (res.success) {
        onCreated(res.threadId, res.message ?? 'Mesajınız iletildi.')
      }
      return res
    },
    null
  )

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-[#272b37] dark:bg-[#16181f]">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Platform Yöneticisine Mesaj Gönder
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Talebiniz doğrudan platform yöneticimize iletilecektir.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {state?.error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
            {state.error}
          </div>
        )}

        <form action={formAction} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Konu Kategorisi
            </label>
            <select
              name="category"
              defaultValue={defaultCategory}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 outline-none cursor-pointer dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
            >
              <option value="verification">Ajans Onayı & Mavi Tik</option>
              <option value="account">Hesap & Erişim</option>
              <option value="technical">Teknik Destek</option>
              <option value="billing">Abonelik & Finans</option>
              <option value="general">Genel İletişim</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Konu Başlığı <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              name="subject"
              required
              placeholder="Örn: Başvuru onayı hakkında bilgi"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Mesajınız <span className="text-rose-500">*</span>
            </label>
            <textarea
              name="body"
              rows={4}
              required
              placeholder="Mesajınızı buraya yazın..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-[#272b37] dark:text-slate-300 cursor-pointer"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              <span>Mesajı Gönder</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
