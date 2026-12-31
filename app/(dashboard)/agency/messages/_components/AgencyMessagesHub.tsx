'use client'

import { useState } from 'react'
import { MessageSquare, ShieldCheck } from 'lucide-react'
import { AgencyChatClientView } from '@/components/chat/AgencyChatClientView'
import type { AgencyChatInitialData } from '@/lib/chat-loader'
import {
  AgencySupportClientView,
  type AgencySupportThreadItem,
} from './AgencySupportClientView'

export function AgencyMessagesHub({
  chatData,
  supportThreads,
  isPendingAgency,
}: {
  chatData: AgencyChatInitialData | null
  supportThreads: AgencySupportThreadItem[]
  isPendingAgency: boolean
}) {
  const [activeTab, setActiveTab] = useState<'team' | 'support'>(
    isPendingAgency ? 'support' : 'team'
  )

  const teamUnread = chatData
    ? chatData.channels.reduce((sum, ch) => sum + ch.unreadCount, 0)
    : 0
  const supportUnread = supportThreads.reduce((sum, t) => sum + t.unreadCount, 0)

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400">
            <MessageSquare className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            Mesajlar
          </h1>
        </div>

        <div className="flex w-fit items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-[#242833] dark:bg-[#13151a]">
          {!isPendingAgency && (
            <button
              type="button"
              onClick={() => setActiveTab('team')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'team'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-[#1b1e26]'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Ekip & Müşteri</span>
              {teamUnread > 0 && (
                <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {teamUnread}
                </span>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('support')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'support'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-[#1b1e26]'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Platform Desteği</span>
            {supportUnread > 0 && (
              <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                {supportUnread}
              </span>
            )}
          </button>
        </div>
      </div>

      {activeTab === 'team' && chatData ? (
        <AgencyChatClientView initialData={chatData} hideHeader />
      ) : (
        <AgencySupportClientView
          threads={supportThreads}
          isPendingAgency={isPendingAgency}
        />
      )}
    </div>
  )
}
