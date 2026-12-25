'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { getApprovedAgencyOwner as getAgencyOwner, getAuthenticatedUser } from '@/lib/auth'
import { ensureMeetingsSchema } from '@/lib/meetings-db'
import {
  MEETING_PLATFORMS,
  PLANNER_BUCKETS,
  type MeetingPlatform,
  type MeetingStatus,
  type PlannerBucket,
} from '@/lib/meetings-types'
import { getFormString, validateDate, validateHttpUrl } from '@/lib/validation'
import { notification_type } from '@prisma/client'

const VALID_PLATFORMS = Object.keys(MEETING_PLATFORMS) as MeetingPlatform[]
const VALID_BUCKETS = PLANNER_BUCKETS.map((b) => b.id)

function revalidateMeetingPaths() {
  revalidatePath('/agency/meetings')
  revalidatePath('/agency')
  revalidatePath('/employee/meetings')
  revalidatePath('/employee')
  revalidatePath('/customer/meetings')
  revalidatePath('/customer')
}

function parseScheduledDateTime(dateStr: string, timeStr: string): Date | null {
  const dateErr = validateDate(dateStr)
  if (dateErr) return null
  if (!/^\d{2}:\d{2}$/.test(timeStr)) return null
  const [hh, mm] = timeStr.split(':').map(Number)
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null
  // Türkiye saati (UTC+03:00) üzerinden kesin timestamp üret
  const dt = new Date(`${dateStr}T${timeStr}:00+03:00`)
  return Number.isNaN(dt.getTime()) ? null : dt
}

function formatDateTimeTr(dt: Date): string {
  return dt.toLocaleString('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Istanbul',
  })
}

async function resolveVerifiedAgencyParticipants(
  agencyId: string,
  rawIds: FormDataEntryValue[]
): Promise<string[]> {
  const ids = Array.from(
    new Set(
      rawIds
        .filter((v): v is string => typeof v === 'string')
        .map((s) => s.trim())
        .filter((s) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s))
    )
  )
  if (ids.length === 0) return []

  const valid = await prisma.profiles.findMany({
    where: {
      id: { in: ids },
      agency_id: agencyId,
      role: 'employee',
      is_active: { not: false },
    },
    select: { id: true },
  })
  return valid.map((p) => p.id)
}

