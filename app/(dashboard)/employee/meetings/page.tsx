import type { Metadata } from 'next'
import { requireEmployee } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { ensureMeetingsSchema, syncUpcomingMeetingNotifications } from '@/lib/meetings-db'
import type {
  MeetingItemDTO,
  MeetingPlatform,
  MeetingStatus,
  PlannerBucket,
} from '@/lib/meetings-types'
import { EmployeeMeetingsClientView } from './_components/EmployeeMeetingsClientView'

export const metadata: Metadata = {
  title: 'Toplantılarım – SMAUP',
  description: 'Ajans yöneticisi tarafından dahil edildiğiniz toplantılar.',
}

export default async function EmployeeMeetingsPage() {
  const employee = await requireEmployee()

  await ensureMeetingsSchema()
  await syncUpcomingMeetingNotifications(employee.agencyId)

  const meetingsRaw = await prisma.meetings.findMany({
    where: {
      agency_id: employee.agencyId,
      status: { in: ['scheduled', 'completed'] },
      meeting_participants: {
        some: { profile_id: employee.id },
      },
    },
    include: {
      brands: { select: { id: true, name: true } },
      meeting_participants: {
        include: {
          profiles: {
            select: {
              id: true,
              first_name: true,
              last_name: true,
              role: true,
            },
          },
        },
      },
    },
    orderBy: { scheduled_at: 'asc' },
  })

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
    requestNote: null,
    rejectionReason: null,
    participants: m.meeting_participants.map((mp) => ({
      id: mp.profiles.id,
      fullName:
        [mp.profiles.first_name, mp.profiles.last_name].filter(Boolean).join(' ') || 'Çalışan',
      role: mp.profiles.role,
    })),
  }))

  return <EmployeeMeetingsClientView meetings={meetings} />
}
