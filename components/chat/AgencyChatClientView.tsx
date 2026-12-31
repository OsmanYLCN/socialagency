'use client'

import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import {
  Hash,
  Loader2,
  MessageSquare,
  Plus,
  Search,
  Send,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import {
  createBrandChatChannelAction,
  markChatChannelReadAction,
  pollChatChannelsAction,
  sendChatMessageAction,
  startDirectChatAction,
} from '@/app/actions/chat'
import type { AgencyChatInitialData, ChatChannelDTO } from '@/lib/chat-loader'
import { formatDateWithSettings } from '@/lib/settings'

const ROLE_BADGE: Record<string, string> = {
  agency_owner: 'Ajans Sahibi',
  employee: 'Çalışan',
  customer: 'Müşteri',
}

function formatMsgTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('tr-TR', {
      timeZone: 'Europe/Istanbul',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso))
  } catch {
    return ''
  }
}

export function AgencyChatClientView({
  initialData,
  hideHeader = false,
}: {
  initialData: AgencyChatInitialData
  hideHeader?: boolean
}) {
  const { currentUserId, currentRole, contacts, brands } = initialData
  const isOwner = currentRole === 'agency_owner'

  const [channels, setChannels] = useState<ChatChannelDTO[]>(initialData.channels)
  const [selectedId, setSelectedId] = useState<string | null>(initialData.channels[0]?.id ?? null)
  const [search, setSearch] = useState('')
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isNewDmOpen, setIsNewDmOpen] = useState(false)
  const [isBrandModalOpen, setIsBrandModalOpen] = useState(false)
  const [brandChannelBrandId, setBrandChannelBrandId] = useState(brands[0]?.id ?? '')
  const [brandChannelName, setBrandChannelName] = useState('')
  const [brandMemberIds, setBrandMemberIds] = useState<string[]>([])
  const [isPending, startTransition] = useTransition()

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const selectedIdRef = useRef(selectedId)

  useEffect(() => {
    selectedIdRef.current = selectedId
  }, [selectedId])

  // Açık sohbet penceresinde 6 saniyede bir sessiz mesaj güncellemesi (sekme arka plandayken durur)
  useEffect(() => {
    let active = true
    const timer = window.setInterval(async () => {
      if (!active || document.visibilityState !== 'visible') return
      try {
        const res = await pollChatChannelsAction()
        if (!active) return
        setChannels(res.channels)
        const openId = selectedIdRef.current
        const openCh = res.channels.find((c) => c.id === openId)
        if (openCh && openCh.unreadCount > 0) {
          void markChatChannelReadAction(openCh.id)
        }
      } catch {
        // Geçici ağ kesintisini yoksay
      }
    }, 6000)

    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])

  const filteredChannels = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr-TR')
    if (!q) return channels
    return channels.filter(
      (ch) =>
        ch.title.toLocaleLowerCase('tr-TR').includes(q) ||
        (ch.subtitle ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
        (ch.brandName ?? '').toLocaleLowerCase('tr-TR').includes(q)
    )
  }, [channels, search])

  const selectedChannel = useMemo(
    () => (selectedId ? channels.find((c) => c.id === selectedId) ?? null : null),
    [channels, selectedId]
  )

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [selectedChannel?.id, selectedChannel?.messages.length])

  function handleSelectChannel(ch: ChatChannelDTO) {
    setSelectedId(ch.id)
    setError(null)
    if (ch.unreadCount > 0) {
      setChannels((prev) =>
        prev.map((c) => (c.id === ch.id ? { ...c, unreadCount: 0 } : c))
      )
      void markChatChannelReadAction(ch.id)
    }
  }

  function handleSend(e?: React.FormEvent) {
    if (e) e.preventDefault()
    if (!selectedChannel || !draft.trim() || isPending) return
    const text = draft.trim()
    setDraft('')
    setError(null)

    startTransition(async () => {
      const res = await sendChatMessageAction(selectedChannel.id, text)
      if (res.error) {
        setError(res.error)
        setDraft(text)
        return
      }
      const fresh = await pollChatChannelsAction()
      setChannels(fresh.channels)
    })
  }

  function handleStartDirect(contactId: string) {
    setError(null)
    startTransition(async () => {
      const res = await startDirectChatAction(contactId)
      if (res.error || !res.channelId) {
        setError(res.error ?? 'Sohbet başlatılamadı.')
        return
      }
      const fresh = await pollChatChannelsAction()
      setChannels(fresh.channels)
      setSelectedId(res.channelId)
      setIsNewDmOpen(false)
    })
  }

  function handleCreateBrandChannel(e: React.FormEvent) {
    e.preventDefault()
    if (!brandChannelBrandId || !brandChannelName.trim()) return
    setError(null)
    startTransition(async () => {
      const res = await createBrandChatChannelAction({
        brandId: brandChannelBrandId,
        name: brandChannelName.trim(),
        participantIds: brandMemberIds,
      })
      if (res.error || !res.channelId) {
        setError(res.error ?? 'Marka kanalı oluşturulamadı.')
        return
      }
      const fresh = await pollChatChannelsAction()
      setChannels(fresh.channels)
      setSelectedId(res.channelId)
      setBrandChannelName('')
      setBrandMemberIds([])
      setIsBrandModalOpen(false)
    })
  }

  return (
    <div className="space-y-4">
      {!hideHeader && (
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400">
              <MessageSquare className="h-5 w-5" />
            </div>
            <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
              Mesajlar
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isOwner && brands.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const defaultBrand = brands[0]
                  if (defaultBrand && !brandChannelBrandId) {
                    setBrandChannelBrandId(defaultBrand.id)
                    setBrandChannelName(`${defaultBrand.name} Ekip`)
                  }
                  setIsBrandModalOpen(true)
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-[#242833] dark:bg-[#13151a] dark:text-slate-200 cursor-pointer"
              >
                <Hash className="h-3.5 w-3.5 text-indigo-500" />
                <span>Marka Kanalı</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsNewDmOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Yeni Sohbet</span>
            </button>
          </div>
        </div>
      )}

      {hideHeader && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {isOwner && brands.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const defaultBrand = brands[0]
                if (defaultBrand && !brandChannelBrandId) {
                  setBrandChannelBrandId(defaultBrand.id)
                  setBrandChannelName(`${defaultBrand.name} Ekip`)
                }
                setIsBrandModalOpen(true)
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-[#242833] dark:bg-[#13151a] dark:text-slate-200 cursor-pointer"
            >
              <Hash className="h-3.5 w-3.5 text-indigo-500" />
              <span>Marka Kanalı</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsNewDmOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Yeni Sohbet</span>
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Sol: Kanal & Kişi Listesi */}
        <div className="lg:col-span-4 flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-[#242833] dark:bg-[#13151a]">
          <div className="border-b border-slate-100 p-3.5 dark:border-[#242833]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Kanal veya kişi ara..."
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-8.5 pr-3 text-xs text-slate-800 outline-none focus:border-indigo-500 dark:border-[#242833] dark:bg-[#171a21] dark:text-slate-100"
              />
            </div>
          </div>

          <div className="max-h-135 overflow-y-auto divide-y divide-slate-100 dark:divide-[#242833]">
            {filteredChannels.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                Sohbet bulunamadı.
              </div>
            ) : (
              filteredChannels.map((ch) => {
                const isSelected = selectedChannel?.id === ch.id
                const lastMsg = ch.messages[ch.messages.length - 1]
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => handleSelectChannel(ch)}
                    className={`w-full px-4 py-3.5 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-50/75 dark:bg-indigo-950/35'
                        : 'hover:bg-slate-50/80 dark:hover:bg-[#1b1e26]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-indigo-600 dark:bg-[#1b1e26] dark:text-indigo-400">
                          {ch.channelType === 'agency_general' ? (
                            <Users className="h-4 w-4" />
                          ) : ch.channelType === 'brand' ? (
                            <Hash className="h-4 w-4" />
                          ) : (
                            <span className="text-[11px] font-bold">
                              {ch.title.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p
                            data-no-translate={ch.channelType === 'direct' ? 'true' : undefined}
                            className="truncate text-xs font-bold text-slate-900 dark:text-slate-100"
                          >
                            {ch.title}
                          </p>
                          {ch.subtitle && (
                            <p className="truncate text-[10px] text-slate-400">{ch.subtitle}</p>
                          )}
                        </div>
                      </div>
                      {ch.unreadCount > 0 && (
                        <span className="rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                          {ch.unreadCount}
                        </span>
                      )}
                    </div>

                    {lastMsg && (
                      <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <p className="truncate">
                          <span data-no-translate="true" className="font-semibold">
                            {lastMsg.senderId === currentUserId ? 'Siz' : lastMsg.senderName}:
                          </span>{' '}
                          {lastMsg.body}
                        </p>
                        <span className="shrink-0 text-[10px] text-slate-400 tabular-nums" suppressHydrationWarning>
                          {formatMsgTime(lastMsg.createdAt)}
                        </span>
                      </div>
                    )}
                  </button>
                )
              })
            )}
          </div>
        </div>

        {/* Sağ: Mesajlaşma Alanı */}
        <div className="lg:col-span-8 flex min-h-135 max-h-155 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-[#242833] dark:bg-[#13151a]">
          {!selectedChannel ? (
            <div className="flex flex-1 flex-col items-center justify-center p-10 text-center text-xs text-slate-500 dark:text-slate-400">
              <MessageSquare className="mb-3 h-8 w-8 text-slate-300 dark:text-slate-600" />
              <p className="font-bold text-slate-800 dark:text-slate-200">
                Bir kanal seçin veya yeni sohbet başlatın
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 dark:border-[#242833]">
                <div className="min-w-0">
                  <h2
                    data-no-translate={selectedChannel.channelType === 'direct' ? 'true' : undefined}
                    className="truncate text-sm font-bold text-slate-900 dark:text-slate-100"
                  >
                    {selectedChannel.channelType === 'brand' ? `# ${selectedChannel.title}` : selectedChannel.title}
                  </h2>
                  {selectedChannel.subtitle && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {selectedChannel.subtitle}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/50 p-5 dark:bg-[#0e1015]">
                {selectedChannel.messages.length === 0 ? (
                  <p className="py-12 text-center text-xs text-slate-400">
                    Henüz mesaj yok. İlk mesajı göndererek sohbeti başlatabilirsiniz.
                  </p>
                ) : (
                  selectedChannel.messages.map((msg) => {
                    const isMine = msg.senderId === currentUserId
                    return (
                      <div
                        key={msg.id}
                        className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed shadow-2xs ${
                            isMine
                              ? 'bg-indigo-600 text-white'
                              : 'border border-slate-200/80 bg-white text-slate-800 dark:border-[#242833] dark:bg-[#13151a] dark:text-slate-100'
                          }`}
                        >
                          <div className="mb-1 flex items-center justify-between gap-4 text-[10px] opacity-80">
                            <span data-no-translate={isMine ? undefined : 'true'} className="font-bold">
                              {isMine ? 'Siz' : msg.senderName}
                            </span>
                            <span className="tabular-nums" suppressHydrationWarning>
                              {formatDateWithSettings(msg.createdAt)} {formatMsgTime(msg.createdAt)}
                            </span>
                          </div>
                          <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                        </div>
                      </div>
                    )
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              <form
                onSubmit={handleSend}
                className="flex items-end gap-2 border-t border-slate-100 bg-white p-3.5 dark:border-[#242833] dark:bg-[#13151a]"
              >
                <textarea
                  rows={1}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      handleSend()
                    }
                  }}
                  placeholder="Mesajınızı yazın... (Enter ile gönder)"
                  className="max-h-28 flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-indigo-500 dark:border-[#242833] dark:bg-[#171a21] dark:text-slate-100"
                />
                <button
                  type="submit"
                  disabled={isPending || !draft.trim()}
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

      {/* Yeni Birebir Sohbet Modalı */}
      {isNewDmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsNewDmOpen(false)
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-[#242833] dark:bg-[#13151a]">
            <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-[#242833]">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Yeni Sohbet Başlat
              </h3>
              <button
                type="button"
                onClick={() => setIsNewDmOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {contacts.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                Mesajlaşabileceğiniz kayıtlı ekip üyesi veya kişi bulunmuyor.
              </p>
            ) : (
              <div className="max-h-80 space-y-1.5 overflow-y-auto">
                {contacts.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    disabled={isPending}
                    onClick={() => handleStartDirect(c.id)}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-200/80 px-3.5 py-2.5 text-left transition-colors hover:bg-slate-50 dark:border-[#242833] dark:hover:bg-[#1b1e26] cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p data-no-translate="true" className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                        {c.fullName}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {ROLE_BADGE[c.role] ?? c.role}
                        {c.brandName ? ` • ${c.brandName}` : ''}
                      </p>
                    </div>
                    <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                      Yaz
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Marka Kanalı Oluştur Modalı (Sadece Ajans Sahibi) */}
      {isBrandModalOpen && isOwner && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsBrandModalOpen(false)
          }}
        >
          <form
            onSubmit={handleCreateBrandChannel}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4 dark:border-[#242833] dark:bg-[#13151a]"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-[#242833]">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Marka Sohbet Kanalı Oluştur
              </h3>
              <button
                type="button"
                onClick={() => setIsBrandModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Marka
              </label>
              <select
                value={brandChannelBrandId}
                onChange={(e) => {
                  const id = e.target.value
                  setBrandChannelBrandId(id)
                  const b = brands.find((x) => x.id === id)
                  if (b) setBrandChannelName(`${b.name} Ekip`)
                }}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 outline-none dark:border-[#242833] dark:bg-[#171a21] dark:text-slate-100"
              >
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Kanal Adı
              </label>
              <input
                type="text"
                required
                value={brandChannelName}
                onChange={(e) => setBrandChannelName(e.target.value)}
                placeholder="Örn: Marka X Prodüksiyon"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none dark:border-[#242833] dark:bg-[#171a21] dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Katılımcıları Seçin
              </label>
              <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 p-2.5 dark:border-[#242833]">
                {contacts.map((c) => {
                  const checked = brandMemberIds.includes(c.id)
                  return (
                    <label
                      key={c.id}
                      className="flex items-center gap-2 rounded-lg px-2 py-1 text-xs hover:bg-slate-50 dark:hover:bg-[#1b1e26] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setBrandMemberIds((prev) =>
                            checked ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                          )
                        }
                        className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                      />
                      <span data-no-translate="true" className="font-semibold text-slate-800 dark:text-slate-200">
                        {c.fullName}
                      </span>
                      <span className="ml-auto text-[10px] text-slate-400">
                        {ROLE_BADGE[c.role] ?? c.role}
                      </span>
                    </label>
                  )
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsBrandModalOpen(false)}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 dark:border-[#242833] dark:text-slate-300 cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                Kanalı Oluştur
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