// 1. Ajans Sahibi: Yeni Toplantı Oluşturur & Çalışanları Dahil Eder
export async function createMeetingAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
): Promise<{ success?: boolean; error?: string }> {
  const owner = await getAgencyOwner()
  if (!owner?.agencyId) {
    return { error: 'Toplantı oluşturma yetkisi yalnızca ajans yöneticisine aittir.' }
  }
  const agencyId = owner.agencyId

  const title = getFormString(formData, 'title')
  const meetingDate = getFormString(formData, 'meeting_date')
  const meetingTime = getFormString(formData, 'meeting_time')
  const durationRaw = parseInt(getFormString(formData, 'duration_minutes') || '30', 10)
  const platformRaw = getFormString(formData, 'platform') || 'google_meet'
  const meetingUrl = getFormString(formData, 'meeting_url')
  const brandIdRaw = getFormString(formData, 'brand_id')
  const bucketRaw = getFormString(formData, 'planner_bucket') || 'genel'
  const description = getFormString(formData, 'description')

  if (!title || title.length > 255) {
    return { error: 'Toplantı başlığı zorunludur (en fazla 255 karakter).' }
  }

  const scheduledAt = parseScheduledDateTime(meetingDate, meetingTime)
  if (!scheduledAt) {
    return { error: 'Geçerli bir toplantı tarihi ve saati seçilmelidir.' }
  }

  const durationMinutes = Number.isInteger(durationRaw) && durationRaw >= 15 && durationRaw <= 480 ? durationRaw : 30
  const platform: MeetingPlatform = VALID_PLATFORMS.includes(platformRaw as MeetingPlatform)
    ? (platformRaw as MeetingPlatform)
    : 'google_meet'
  const plannerBucket: PlannerBucket = VALID_BUCKETS.includes(bucketRaw as PlannerBucket)
    ? (bucketRaw as PlannerBucket)
    : 'genel'

  if (meetingUrl) {
    const urlErr = validateHttpUrl(meetingUrl, 'Toplantı bağlantısı')
    if (urlErr) return { error: urlErr }
  }

  await ensureMeetingsSchema()

  let validBrandId: string | null = null
  let brandName = ''
  if (brandIdRaw) {
    const brand = await prisma.brands.findFirst({
      where: { id: brandIdRaw, agency_id: agencyId },
      select: { id: true, name: true },
    })
    if (!brand) return { error: 'Seçilen marka ajansınıza ait değil.' }
    validBrandId = brand.id
    brandName = brand.name
  }

  const participantIds = await resolveVerifiedAgencyParticipants(
    agencyId,
    formData.getAll('participant_ids')
  )

  try {
    await prisma.$transaction(async (tx) => {
      const created = await tx.meetings.create({
        data: {
          agency_id: agencyId,
          brand_id: validBrandId,
          created_by_id: owner.id,
          title,
          description: description ? description.slice(0, 2000) : null,
          platform,
          meeting_url: meetingUrl || null,
          scheduled_at: scheduledAt,
          duration_minutes: durationMinutes,
          status: 'scheduled',
          planner_bucket: plannerBucket,
        },
      })

      if (participantIds.length > 0) {
        await tx.meeting_participants.createMany({
          data: participantIds.map((pid) => ({
            agency_id: agencyId,
            meeting_id: created.id,
            profile_id: pid,
          })),
        })
      }

      const recipientIds = new Set<string>(participantIds)
      if (validBrandId) {
        const custProfiles = await tx.profiles.findMany({
          where: {
            agency_id: agencyId,
            brand_id: validBrandId,
            role: 'customer',
            is_active: { not: false },
          },
          select: { id: true },
        })
        custProfiles.forEach((c) => recipientIds.add(c.id))
      }

      if (recipientIds.size > 0) {
        const whenStr = formatDateTimeTr(scheduledAt)
        const pLabel = MEETING_PLATFORMS[platform].label
        const brandPrefix = brandName ? `${brandName} – ` : ''
        await tx.notifications.createMany({
          data: Array.from(recipientIds).map((profileId) => ({
            profile_id: profileId,
            type: notification_type.system,
            message: `Yeni toplantı planlandı (${whenStr}): ${brandPrefix}${title} (${pLabel})`,
          })),
        })
      }
    })

    revalidateMeetingPaths()
    return { success: true }
  } catch {
    return { error: 'Toplantı oluşturulurken bir hata oluştu.' }
  }
}

