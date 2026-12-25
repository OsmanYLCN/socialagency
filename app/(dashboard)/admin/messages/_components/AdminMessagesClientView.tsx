'use client'

import { useActionState, useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  CheckCircle2,
  Loader2,
  Megaphone,
  MessageSquare,
  Plus,
  Search,
  Send,
  Users,
  X,
} from 'lucide-react'
import {
  adminStartSupportThreadAction,
  markSupportThreadReadAction,
  sendPlatformAnnouncementAction,
  sendSupportMessageAction,
  updateSupportThreadStatusAction,
} from '@/app/actions/support'
import { VerifiedBadge } from '@/components/dashboard/VerifiedBadge'
import { formatDateWithSettings } from '@/lib/settings'

export interface SupportMessageItem {
  id: string
  senderRole: string
  senderName: string
  body: string
  createdAt: string
}

export interface AdminSupportThreadItem {
  id: string
  agencyId: string
  agencyName: string
  agencyStatus: string
  agencyVerified: boolean
  agencyEmail: string
  subject: string
  category: string
  status: 'open' | 'answered' | 'resolved'
  lastMessageAt: string
  unreadCount: number
  messages: SupportMessageItem[]
}

export interface AdminAnnouncementItem {
  id: string
  title: string
  message: string
  targetScope: string
  targetAgencyName: string | null
  recipientCount: number
  creatorName: string
  createdAt: string
}

interface AdminMessagesClientViewProps {
  threads: AdminSupportThreadItem[]
  announcements: AdminAnnouncementItem[]
  agencies: { id: string; name: string; status: string }[]
  initialTab: 'support' | 'announcements'
  initialThreadId?: string
}

