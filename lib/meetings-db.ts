import { prisma } from '@/lib/prisma'
import { notification_type } from '@prisma/client'

let schemaEnsured = false
let ensurePromise: Promise<void> | null = null

const PLATFORM_LABELS: Record<string, string> = {
  google_meet: 'Google Meet',
  teams: 'Microsoft Teams',
  zoom: 'Zoom',
  other: 'Online Toplantı',
}

// İlk çalıştırmada meetings tabloları henüz DB'ye uygulanmadıysa güvenli DDL ile oluşturur
export async function ensureMeetingsSchema(): Promise<void> {
  if (schemaEnsured) return
  if (ensurePromise) return ensurePromise

  ensurePromise = (async () => {
    try {
      await prisma.$executeRaw`
        CREATE TABLE IF NOT EXISTS public.meetings (
          id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
          agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
          brand_id uuid NULL REFERENCES public.brands(id) ON DELETE SET NULL,
          created_by_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
          requested_by_id uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
          title varchar(255) NOT NULL,
          description text NULL,
          platform varchar(32) NOT NULL DEFAULT 'google_meet',
          meeting_url text NULL,
          scheduled_at timestamptz NOT NULL,
          duration_minutes integer NOT NULL DEFAULT 30,
          status varchar(32) NOT NULL DEFAULT 'scheduled',
          planner_bucket varchar(64) NOT NULL DEFAULT 'genel',
          request_note text NULL,
          rejection_reason text NULL,
          reminder_notified_at timestamptz NULL,
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now()
        )
      `
      await prisma.$executeRaw`
        CREATE TABLE IF NOT EXISTS public.meeting_participants (
          id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
          agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
          meeting_id uuid NOT NULL REFERENCES public.meetings(id) ON DELETE CASCADE,
          profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
          created_at timestamptz NOT NULL DEFAULT now(),
          CONSTRAINT meeting_participants_meeting_profile_key UNIQUE (meeting_id, profile_id)
        )
      `
      await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS meetings_agency_id_idx ON public.meetings(agency_id)`
      await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS meetings_brand_id_idx ON public.meetings(brand_id)`
      await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS meetings_scheduled_at_idx ON public.meetings(scheduled_at)`
      await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS meetings_status_idx ON public.meetings(status)`
      await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS meeting_participants_agency_id_idx ON public.meeting_participants(agency_id)`
      await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS meeting_participants_profile_id_idx ON public.meeting_participants(profile_id)`
      schemaEnsured = true
    } catch {
      // Tablolar zaten mevcutsa veya erişim kısıtlıysa sessizce devam et
      schemaEnsured = true
    } finally {
      ensurePromise = null
    }
  })()

  return ensurePromise
}

function formatMeetingClock(dt: Date): string {
  return dt.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Istanbul',
  })
}

// Yaklaşan toplantılar (önümüzdeki 2 saat içinde başlayacaklar) için otomatik bildirim üretir
export async function syncUpcomingMeetingNotifications(agencyId?: string | null): Promise<void> {
  if (!agencyId) return
  try {
    await ensureMeetingsSchema()

    const now = new Date()
    const lookahead = new Date(now.getTime() + 2 * 60 * 60 * 1000)

    const upcoming = await prisma.meetings.findMany({
      where: {
        agency_id: agencyId,
        status: 'scheduled',
        reminder_notified_at: null,
        scheduled_at: {
          gte: new Date(now.getTime() - 10 * 60 * 1000),
          lte: lookahead,
        },
      },
      include: {
        brands: { select: { name: true } },
        meeting_participants: { select: { profile_id: true } },
      },
      take: 20,
    })

    if (upcoming.length === 0) return

    for (const meeting of upcoming) {
      const claimed = await prisma.meetings.updateMany({
        where: { id: meeting.id, reminder_notified_at: null },
        data: { reminder_notified_at: now },
      })
      if (claimed.count !== 1) continue

      const recipientIds = new Set<string>()

      // Ajans sahipleri
      const owners = await prisma.profiles.findMany({
        where: { agency_id: agencyId, role: 'agency_owner', is_active: { not: false } },
        select: { id: true },
      })
      owners.forEach((o) => recipientIds.add(o.id))

      // Dahil edilen çalışanlar
      meeting.meeting_participants.forEach((p) => recipientIds.add(p.profile_id))

      // İlgili marka müşterileri
      if (meeting.brand_id) {
        const customers = await prisma.profiles.findMany({
          where: {
            agency_id: agencyId,
            brand_id: meeting.brand_id,
            role: 'customer',
            is_active: { not: false },
          },
          select: { id: true },
        })
        customers.forEach((c) => recipientIds.add(c.id))
      }

      if (recipientIds.size === 0) continue

      const diffMin = Math.max(1, Math.round((meeting.scheduled_at.getTime() - now.getTime()) / 60000))
      const timeLabel = formatMeetingClock(meeting.scheduled_at)
      const platformLabel = PLATFORM_LABELS[meeting.platform] ?? 'Online Toplantı'
      const brandPrefix = meeting.brands?.name ? `${meeting.brands.name} – ` : ''
      const timingStr = diffMin <= 60 ? `${diffMin} dk sonra` : `saat ${timeLabel}'da`

      const message = `Yaklaşan Toplantı (${timingStr}): ${brandPrefix}${meeting.title} (${platformLabel})`

      await prisma.notifications.createMany({
        data: Array.from(recipientIds).map((profileId) => ({
          profile_id: profileId,
          type: notification_type.system,
          message,
        })),
      })
    }
  } catch {
    // Hatırlatıcı senkronizasyonu sayfa yüklemesini kesintiye uğratmaz
  }
}