// 2. Ajans Sahibi: Toplantıyı Günceller veya Müşteri Talebini Onaylayıp Planlar
export async function saveOrApproveMeetingAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
): Promise<{ success?: boolean; error?: string }> {
  const owner = await getAgencyOwner()
  if (!owner?.agencyId) {
    return { error: 'Bu işlem için yetkili ajans yöneticisi oturumu gereklidir.' }
  }
  const agencyId = owner.agencyId

  const meetingId = getFormString(formData, 'meeting_id')
  const mode = getFormString(formData, 'mode') // 'approve' | 'edit'
  const title = getFormString(formData, 'title')
  const meetingDate = getFormString(formData, 'meeting_date')
  const meetingTime = getFormString(formData, 'meeting_time')
  const durationRaw = parseInt(getFormString(formData, 'duration_minutes') || '30', 10)
  const platformRaw = getFormString(formData, 'platform') || 'google_meet'
  const meetingUrl = getFormString(formData, 'meeting_url')
  const brandIdRaw = getFormString(formData, 'brand_id')
  const bucketRaw = getFormString(formData, 'planner_bucket') || 'genel'
  const statusRaw = getFormString(formData, 'status')
  const description = getFormString(formData, 'description')

  if (!meetingId || !title || title.length > 255) {
    return { error: 'Toplantı kimliği ve başlık zorunludur.' }
  }

  const scheduledAt = parseScheduledDateTime(meetingDate, meetingTime)
  if (!scheduledAt) {
    return { error: 'Geçerli bir toplantı tarihi ve saati seçilmelidir.' }
  }

  if (meetingUrl) {
    const urlErr = validateHttpUrl(meetingUrl, 'Toplantı bağlantısı')
    if (urlErr) return { error: urlErr }
  }

  await ensureMeetingsSchema()

  const existing = await prisma.meetings.findFirst({
    where: { id: meetingId, agency_id: agencyId },
    include: {
      brands: { select: { name: true } },
      meeting_participants: { select: { profile_id: true } },
    },
  })
  if (!existing) return { error: 'Toplantı bulunamadı veya ajansınıza ait değil.' }

  let validBrandId: string | null = existing.brand_id
  let brandName = existing.brands?.name ?? ''
  if (brandIdRaw) {
    const brand = await prisma.brands.findFirst({
      where: { id: brandIdRaw, agency_id: agencyId },
      select: { id: true, name: true },
    })
    if (!brand) return { error: 'Seçilen marka ajansınıza ait değil.' }
    validBrandId = brand.id
    brandName = brand.name
  } else if (formData.has('brand_id')) {
    validBrandId = null
    brandName = ''
  }

  const durationMinutes = Number.isInteger(durationRaw) && durationRaw >= 15 && durationRaw <= 480 ? durationRaw : 30
  const platform: MeetingPlatform = VALID_PLATFORMS.includes(platformRaw as MeetingPlatform)
    ? (platformRaw as MeetingPlatform)
    : 'google_meet'
  const plannerBucket: PlannerBucket = VALID_BUCKETS.includes(bucketRaw as PlannerBucket)
    ? (bucketRaw as PlannerBucket)
    : 'genel'

  const allowedStatuses: MeetingStatus[] = ['scheduled', 'completed', 'cancelled']
  const nextStatus: MeetingStatus =
    mode === 'approve'
      ? 'scheduled'
      : allowedStatuses.includes(statusRaw as MeetingStatus)
      ? (statusRaw as MeetingStatus)
      : (existing.status as MeetingStatus)

  const participantIds = await resolveVerifiedAgencyParticipants(
    agencyId,
    formData.getAll('participant_ids')
  )
  const prevParticipantSet = new Set(existing.meeting_participants.map((p) => p.profile_id))

  try {
    await prisma.$transaction(async (tx) => {
      await tx.meetings.update({
        where: { id: existing.id },
        data: {
          title,
          brand_id: validBrandId,
          description: description ? description.slice(0, 2000) : null,
          platform,
          meeting_url: meetingUrl || null,
          scheduled_at: scheduledAt,
          duration_minutes: durationMinutes,
          planner_bucket: plannerBucket,
          status: nextStatus,
          reminder_notified_at:
            scheduledAt.getTime() !== existing.scheduled_at.getTime()
              ? null
              : existing.reminder_notified_at,
          updated_at: new Date(),
        },
      })

      await tx.meeting_participants.deleteMany({
        where: { meeting_id: existing.id, agency_id: agencyId },
      })

      if (participantIds.length > 0) {
        await tx.meeting_participants.createMany({
          data: participantIds.map((pid) => ({
            agency_id: agencyId,
            meeting_id: existing.id,
            profile_id: pid,
          })),
        })
      }

      const newlyAddedEmployees = participantIds.filter((pid) => !prevParticipantSet.has(pid))
      const recipients = new Set<string>(newlyAddedEmployees)
      if (mode === 'approve' || existing.status === 'requested') {
        participantIds.forEach((pid) => recipients.add(pid))
        if (existing.requested_by_id) recipients.add(existing.requested_by_id)
      }

      if (recipients.size > 0 && nextStatus === 'scheduled') {
        const whenStr = formatDateTimeTr(scheduledAt)
        const pLabel = MEETING_PLATFORMS[platform].label
        const brandPrefix = brandName ? `${brandName} – ` : ''
        const verb =
          mode === 'approve' || existing.status === 'requested'
            ? 'Toplantı talebi onaylandı'
            : 'Toplantıya dahil edildiniz'

        await tx.notifications.createMany({
          data: Array.from(recipients).map((profileId) => ({
            profile_id: profileId,
            type: notification_type.system,
            message: `${verb} (${whenStr}): ${brandPrefix}${title} (${pLabel})`,
          })),
        })
      }
    })

    revalidateMeetingPaths()
    return { success: true }
  } catch {
    return { error: 'Toplantı güncellenirken bir hata oluştu.' }
  }
}

