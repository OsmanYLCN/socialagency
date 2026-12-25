import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { requireSuperAdmin } from '@/lib/auth'
import { ensureSuperAdminSchema } from '@/lib/super-admin-db'
import { isValidUuid } from '@/lib/validation'
import {
  AdminMessagesClientView,
  type AdminAnnouncementItem,
  type AdminSupportThreadItem,
} from './_components/AdminMessagesClientView'

export const metadata: Metadata = {
  title: 'İletişim & Duyuru Merkezi – SMAUP',
  description: 'Ajans sahipleriyle birebir iletişim kurun ve platform geneline sistem duyuruları gönderin.',
}

export default async function AdminMessagesPage(props: {
  searchParams: Promise<{ threadId?: string; tab?: string }>
}) {
  await requireSuperAdmin()
  await ensureSuperAdminSchema()

  const searchParams = await props.searchParams
  const initialThreadId = isValidUuid(searchParams?.threadId) ? searchParams.threadId : undefined
  const initialTab = searchParams?.tab === 'announcements' ? 'announcements' : 'support'

  const [threadsRaw, announcementsRaw, agenciesRaw] = await Promise.all([
    prisma.support_threads.findMany({
      include: {
        agencies: {
          select: {
            id: true,
            name: true,
            status: true,
            is_verified: true,
            contact_email: true,
          },
        },
        support_messages: {
          include: {
            sender: { select: { first_name: true, last_name: true, role: true } },
          },
          orderBy: { created_at: 'asc' },
        },
      },
      orderBy: { last_message_at: 'desc' },
      take: 150,
    }),
    prisma.platform_announcements.findMany({
      include: {
        creator: { select: { first_name: true, last_name: true } },
        agencies: { select: { name: true } },
      },
      orderBy: { created_at: 'desc' },
      take: 50,
    }),
    prisma.agencies.findMany({
      select: { id: true, name: true, status: true, is_verified: true },
      orderBy: { name: 'asc' },
    }),
  ])

  const threads: AdminSupportThreadItem[] = threadsRaw.map((t) => ({
    id: t.id,
    agencyId: t.agency_id,
    agencyName: t.agencies.name,
    agencyStatus: t.agencies.status ?? 'pending',
    agencyVerified: Boolean(t.agencies.status === 'approved' && t.agencies.is_verified),
    agencyEmail: t.agencies.contact_email,
    subject: t.subject,
    category: t.category,
    status: t.status as 'open' | 'answered' | 'resolved',
    lastMessageAt: t.last_message_at.toISOString(),
    unreadCount: t.support_messages.filter((m) => !m.is_read_by_admin).length,
    messages: t.support_messages.map((m) => ({
      id: m.id,
      senderRole: m.sender_role,
      senderName:
        [m.sender.first_name, m.sender.last_name].filter(Boolean).join(' ') ||
        (m.sender_role === 'super_admin' ? 'Platform Yöneticisi' : t.agencies.name),
      body: m.body,
      createdAt: m.created_at.toISOString(),
    })),
  }))

  const announcements: AdminAnnouncementItem[] = announcementsRaw.map((a) => ({
    id: a.id,
    title: a.title,
    message: a.message,
    targetScope: a.target_scope,
    targetAgencyName: a.agencies?.name ?? null,
    recipientCount: a.recipient_count,
    creatorName:
      [a.creator.first_name, a.creator.last_name].filter(Boolean).join(' ') || 'Süper Admin',
    createdAt: a.created_at.toISOString(),
  }))

  const agencyOptions = agenciesRaw.map((a) => ({
    id: a.id,
    name: a.name,
    status: a.status ?? 'pending',
  }))

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-12">
      <AdminMessagesClientView
        threads={threads}
        announcements={announcements}
        agencies={agencyOptions}
        initialTab={initialTab}
        initialThreadId={initialThreadId}
      />
    </div>
  )
}
