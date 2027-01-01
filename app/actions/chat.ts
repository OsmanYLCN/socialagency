'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requireAuthenticatedUser } from '@/lib/auth'
import { ensureChatSchema } from '@/lib/chat-db'
import { loadAgencyChatData, type ChatChannelDTO } from '@/lib/chat-loader'
import { isValidUuid } from '@/lib/validation'
import { checkRateLimit, formatRateLimitMessage } from '@/lib/rate-limit'

function revalidateChatPaths() {
  revalidatePath('/agency/messages')
  revalidatePath('/employee/messages')
}

export async function startDirectChatAction(
  targetProfileId: string
): Promise<{ channelId?: string; error?: string }> {
  if (!isValidUuid(targetProfileId)) return { error: 'Geçersiz kullanıcı kimliği.' }
  const user = await requireAuthenticatedUser()
  if (!user.agencyId) return { error: 'Ajans kaydı bulunamadı.' }
  if (targetProfileId === user.id) return { error: 'Kendinizle sohbet başlatamazsınız.' }

  await ensureChatSchema()

  const target = await prisma.profiles.findFirst({
    where: {
      id: targetProfileId,
      agency_id: user.agencyId,
      is_active: { not: false },
    },
    select: { id: true, role: true },
  })
  if (!target) return { error: 'Kişi bulunamadı.' }

  // Yetki kontrolü: çalışan müşteriyle doğrudan kanal açamaz; müşteri yalnızca ajans sahibiyle konuşur
  if (user.role === 'employee' && target.role === 'customer') {
    return { error: 'Çalışanlar müşterilerle yalnızca ajans sahibinin oluşturduğu marka kanalında yazışabilir.' }
  }
  if (user.role === 'customer' && target.role !== 'agency_owner') {
    return { error: 'Yalnızca ajans yöneticinizle birebir sohbet başlatabilirsiniz.' }
  }

  // Mevcut birebir kanal varsa direkt onu döndür
  const existing = await prisma.chat_channels.findFirst({
    where: {
      agency_id: user.agencyId,
      channel_type: 'direct',
      AND: [
        { chat_participants: { some: { profile_id: user.id } } },
        { chat_participants: { some: { profile_id: target.id } } },
      ],
    },
    select: { id: true },
  })
  if (existing) {
    return { channelId: existing.id }
  }

  const created = await prisma.chat_channels.create({
    data: {
      agency_id: user.agencyId,
      channel_type: 'direct',
      created_by_id: user.id,
      chat_participants: {
        create: [{ profile_id: user.id }, { profile_id: target.id }],
      },
    },
    select: { id: true },
  })

  revalidateChatPaths()
  return { channelId: created.id }
}

export async function createBrandChatChannelAction(input: {
  brandId: string
  name: string
  participantIds: string[]
}): Promise<{ channelId?: string; error?: string }> {
  const user = await requireAuthenticatedUser()
  if (!user.agencyId || user.role !== 'agency_owner') {
    return { error: 'Marka kanalı oluşturma yetkisi yalnızca Ajans Sahibindedir.' }
  }
  if (!isValidUuid(input.brandId)) return { error: 'Geçersiz marka kimliği.' }

  const name = (input.name || '').trim().slice(0, 120)
  if (!name) return { error: 'Kanal adı zorunludur.' }

  await ensureChatSchema()

  const brand = await prisma.brands.findFirst({
    where: { id: input.brandId, agency_id: user.agencyId },
    select: { id: true },
  })
  if (!brand) return { error: 'Marka bulunamadı.' }

  const cleanIds = Array.from(
    new Set([user.id, ...input.participantIds.filter((id) => isValidUuid(id))])
  )

  const validProfiles = await prisma.profiles.findMany({
    where: {
      id: { in: cleanIds },
      agency_id: user.agencyId,
      is_active: { not: false },
    },
    select: { id: true },
  })

  const created = await prisma.chat_channels.create({
    data: {
      agency_id: user.agencyId,
      brand_id: brand.id,
      channel_type: 'brand',
      name,
      created_by_id: user.id,
      chat_participants: {
        create: validProfiles.map((p) => ({ profile_id: p.id })),
      },
    },
    select: { id: true },
  })

  revalidateChatPaths()
  return { channelId: created.id }
}

