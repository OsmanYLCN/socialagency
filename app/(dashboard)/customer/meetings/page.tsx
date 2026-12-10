import type { Metadata } from 'next'
import { requireRole } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { ensureMeetingsSchema, syncUpcomingMeetingNotifications } from '@/lib/meetings-db'
import type {
  MeetingItemDTO,
  MeetingPlatform,
  MeetingStatus,
  PlannerBucket,
} from '@/lib/meetings-types'
import { CustomerMeetingsClientView } from './_components/CustomerMeetingsClientView'

export const metadata: Metadata = {
  title: 'Toplantılar & Talepler – SMAUP',
  description: 'Ajans yöneticisinden toplantı talep edin ve planlanan görüşmelerinize katılın.',
}

export default async function CustomerMeetingsPage() {
  const user = await requireRole('customer')

  await ensureMeetingsSchema()
  await syncUpcomingMeetingNotifications(user.agencyId)

  const [brand, meetingsRaw] = await Promise.all([
    user.brandId
      ? prisma.brands.findUnique({
          where: { id: user.brandId },
          select: { name: true },
        })
      : Promise.resolve(null),
    user.agencyId
      ? prisma.meetings.findMany({
          where: {
            agency_id: user.agencyId,
            OR: [
              ...(user.brandId ? [{ brand_id: user.brandId }] : []),
              { requested_by_id: user.id },
            ],
          },
          include: {
            brands: { select: { name: true } },
          },
          orderBy: { scheduled_at: 'desc' },
        })
      : Promise.resolve([]),
  ])

  const meetings: MeetingItemDTO[] = meetingsRaw.map((m) => ({
    id: m.id,
    title: m.title,
    description: m.description,
    platform: m.platform as MeetingPlatform,
    meetingUrl: m.meeting_url,
    scheduledAt: m.scheduled_at.toISOString(),
    durationMinutes: m.duration_minutes,
    status: m.status as MeetingStatus,
    plannerBucket: m.planner_bucket as PlannerBucket,
    brandId: m.brand_id,
    brandName: m.brands?.name ?? null,
    requesterName: null,
    requestNote: m.request_note,
    rejectionReason: m.rejection_reason,
    participants: [],
  }))

  return (
    <CustomerMeetingsClientView
      brandName={brand?.name ?? 'Markam'}
      meetings={meetings}
    />
  )
}
