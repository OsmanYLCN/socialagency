import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { isAgencyApproved, requireAgencyOwner } from '@/lib/auth'
import { ensureSuperAdminSchema } from '@/lib/super-admin-db'
import { loadAgencyChatData } from '@/lib/chat-loader'
import type { AgencySupportThreadItem } from './_components/AgencySupportClientView'
import { AgencyMessagesHub } from './_components/AgencyMessagesHub'

export const metadata: Metadata = {
  title: 'Mesajlar – SMAUP',
  description: 'Ekip içi sohbet, müşteri iletişimi ve platform destek hattı.',
}

export default async function AgencyMessagesPage() {
  const owner = await requireAgencyOwner()
  await ensureSuperAdminSchema()

  const approved = isAgencyApproved(owner)

  const [threadsRaw, chatData] = await Promise.all([
    prisma.support_threads.findMany({
      where: { agency_id: owner.agencyId },
      include: {
        support_messages: {
          include: {
            sender: { select: { first_name: true, last_name: true } },
          },
          orderBy: { created_at: 'asc' },
        },
      },
      orderBy: { last_message_at: 'desc' },
      take: 100,
    }),
    approved
      ? loadAgencyChatData({
          userId: owner.id,
          agencyId: owner.agencyId,
          role: 'agency_owner',
        })
      : Promise.resolve(null),
  ])

  const threads: AgencySupportThreadItem[] = threadsRaw.map((t) => ({
    id: t.id,
    subject: t.subject,
    category: t.category,
    status: t.status as 'open' | 'answered' | 'resolved',
    lastMessageAt: t.last_message_at.toISOString(),
    unreadCount: t.support_messages.filter((m) => !m.is_read_by_agency).length,
    messages: t.support_messages.map((m) => ({
      id: m.id,
      senderRole: m.sender_role,
      senderName:
        [m.sender.first_name, m.sender.last_name].filter(Boolean).join(' ') ||
        (m.sender_role === 'super_admin' ? 'Platform Yöneticisi' : 'Siz'),
      body: m.body,
      createdAt: m.created_at.toISOString(),
    })),
  }))

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-12">
      <AgencyMessagesHub
        chatData={chatData}
        supportThreads={threads}
        isPendingAgency={!approved}
      />
    </div>
  )
}