export async function sendChatMessageAction(
  channelId: string,
  rawBody: string
): Promise<{ success?: boolean; error?: string }> {
  if (!isValidUuid(channelId)) return { error: 'Geçersiz sohbet kanalı.' }
  const body = (rawBody || '').trim()
  if (!body) return { error: 'Mesaj boş olamaz.' }
  if (body.length > 4000) return { error: 'Mesaj en fazla 4000 karakter olabilir.' }

  const user = await requireAuthenticatedUser()
  if (!user.agencyId) return { error: 'Ajans kaydı bulunamadı.' }

  const rl = await checkRateLimit({
    key: `chat:send:${user.id}`,
    limit: 40,
    windowSeconds: 60,
  })
  if (!rl.allowed) {
    return { error: formatRateLimitMessage(rl.retryAfterSeconds) }
  }

  await ensureChatSchema()

  const membership = await prisma.chat_participants.findFirst({
    where: {
      channel_id: channelId,
      profile_id: user.id,
      chat_channels: { agency_id: user.agencyId },
    },
    include: {
      chat_channels: {
        include: {
          chat_participants: { select: { profile_id: true } },
        },
      },
    },
  })
  if (!membership) return { error: 'Bu sohbet kanalına yazma yetkiniz bulunmuyor.' }

  const now = new Date()

  await prisma.$transaction([
    prisma.chat_messages.create({
      data: {
        agency_id: user.agencyId,
        channel_id: channelId,
        sender_id: user.id,
        body,
      },
    }),
    prisma.chat_channels.update({
      where: { id: channelId },
      data: { last_message_at: now },
    }),
    prisma.chat_participants.update({
      where: { id: membership.id },
      data: { last_read_at: now },
    }),
  ])

  const senderName = [user.firstName, user.lastName].filter(Boolean).join(' ') || 'Kullanıcı'
  const otherIds = membership.chat_channels.chat_participants
    .map((p) => p.profile_id)
    .filter((id) => id !== user.id)
    .slice(0, 25)

  if (otherIds.length > 0) {
    const channelPrefix =
      membership.chat_channels.channel_type === 'agency_general'
        ? '#Genel Ekip'
        : membership.chat_channels.channel_type === 'brand' && membership.chat_channels.name
          ? `#${membership.chat_channels.name}`
          : senderName
    const snippet = body.length > 75 ? `${body.slice(0, 75)}…` : body
    await prisma.notifications.createMany({
      data: otherIds.map((pid) => ({
        profile_id: pid,
        type: 'comment' as const,
        message: `Yeni mesaj (${channelPrefix}): ${snippet}`,
      })),
    })
  }

  revalidateChatPaths()
  return { success: true }
}

export async function markChatChannelReadAction(channelId: string): Promise<{ success?: boolean }> {
  if (!isValidUuid(channelId)) return { success: true }
  const user = await requireAuthenticatedUser()
  if (!user.agencyId) return { success: true }

  await ensureChatSchema()

  await prisma.chat_participants.updateMany({
    where: {
      channel_id: channelId,
      profile_id: user.id,
    },
    data: { last_read_at: new Date() },
  })

  return { success: true }
}

export async function pollChatChannelsAction(): Promise<{ channels: ChatChannelDTO[] }> {
  const user = await requireAuthenticatedUser()
  if (!user.agencyId) return { channels: [] }

  const data = await loadAgencyChatData({
    userId: user.id,
    agencyId: user.agencyId,
    role: user.role,
  })
  return { channels: data.channels }
}
