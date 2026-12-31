import { prisma } from '@/lib/prisma'
import { ensureAgencyGeneralChannel, ensureChatSchema } from '@/lib/chat-db'

export interface ChatContactDTO {
  id: string
  fullName: string
  role: string
  brandName: string | null
  avatarUrl: string | null
}

export interface ChatMessageDTO {
  id: string
  senderId: string
  senderName: string
  senderRole: string
  body: string
  createdAt: string
}

export interface ChatChannelDTO {
  id: string
  channelType: 'agency_general' | 'direct' | 'brand'
  title: string
  subtitle: string | null
  brandId: string | null
  brandName: string | null
  lastMessageAt: string
  unreadCount: number
  memberCount: number
  messages: ChatMessageDTO[]
}

export interface AgencyChatInitialData {
  currentUserId: string
  currentRole: string
  channels: ChatChannelDTO[]
  contacts: ChatContactDTO[]
  brands: Array<{ id: string; name: string }>
}

const ROLE_SUBTITLE: Record<string, string> = {
  agency_owner: 'Ajans Sahibi',
  employee: 'Çalışan',
  customer: 'Müşteri',
}

export async function loadAgencyChatData(params: {
  userId: string
  agencyId: string
  role: string
}): Promise<AgencyChatInitialData> {
  await ensureChatSchema()

  if (params.role === 'agency_owner' || params.role === 'employee') {
    await ensureAgencyGeneralChannel(params.agencyId)
  }

  const allowedContactRoles =
    params.role === 'agency_owner'
      ? ['employee', 'customer']
      : params.role === 'employee'
        ? ['agency_owner', 'employee']
        : ['agency_owner']

  const [memberships, contactsRaw, brandsRaw] = await Promise.all([
    prisma.chat_participants.findMany({
      where: {
        profile_id: params.userId,
        chat_channels: { agency_id: params.agencyId },
      },
      include: {
        chat_channels: {
          include: {
            brands: { select: { name: true } },
            chat_participants: {
              include: {
                profiles: {
                  select: {
                    id: true,
                    first_name: true,
                    last_name: true,
                    role: true,
                    brands: { select: { name: true } },
                  },
                },
              },
            },
            chat_messages: {
              include: {
                sender: {
                  select: { id: true, first_name: true, last_name: true, role: true },
                },
              },
              orderBy: { created_at: 'asc' },
              take: 150,
            },
          },
        },
      },
    }),
    prisma.profiles.findMany({
      where: {
        agency_id: params.agencyId,
        id: { not: params.userId },
        role: { in: allowedContactRoles },
        is_active: { not: false },
      },
      include: {
        brands: { select: { name: true } },
      },
      orderBy: [{ role: 'asc' }, { first_name: 'asc' }],
    }),
    params.role === 'agency_owner'
      ? prisma.brands.findMany({
          where: { agency_id: params.agencyId },
          select: { id: true, name: true },
          orderBy: { name: 'asc' },
        })
      : Promise.resolve([]),
  ])

  const channels: ChatChannelDTO[] = memberships
    .map((m) => {
      const ch = m.chat_channels
      const lastReadMs = m.last_read_at.getTime()
      const unreadCount = ch.chat_messages.filter(
        (msg) => msg.sender_id !== params.userId && msg.created_at.getTime() > lastReadMs
      ).length

      let title = ch.name?.trim() || 'Sohbet'
      let subtitle: string | null = null

      if (ch.channel_type === 'agency_general') {
        title = 'Genel Ekip'
        subtitle = `${ch.chat_participants.length} üye`
      } else if (ch.channel_type === 'direct') {
        const peer = ch.chat_participants.find((p) => p.profile_id !== params.userId)?.profiles
        if (peer) {
          title = [peer.first_name, peer.last_name].filter(Boolean).join(' ') || 'Kullanıcı'
          subtitle = peer.brands?.name
            ? `${ROLE_SUBTITLE[peer.role] ?? peer.role} • ${peer.brands.name}`
            : ROLE_SUBTITLE[peer.role] ?? peer.role
        }
      } else if (ch.channel_type === 'brand') {
        title = ch.name?.trim() || (ch.brands?.name ? `${ch.brands.name} Kanalı` : 'Marka Kanalı')
        subtitle = `${ch.chat_participants.length} katılımcı`
      }

      const channelType: ChatChannelDTO['channelType'] =
        ch.channel_type === 'agency_general' || ch.channel_type === 'brand'
          ? ch.channel_type
          : 'direct'

      return {
        id: ch.id,
        channelType,
        title,
        subtitle,
        brandId: ch.brand_id,
        brandName: ch.brands?.name ?? null,
        lastMessageAt: ch.last_message_at.toISOString(),
        unreadCount,
        memberCount: ch.chat_participants.length,
        messages: ch.chat_messages.map((msg) => ({
          id: msg.id,
          senderId: msg.sender_id,
          senderName:
            [msg.sender.first_name, msg.sender.last_name].filter(Boolean).join(' ') || 'Kullanıcı',
          senderRole: msg.sender.role,
          body: msg.body,
          createdAt: msg.created_at.toISOString(),
        })),
      }
    })
    .sort((a, b) => {
      // Genel Ekip kanalı her zaman en üstte, diğerleri en son mesaja göre
      if (a.channelType === 'agency_general' && b.channelType !== 'agency_general') return -1
      if (b.channelType === 'agency_general' && a.channelType !== 'agency_general') return 1
      return Date.parse(b.lastMessageAt) - Date.parse(a.lastMessageAt)
    })

  const contacts: ChatContactDTO[] = contactsRaw.map((c) => ({
    id: c.id,
    fullName: [c.first_name, c.last_name].filter(Boolean).join(' ') || 'Kullanıcı',
    role: c.role,
    brandName: c.brands?.name ?? null,
    avatarUrl: c.avatar_url ?? null,
  }))

  return {
    currentUserId: params.userId,
    currentRole: params.role,
    channels,
    contacts,
    brands: brandsRaw,
  }
}