const STATUS_META: Record<'open' | 'answered' | 'resolved', { label: string; className: string }> = {
  open: {
    label: 'Açık',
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

const SCOPE_LABELS: Record<string, string> = {
  all: 'Tüm Kullanıcılar',
  agency_owners: 'Tüm Ajans Sahipleri',
  employees: 'Tüm Çalışanlar',
  customers: 'Tüm Müşteriler',
  single_agency: 'Seçili Ajans',
}

export function AdminMessagesClientView({
  threads,
  announcements,
  agencies,
  initialTab,
  initialThreadId,
}: AdminMessagesClientViewProps) {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<'support' | 'announcements'>(initialTab)
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'answered' | 'resolved'>('all')
  const [search, setSearch] = useState('')
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(
    initialThreadId ?? threads[0]?.id ?? null
  )
  const [replyText, setReplyText] = useState('')
  const [isNewThreadOpen, setIsNewThreadOpen] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null)
  const [isPending, startTransition] = useTransition()

  // Duyuru formu hedef kapsamı
  const [targetScope, setTargetScope] = useState('all')
  const [annState, annFormAction, isAnnPending] = useActionState(
    async (
      prev: { success?: boolean; error?: string; message?: string } | null,
      formData: FormData
    ) => {
      const res = await sendPlatformAnnouncementAction(prev, formData)
      if (res.success) {
        setFeedback({ text: res.message ?? 'Duyuru gönderildi.' })
        router.refresh()
      }
      return res
    },
    null
  )

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr-TR')
    return threads.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false
      if (!q) return true
      return (
        t.subject.toLocaleLowerCase('tr-TR').includes(q) ||
        t.agencyName.toLocaleLowerCase('tr-TR').includes(q) ||
        t.agencyEmail.toLocaleLowerCase('tr-TR').includes(q)
      )
    })
  }, [threads, statusFilter, search])

  const selectedThread = useMemo(
    () => (selectedThreadId ? threads.find((t) => t.id === selectedThreadId) ?? null : null),
    [threads, selectedThreadId]
  )

  const handleSelectThread = (thread: AdminSupportThreadItem) => {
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

  const handleStatusChange = (threadId: string, nextStatus: 'open' | 'answered' | 'resolved') => {
    setFeedback(null)
    startTransition(async () => {
      const res = await updateSupportThreadStatusAction(threadId, nextStatus)
      if (res.error) {
        setFeedback({ text: res.error, isError: true })
      } else {
        setFeedback({ text: res.message ?? 'Talep durumu güncellendi.' })
        router.refresh()
      }
    })
  }

  const totalUnread = threads.reduce((acc, t) => acc + t.unreadCount, 0)

  return (
    <div className="space-y-6">
      {/* Başlık & Sekmeler */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            İletişim & Duyuru Merkezi
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Ajans sahipleriyle doğrudan yazışın veya platform geneline bildirim ve duyuru yayınlayın.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-xl border border-slate-200 bg-white p-1 dark:border-[#272b37] dark:bg-[#16181f]">
            <button
              type="button"
              onClick={() => setActiveTab('support')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'support'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Ajans Mesajları</span>
              {totalUnread > 0 && (
                <span className="rounded-full bg-rose-500 px-1.5 py-0.2 text-[10px] font-bold text-white">
                  {totalUnread}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('announcements')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'announcements'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              <Megaphone className="h-3.5 w-3.5" />
              <span>Toplu Duyurular</span>
            </button>
          </div>

          {activeTab === 'support' && (
            <button
              type="button"
              onClick={() => setIsNewThreadOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Ajansa Mesaj</span>
            </button>
          )}
        </div>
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

      {/* SEKME 1: BİREBİR AJANS DESTEK & MESAJLAŞMA */}
      {activeTab === 'support' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Sol: Konuşma Listesi */}
          <div className="lg:col-span-5 xl:col-span-4 flex flex-col rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden dark:border-[#272b37] dark:bg-[#16181f]">
            <div className="border-b border-slate-100 p-3.5 space-y-2.5 dark:border-[#272b37]">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Ajans veya konu ara..."
                  className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-8.5 pr-3 text-xs text-slate-800 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                />
              </div>
              <div className="flex flex-wrap gap-1">
                {(['all', 'open', 'answered', 'resolved'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                      statusFilter === st
                        ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
                        : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-[#1e212b]'
                    }`}
                  >
                    {st === 'all' ? 'Tümü' : STATUS_META[st].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-145 overflow-y-auto divide-y divide-slate-100 dark:divide-[#272b37]">
              {filteredThreads.length === 0 ? (
                <div className="py-12 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
                  Henüz bu filtrede konuşma bulunmuyor.
                </div>
              ) : (
                filteredThreads.map((thread) => {
                  const isSelected = selectedThread?.id === thread.id
                  const statusMeta = STATUS_META[thread.status] ?? STATUS_META.open
                  const lastMsg = thread.messages[thread.messages.length - 1]
                  return (
                    <button
                      key={thread.id}
                      type="button"
                      onClick={() => handleSelectThread(thread)}
                      className={`w-full px-4 py-3.5 text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-50/70 dark:bg-indigo-950/30'
                          : 'hover:bg-slate-50/80 dark:hover:bg-[#1a1d25]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {thread.unreadCount > 0 && (
                            <span className="h-2 w-2 shrink-0 rounded-full bg-rose-500" />
                          )}
                          <span
                            data-no-translate="true"
                            className="truncate text-xs font-bold text-slate-900 dark:text-slate-100"
                          >
                            {thread.agencyName}
                          </span>
                          {thread.agencyVerified && <VerifiedBadge size="sm" />}
                        </div>
                        <span
                          className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>

                      <p className="mt-1 truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
                        {thread.subject}
                      </p>

                      {lastMsg && (
                        <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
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

          {/* Sağ: Konuşma Detayı */}
          <div className="lg:col-span-7 xl:col-span-8 flex min-h-140 flex-col rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden dark:border-[#272b37] dark:bg-[#16181f]">
            {!selectedThread ? (
              <div className="flex flex-1 flex-col items-center justify-center p-10 text-center text-xs text-slate-500 dark:text-slate-400">
                <MessageSquare className="mb-3 h-8 w-8 text-slate-300 dark:text-slate-600" />
                <p className="font-bold text-slate-700 dark:text-slate-200">
                  Bir konuşma seçin veya ajansa yeni mesaj başlatın
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-[#272b37]">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                        {selectedThread.subject}
                      </h2>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-[#222632] dark:text-slate-300">
                        {CATEGORY_LABELS[selectedThread.category] ?? selectedThread.category}
                      </span>
                    </div>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <span data-no-translate="true" className="font-semibold">
                        {selectedThread.agencyName}
                      </span>
                      {selectedThread.agencyVerified && <VerifiedBadge size="sm" />}
                      {selectedThread.agencyStatus === 'pending' && (
                        <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                          Onay Bekliyor
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {(['open', 'answered', 'resolved'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={isPending || selectedThread.status === st}
                        onClick={() => handleStatusChange(selectedThread.id, st)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer disabled:cursor-default ${
                          selectedThread.status === st
                            ? STATUS_META[st].className
                            : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-400'
                        }`}
                      >
                        {STATUS_META[st].label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Mesaj Balonları */}
                <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/40 p-5 dark:bg-[#11131a]">
                  {selectedThread.messages.map((msg) => {
                    const isAdminMsg = msg.senderRole === 'super_admin'
                    const timeStr = new Date(msg.createdAt).toLocaleTimeString('tr-TR', {
                      hour: '2-digit',
                      minute: '2-digit',
                      timeZone: 'Europe/Istanbul',
                    })
                    return (
                      <div
                        key={msg.id}
                        className={`flex ${isAdminMsg ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[80%] rounded-2xl px-4 py-3 text-xs leading-relaxed shadow-2xs ${
                            isAdminMsg
                              ? 'bg-indigo-600 text-white'
                              : 'border border-slate-200/80 bg-white text-slate-800 dark:border-[#272b37] dark:bg-[#16181f] dark:text-slate-100'
                          }`}
                        >
                          <div className="mb-1 flex items-center justify-between gap-4 text-[10px] opacity-80">
                            <span className="font-bold">
                              {isAdminMsg ? `${msg.senderName} (Platform Yönetimi)` : msg.senderName}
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

                {/* Yanıt Formu */}
                <form
                  onSubmit={handleSendReply}
                  className="flex items-end gap-2 border-t border-slate-100 bg-white p-4 dark:border-[#272b37] dark:bg-[#16181f]"
                >
                  <textarea
                    rows={2}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Ajans sahibine yanıtınızı yazın..."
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
      )}

      {/* SEKME 2: TOPLU DUYURULAR & SİSTEM BİLDİRİMLERİ */}
      {activeTab === 'announcements' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Sol: Yeni Duyuru Gönder */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
            <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-3.5 dark:border-[#272b37]">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
                <Megaphone className="h-4.5 w-4.5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Yeni Platform Duyurusu Yayınla
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Seçilen kullanıcıların bildirim ziline anında düşer.
                </p>
              </div>
            </div>

            {annState?.error && (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
                {annState.error}
              </div>
            )}

            <form action={annFormAction} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Hedef Kitle
                </label>
                <select
                  name="target_scope"
                  value={targetScope}
                  onChange={(e) => setTargetScope(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 outline-none cursor-pointer dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                >
                  <option value="all">Tüm Kullanıcılar (Ajans + Çalışan + Müşteri)</option>
                  <option value="agency_owners">Yalnızca Ajans Sahipleri</option>
                  <option value="employees">Yalnızca Çalışanlar</option>
                  <option value="customers">Yalnızca Müşteriler</option>
                  <option value="single_agency">Belirli Bir Ajans</option>
                </select>
              </div>

              {targetScope === 'single_agency' && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Hedef Ajans
                  </label>
                  <select
                    name="target_agency_id"
                    required
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 outline-none cursor-pointer dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                  >
                    <option value="">Ajans seçin...</option>
                    {agencies.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Duyuru Başlığı <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="title"
                  required
                  placeholder="Örn: Yeni Toplantılar Modülü Yayında"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Duyuru Metni <span className="text-rose-500">*</span>
                </label>
                <textarea
                  name="message"
                  rows={4}
                  required
                  placeholder="Kullanıcılara iletmek istediğiniz kısa ve anlaşılır duyuruyu yazın..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                />
              </div>

              <button
                type="submit"
                disabled={isAnnPending}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                {isAnnPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>Duyuruyu Yayınla</span>
              </button>
            </form>
          </div>

          {/* Sağ: Gönderilen Duyuru Geçmişi */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
            <h2 className="mb-4 border-b border-slate-100 pb-3.5 text-sm font-bold text-slate-900 dark:border-[#272b37] dark:text-slate-100">
              Gönderilen Duyurular ({announcements.length})
            </h2>

            {announcements.length === 0 ? (
              <p className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                Henüz gönderilmiş bir platform duyurusu bulunmuyor.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-[#272b37]">
                {announcements.map((ann) => (
                  <div key={ann.id} className="py-4 first:pt-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {ann.title}
                      </h3>
                      <span
                        suppressHydrationWarning
                        className="text-[11px] text-slate-400"
                      >
                        {formatDateWithSettings(ann.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {ann.message}
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 font-semibold dark:bg-[#222632]">
                        <Users className="h-3 w-3" />
                        {ann.targetAgencyName
                          ? `Ajans: ${ann.targetAgencyName}`
                          : SCOPE_LABELS[ann.targetScope] ?? ann.targetScope}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        {ann.recipientCount} kişiye ulaştı
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Yeni Mesaj Başlat Modalı */}
      {isNewThreadOpen && (
        <AdminNewMessageModal
          agencies={agencies}
          onClose={() => setIsNewThreadOpen(false)}
          onCreated={(threadId, msg) => {
            setIsNewThreadOpen(false)
            if (threadId) setSelectedThreadId(threadId)
            setFeedback({ text: msg })
            router.refresh()
          }}
        />
      )}
    </div>
  )
}

function AdminNewMessageModal({
  agencies,
  onClose,
  onCreated,
}: {
  agencies: { id: string; name: string; status: string }[]
  onClose: () => void
  onCreated: (threadId: string | undefined, msg: string) => void
}) {
  const [state, formAction, isPending] = useActionState(
    async (
      prev: { success?: boolean; error?: string; message?: string; threadId?: string } | null,
      formData: FormData
    ) => {
      const res = await adminStartSupportThreadAction(prev, formData)
      if (res.success) {
        onCreated(res.threadId, res.message ?? 'Mesaj gönderildi.')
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
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Ajans Sahibine Mesaj Gönder
          </h3>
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
              Ajans Seçin <span className="text-rose-500">*</span>
            </label>
            <select
              name="agency_id"
              required
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 outline-none cursor-pointer dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
            >
              <option value="">Ajans seçin...</option>
              {agencies.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.status === 'pending' ? 'Onay Bekliyor' : a.status === 'approved' ? 'Onaylı' : a.status})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Kategori
              </label>
              <select
                name="category"
                defaultValue="verification"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 outline-none cursor-pointer dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              >
                <option value="verification">Onay & Mavi Tik</option>
                <option value="account">Hesap & Erişim</option>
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
                placeholder="Örn: Eksik belge / bilgilendirme"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Mesajınız <span className="text-rose-500">*</span>
            </label>
            <textarea
              name="body"
              rows={4}
              required
              placeholder="Ajans sahibine iletmek istediğiniz mesajı yazın..."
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
              <span>Gönder</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
