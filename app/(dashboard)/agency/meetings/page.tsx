import type { Metadata } from 'next'
import { isAgencyApproved, requireAgencyOwner } from '@/lib/auth'
import { PendingAgencyGate } from '@/components/dashboard/PendingAgencyGate'
import { prisma } from '@/lib/prisma'
import { ensureMeetingsSchema, syncUpcomingMeetingNotifications } from '@/lib/meetings-db'
import type {
  MeetingBrandOption,
  MeetingEmployeeOption,
  MeetingItemDTO,
  MeetingPlatform,
  MeetingStatus,
  PlannerBucket,
} from '@/lib/meetings-types'
import { AgencyMeetingsClientView } from './_components/AgencyMeetingsClientView'

export const metadata: Metadata = {
  title: 'Toplantılar & Planner – SMAUP',
  description: 'Ajans toplantıları, müşteri talepleri ve Teams Planner görünümlü görüşme takvimi.',
}

export default async function AgencyMeetingsPage() {
  const owner = await requireAgencyOwner()
  if (!isAgencyApproved(owner)) {
    return <PendingAgencyGate moduleName="Toplantılar & Planner" />
  }
  const agencyId = owner.agencyId

  await ensureMeetingsSchema()
  await syncUpcomingMeetingNotifications(agencyId)

  const [agency, brandsRaw, employeesRaw, meetingsRaw] = await Promise.all([
    prisma.agencies.findUnique({
      where: { id: agencyId },
      select: { name: true },
    }),
    prisma.brands.findMany({
      where: { agency_id: agencyId },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
    prisma.profiles.findMany({
      where: {
        agency_id: agencyId,
        role: 'employee',
        is_active: { not: false },
      },
      include: {
        users: { select: { raw_user_meta_data: true } },
      },
      orderBy: { first_name: 'asc' },
    }),
    prisma.meetings.findMany({
      where: { agency_id: agencyId },
      include: {
        brands: { select: { id: true, name: true } },
        requester: { select: { first_name: true, last_name: true } },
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
    }),
  ])

  const brands: MeetingBrandOption[] = brandsRaw.map((b) => ({
    id: b.id,
    name: b.name,
  }))

  const employees: MeetingEmployeeOption[] = employeesRaw.map((e) => {
    const meta =
      e.users?.raw_user_meta_data &&
      typeof e.users.raw_user_meta_data === 'object' &&
      !Array.isArray(e.users.raw_user_meta_data)
        ? (e.users.raw_user_meta_data as Record<string, unknown>)
        : {}
    return {
      id: e.id,
      fullName: [e.first_name, e.last_name].filter(Boolean).join(' ') || 'Çalışan',
      department: typeof meta.department === 'string' ? meta.department : null,
      title: typeof meta.title === 'string' ? meta.title : null,
    }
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
    requesterName: m.requester
      ? [m.requester.first_name, m.requester.last_name].filter(Boolean).join(' ')
      : null,
    requestNote: m.request_note,
    rejectionReason: m.rejection_reason,
    participants: m.meeting_participants.map((mp) => ({
      id: mp.profiles.id,
      fullName:
        [mp.profiles.first_name, mp.profiles.last_name].filter(Boolean).join(' ') || 'Çalışan',
      role: mp.profiles.role,
    })),
  }))

  return (
    <AgencyMeetingsClientView
      agencyName={agency?.name ?? 'Ajansım'}
      meetings={meetings}
      brands={brands}
      employees={employees}
    />
  )
}
