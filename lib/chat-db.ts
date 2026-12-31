import { prisma } from '@/lib/prisma'

let chatSchemaPromise: Promise<void> | null = null

export async function ensureChatSchema(): Promise<void> {
  if (!chatSchemaPromise) {
    chatSchemaPromise = (async () => {
      try {
        await prisma.$executeRawUnsafe(`
          CREATE TABLE IF NOT EXISTS public.chat_channels (
            id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
            agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
            brand_id UUID REFERENCES public.brands(id) ON DELETE SET NULL,
            channel_type VARCHAR(32) NOT NULL DEFAULT 'direct',
            name VARCHAR(150),
            created_by_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
            last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
        `)
        await prisma.$executeRawUnsafe(`
          CREATE INDEX IF NOT EXISTS chat_channels_agency_idx ON public.chat_channels(agency_id);
        `)
        await prisma.$executeRawUnsafe(`
          CREATE INDEX IF NOT EXISTS chat_channels_last_msg_idx ON public.chat_channels(last_message_at DESC);
        `)

        await prisma.$executeRawUnsafe(`
          CREATE TABLE IF NOT EXISTS public.chat_participants (
            id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
            channel_id UUID NOT NULL REFERENCES public.chat_channels(id) ON DELETE CASCADE,
            profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
            last_read_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            CONSTRAINT chat_participants_channel_profile_key UNIQUE (channel_id, profile_id)
          );
        `)
        await prisma.$executeRawUnsafe(`
          CREATE INDEX IF NOT EXISTS chat_participants_profile_idx ON public.chat_participants(profile_id);
        `)

        await prisma.$executeRawUnsafe(`
          CREATE TABLE IF NOT EXISTS public.chat_messages (
            id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
            agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
            channel_id UUID NOT NULL REFERENCES public.chat_channels(id) ON DELETE CASCADE,
            sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
            body TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
        `)
        await prisma.$executeRawUnsafe(`
          CREATE INDEX IF NOT EXISTS chat_messages_channel_created_idx ON public.chat_messages(channel_id, created_at);
        `)
        await prisma.$executeRawUnsafe(`
          CREATE INDEX IF NOT EXISTS chat_messages_agency_idx ON public.chat_messages(agency_id);
        `)
      } catch (err) {
        chatSchemaPromise = null
        console.error('ensureChatSchema failed:', err)
      }
    })()
  }
  return chatSchemaPromise
}

// Ajansın "# Genel Ekip" kanalını garanti eder ve aktif ajans sahibi + çalışanları otomatik ekler
export async function ensureAgencyGeneralChannel(agencyId: string): Promise<string> {
  await ensureChatSchema()

  let channel = await prisma.chat_channels.findFirst({
    where: { agency_id: agencyId, channel_type: 'agency_general' },
    select: { id: true },
  })

  if (!channel) {
    channel = await prisma.chat_channels.create({
      data: {
        agency_id: agencyId,
        channel_type: 'agency_general',
        name: 'Genel Ekip',
      },
      select: { id: true },
    })
  }

  const teamMembers = await prisma.profiles.findMany({
    where: {
      agency_id: agencyId,
      role: { in: ['agency_owner', 'employee'] },
      is_active: { not: false },
    },
    select: { id: true },
  })

  if (teamMembers.length > 0) {
    await prisma.chat_participants.createMany({
      data: teamMembers.map((m) => ({
        channel_id: channel.id,
        profile_id: m.id,
      })),
      skipDuplicates: true,
    })
  }

  return channel.id
}