// 3. Ajans Sahibi: Toplantı Durumu Güncelle / Sil / Müşteri Talebini Reddet
export async function updateMeetingStatusAction(
  meetingId: string,
  status: 'scheduled' | 'completed' | 'cancelled' | 'rejected',
  rejectionReason?: string
): Promise<{ success?: boolean; error?: string }> {
  const owner = await getAgencyOwner()
  if (!owner?.agencyId) return { error: 'Yetkisiz erişim.' }

  await ensureMeetingsSchema()

  const existing = await prisma.meetings.findFirst({
    where: { id: meetingId, agency_id: owner.agencyId },
    select: { id: true, title: true, requested_by_id: true },
  })
  if (!existing) return { error: 'Toplantı bulunamadı.' }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.meetings.update({
        where: { id: existing.id },
        data: {
          status,
          rejection_reason:
            status === 'rejected' && rejectionReason ? rejectionReason.slice(0, 500) : null,
          updated_at: new Date(),
        },
      })

      if (status === 'rejected' && existing.requested_by_id) {
        await tx.notifications.create({
          data: {
            profile_id: existing.requested_by_id,
            type: notification_type.system,
            message: `Toplantı talebiniz uygun görülmedi: ${existing.title}${
              rejectionReason ? ` (${rejectionReason})` : ''
            }`,
          },
        })
      }
    })

    revalidateMeetingPaths()
    return { success: true }
  } catch {
    return { error: 'Toplantı durumu güncellenemedi.' }
  }
}

export async function deleteMeetingAction(
  meetingId: string
): Promise<{ success?: boolean; error?: string }> {
  const owner = await getAgencyOwner()
  if (!owner?.agencyId) return { error: 'Yetkisiz erişim.' }

  await ensureMeetingsSchema()

  const deleted = await prisma.meetings.deleteMany({
    where: { id: meetingId, agency_id: owner.agencyId },
  })
  if (deleted.count === 0) return { error: 'Toplantı bulunamadı.' }

  revalidateMeetingPaths()
  return { success: true }
}

// 4. Müşteri: Yalnızca Ajans Sahibinden Toplantı Talep Eder (Toplantı Oluşturamaz / Link Giremez)
export async function requestCustomerMeetingAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
): Promise<{ success?: boolean; error?: string }> {
  const user = await getAuthenticatedUser()
  if (!user || user.role !== 'customer' || !user.agencyId) {
    return { error: 'Bu işlem için aktif müşteri oturumu gereklidir.' }
  }

  const title = getFormString(formData, 'title')
  const meetingDate = getFormString(formData, 'meeting_date')
  const meetingTime = getFormString(formData, 'meeting_time')
  const durationRaw = parseInt(getFormString(formData, 'duration_minutes') || '30', 10)
  const platformRaw = getFormString(formData, 'platform') || 'google_meet'
  const requestNote = getFormString(formData, 'request_note')

  if (!title || title.length > 255) {
    return { error: 'Görüşme konusu zorunludur (en fazla 255 karakter).' }
  }

  const scheduledAt = parseScheduledDateTime(meetingDate, meetingTime)
  if (!scheduledAt) {
    return { error: 'Tercih edilen geçerli bir tarih ve saat seçilmelidir.' }
  }

  const durationMinutes = Number.isInteger(durationRaw) && durationRaw >= 15 && durationRaw <= 240 ? durationRaw : 30
  const platform: MeetingPlatform = VALID_PLATFORMS.includes(platformRaw as MeetingPlatform)
    ? (platformRaw as MeetingPlatform)
    : 'google_meet'

  await ensureMeetingsSchema()

  try {
    await prisma.$transaction(async (tx) => {
      await tx.meetings.create({
        data: {
          agency_id: user.agencyId!,
          brand_id: user.brandId,
          created_by_id: user.id,
          requested_by_id: user.id,
          title,
          platform,
          scheduled_at: scheduledAt,
          duration_minutes: durationMinutes,
          status: 'requested',
          planner_bucket: 'musteri_gorusmesi',
          request_note: requestNote ? requestNote.slice(0, 1000) : null,
        },
      })

      const owners = await tx.profiles.findMany({
        where: {
          agency_id: user.agencyId!,
          role: 'agency_owner',
          is_active: { not: false },
        },
        select: { id: true },
      })

      const brand = user.brandId
        ? await tx.brands.findUnique({ where: { id: user.brandId }, select: { name: true } })
        : null

      if (owners.length > 0) {
        const senderLabel = brand?.name || [user.firstName, user.lastName].filter(Boolean).join(' ') || 'Müşteri'
        const whenStr = formatDateTimeTr(scheduledAt)
        await tx.notifications.createMany({
          data: owners.map((o) => ({
            profile_id: o.id,
            type: notification_type.system,
            message: `${senderLabel} yeni toplantı talebi gönderdi (${whenStr}): ${title}`,
          })),
        })
      }
    })

    revalidateMeetingPaths()
    return { success: true }
  } catch {
    return { error: 'Toplantı talebi gönderilirken hata oluştu.' }
  }
}
