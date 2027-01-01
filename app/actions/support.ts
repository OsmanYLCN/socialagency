'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { getAuthenticatedUser, getSuperAdmin } from '@/lib/auth'
import { ensureSuperAdminSchema } from '@/lib/super-admin-db'
import { getFormString, isValidUuid } from '@/lib/validation'
import { checkRateLimit, formatRateLimitMessage } from '@/lib/rate-limit'
import { reportServerError } from '@/lib/monitoring'
import { notification_type } from '@prisma/client'

type ActionResult = {
  success?: boolean
  error?: string
  message?: string
  threadId?: string
  recipientCount?: number
}

const VALID_CATEGORIES = ['verification', 'account', 'technical', 'billing', 'general'] as const
const VALID_STATUSES = ['open', 'answered', 'resolved'] as const
const VALID_SCOPES = ['all', 'agency_owners', 'employees', 'customers', 'single_agency'] as const

function revalidateCommunicationPaths() {
  revalidatePath('/admin')
  revalidatePath('/admin/messages')
  revalidatePath('/admin/activity')
  revalidatePath('/agency')
  revalidatePath('/agency/messages')
}

// ============================================================================
// 1. AJANS SAHİBİ -> SÜPER ADMİN DESTEK TALEBİ OLUŞTURMA (pending + approved)
// ============================================================================

export async function createSupportThreadAction(
  prevState: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  void prevState
  const user = await getAuthenticatedUser()
  if (!user || user.role !== 'agency_owner' || !user.agencyId) {
    return { error: 'Bu işlem için ajans sahibi oturumu gereklidir.' }
  }

  const rl = await checkRateLimit({
    key: `support:create:${user.id}`,
    limit: 10,
    windowSeconds: 900,
  })
  if (!rl.allowed) {
    return { error: formatRateLimitMessage(rl.retryAfterSeconds) }
  }

  const subject = getFormString(formData, 'subject')
  const categoryRaw = getFormString(formData, 'category') || 'general'
  const body = getFormString(formData, 'body')

  if (!subject) return { error: 'Konu başlığı zorunludur.' }
  if (subject.length > 200) return { error: 'Konu başlığı en fazla 200 karakter olabilir.' }
  if (!body) return { error: 'Lütfen mesajınızı yazın.' }
  if (body.length > 4000) return { error: 'Mesaj en fazla 4000 karakter olabilir.' }

  const category = (VALID_CATEGORIES as readonly string[]).includes(categoryRaw)
    ? categoryRaw
    : 'general'

  await ensureSuperAdminSchema()

  try {
    const agency = await prisma.agencies.findUnique({
      where: { id: user.agencyId },
      select: { name: true },
    })

    const createdThread = await prisma.$transaction(async (tx) => {
      const thread = await tx.support_threads.create({
        data: {
          agency_id: user.agencyId!,
          created_by_id: user.id,
          subject,
          category,
          status: 'open',
          priority: category === 'verification' ? 'high' : 'normal',
          last_message_at: new Date(),
        },
      })

      await tx.support_messages.create({
        data: {
          thread_id: thread.id,
          sender_id: user.id,
          sender_role: 'agency_owner',
          body,
          is_read_by_agency: true,
          is_read_by_admin: false,
        },
      })

      return thread
    })

    // Tüm aktif Süper Admin'lere bildirim gönder
    const superAdmins = await prisma.profiles.findMany({
      where: { role: 'super_admin', is_active: { not: false } },
      select: { id: true },
    })
    if (superAdmins.length > 0) {
      await prisma.notifications.createMany({
        data: superAdmins.map((admin) => ({
          profile_id: admin.id,
          type: notification_type.system,
          message: `Yeni destek mesajı (${agency?.name ?? 'Ajans'}): "${subject}"`,
          is_read: false,
        })),
      })
    }

    revalidateCommunicationPaths()
    return {
      success: true,
      threadId: createdThread.id,
      message: 'Mesajınız platform yöneticisine iletildi.',
    }
  } catch (err) {
    await reportServerError(err, { source: 'support:createSupportThreadAction', userId: user.id })
    return { error: 'Destek talebi oluşturulurken bir hata oluştu.' }
  }
}

// ============================================================================
// 2. SÜPER ADMİN -> AJANS SAHİBİNE YENİ KONU / BİLGİ TALEBİ BAŞLATMA
// ============================================================================

export async function adminStartSupportThreadAction(
  prevState: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  void prevState
  const admin = await getSuperAdmin()
  if (!admin) return { error: 'Bu işlem için Süper Admin yetkisi gereklidir.' }

  const agencyId = getFormString(formData, 'agency_id')
  const subject = getFormString(formData, 'subject')
  const categoryRaw = getFormString(formData, 'category') || 'verification'
  const body = getFormString(formData, 'body')

  if (!isValidUuid(agencyId)) return { error: 'Lütfen geçerli bir ajans seçin.' }
  if (!subject) return { error: 'Konu başlığı zorunludur.' }
  if (subject.length > 200) return { error: 'Konu başlığı en fazla 200 karakter olabilir.' }
  if (!body) return { error: 'Mesaj içeriği zorunludur.' }
  if (body.length > 4000) return { error: 'Mesaj en fazla 4000 karakter olabilir.' }

  const category = (VALID_CATEGORIES as readonly string[]).includes(categoryRaw)
    ? categoryRaw
    : 'general'

  await ensureSuperAdminSchema()

  const agency = await prisma.agencies.findUnique({
    where: { id: agencyId },
    select: { id: true, name: true },
  })
  if (!agency) return { error: 'Ajans bulunamadı.' }

  try {
    const createdThread = await prisma.$transaction(async (tx) => {
      const thread = await tx.support_threads.create({
        data: {
          agency_id: agency.id,
          created_by_id: admin.id,
          subject,
          category,
          status: 'answered',
          priority: category === 'verification' ? 'high' : 'normal',
          last_message_at: new Date(),
        },
      })

      await tx.support_messages.create({
        data: {
          thread_id: thread.id,
          sender_id: admin.id,
          sender_role: 'super_admin',
          body,
          is_read_by_admin: true,
          is_read_by_agency: false,
        },
      })

      return thread
    })

    const owners = await prisma.profiles.findMany({
      where: { agency_id: agency.id, role: 'agency_owner', is_active: { not: false } },
      select: { id: true },
    })
    if (owners.length > 0) {
      await prisma.notifications.createMany({
        data: owners.map((owner) => ({
          profile_id: owner.id,
          type: notification_type.system,
          message: `Platform yöneticisinden yeni destek mesajı: "${subject}"`,
          is_read: false,
        })),
      })
    }

    const actorName =
      [admin.firstName, admin.lastName].filter(Boolean).join(' ') || admin.email || 'Süper Admin'
    await prisma.admin_audit_logs
      .create({
        data: {
          actor_id: admin.id,
          action_type: 'support_replied',
          target_type: 'support_thread',
          target_id: createdThread.id,
          target_label: agency.name,
          summary: `${actorName}, "${agency.name}" ajansına "${subject}" başlıklı destek mesajı gönderdi.`,
        },
      })
      .catch(() => {})

    revalidateCommunicationPaths()
    return {
      success: true,
      threadId: createdThread.id,
      message: `"${agency.name}" ajansına mesaj gönderildi.`,
    }
  } catch {
    return { error: 'Mesaj başlatılırken bir hata oluştu.' }
  }
}

// ============================================================================
// 3. MEVCUT KONUYA YANIT GÖNDERME (SÜPER ADMİN & AJANS SAHİBİ ORTAK)
// ============================================================================

export async function sendSupportMessageAction(
  threadId: string,
  body: string
): Promise<ActionResult> {
  const user = await getAuthenticatedUser()
  if (!user || (user.role !== 'super_admin' && user.role !== 'agency_owner')) {
    return { error: 'Bu işlem için yetkiniz bulunmamaktadır.' }
  }
  if (!isValidUuid(threadId)) return { error: 'Geçersiz konuşma kimliği.' }

  const trimmed = body.trim()
  if (!trimmed) return { error: 'Mesaj boş olamaz.' }
  if (trimmed.length > 4000) return { error: 'Mesaj en fazla 4000 karakter olabilir.' }

  const rl = await checkRateLimit({
    key: `support:reply:${user.id}`,
    limit: 30,
    windowSeconds: 300,
  })
  if (!rl.allowed) {
    return { error: formatRateLimitMessage(rl.retryAfterSeconds) }
  }

  await ensureSuperAdminSchema()

  const thread = await prisma.support_threads.findUnique({
    where: { id: threadId },
    include: { agencies: { select: { id: true, name: true } } },
  })
  if (!thread) return { error: 'Konuşma bulunamadı.' }

  if (user.role === 'agency_owner' && thread.agency_id !== user.agencyId) {
    return { error: 'Bu konuşmaya erişim yetkiniz yok.' }
  }

  const isAdmin = user.role === 'super_admin'

  try {
    await prisma.$transaction(async (tx) => {
      await tx.support_messages.create({
        data: {
          thread_id: thread.id,
          sender_id: user.id,
          sender_role: isAdmin ? 'super_admin' : 'agency_owner',
          body: trimmed,
          is_read_by_admin: isAdmin,
          is_read_by_agency: !isAdmin,
        },
      })

      await tx.support_threads.update({
        where: { id: thread.id },
        data: {
          status: isAdmin ? 'answered' : 'open',
          last_message_at: new Date(),
          updated_at: new Date(),
        },
      })
    })

    if (isAdmin) {
      const owners = await prisma.profiles.findMany({
        where: { agency_id: thread.agency_id, role: 'agency_owner', is_active: { not: false } },
        select: { id: true },
      })
      if (owners.length > 0) {
        await prisma.notifications.createMany({
          data: owners.map((o) => ({
            profile_id: o.id,
            type: notification_type.system,
            message: `Destek talebinize yanıt geldi: "${thread.subject}"`,
            is_read: false,
          })),
        })
      }
    } else {
      const superAdmins = await prisma.profiles.findMany({
        where: { role: 'super_admin', is_active: { not: false } },
        select: { id: true },
      })
      if (superAdmins.length > 0) {
        await prisma.notifications.createMany({
          data: superAdmins.map((a) => ({
            profile_id: a.id,
            type: notification_type.system,
            message: `${thread.agencies.name} destek talebine yeni yanıt yazdı: "${thread.subject}"`,
            is_read: false,
          })),
        })
      }
    }

    revalidateCommunicationPaths()
    return { success: true }
  } catch {
    return { error: 'Mesaj gönderilirken bir hata oluştu.' }
  }
}

export async function updateSupportThreadStatusAction(
  threadId: string,
  nextStatus: string
): Promise<ActionResult> {
  const admin = await getSuperAdmin()
  if (!admin) return { error: 'Bu işlem için Süper Admin yetkisi gereklidir.' }
  if (!isValidUuid(threadId)) return { error: 'Geçersiz konuşma kimliği.' }
  if (!(VALID_STATUSES as readonly string[]).includes(nextStatus)) {
    return { error: 'Geçersiz durum değeri.' }
  }

  await ensureSuperAdminSchema()

  const thread = await prisma.support_threads.findUnique({
    where: { id: threadId },
    include: { agencies: { select: { name: true } } },
  })
  if (!thread) return { error: 'Konuşma bulunamadı.' }

  try {
    await prisma.support_threads.update({
      where: { id: threadId },
      data: { status: nextStatus, updated_at: new Date() },
    })

    const statusLabel =
      nextStatus === 'resolved' ? 'Çözüldü' : nextStatus === 'answered' ? 'Yanıtlandı' : 'Açık'
    const actorName =
      [admin.firstName, admin.lastName].filter(Boolean).join(' ') || admin.email || 'Süper Admin'

    await prisma.admin_audit_logs
      .create({
        data: {
          actor_id: admin.id,
          action_type: 'support_status_changed',
          target_type: 'support_thread',
          target_id: thread.id,
          target_label: thread.agencies.name,
          summary: `${actorName}, "${thread.subject}" destek talebinin durumunu "${statusLabel}" olarak güncelledi.`,
        },
      })
      .catch(() => {})

    revalidateCommunicationPaths()
    return { success: true, message: `Talep durumu "${statusLabel}" olarak güncellendi.` }
  } catch {
    return { error: 'Talep durumu güncellenirken bir hata oluştu.' }
  }
}

export async function markSupportThreadReadAction(threadId: string): Promise<ActionResult> {
  const user = await getAuthenticatedUser()
  if (!user || (user.role !== 'super_admin' && user.role !== 'agency_owner')) {
    return { error: 'Yetkisiz işlem.' }
  }
  if (!isValidUuid(threadId)) return { error: 'Geçersiz konuşma kimliği.' }

  await ensureSuperAdminSchema()

  try {
    if (user.role === 'super_admin') {
      await prisma.support_messages.updateMany({
        where: { thread_id: threadId, is_read_by_admin: false },
        data: { is_read_by_admin: true },
      })
    } else if (user.agencyId) {
      const owns = await prisma.support_threads.findFirst({
        where: { id: threadId, agency_id: user.agencyId },
        select: { id: true },
      })
      if (!owns) return { error: 'Yetkisiz işlem.' }
      await prisma.support_messages.updateMany({
        where: { thread_id: threadId, is_read_by_agency: false },
        data: { is_read_by_agency: true },
      })
    }
    return { success: true }
  } catch {
    return { error: 'Okundu bilgisi güncellenemedi.' }
  }
}

// ============================================================================
// 4. TOPLU PLATFORM DUYURUSU & SİSTEM BİLDİRİMİ GÖNDERME
// ============================================================================

export async function sendPlatformAnnouncementAction(
  prevState: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  void prevState
  const admin = await getSuperAdmin()
  if (!admin) return { error: 'Bu işlem için Süper Admin yetkisi gereklidir.' }

  const title = getFormString(formData, 'title')
  const message = getFormString(formData, 'message')
  const targetScopeRaw = getFormString(formData, 'target_scope') || 'all'
  const targetAgencyIdRaw = getFormString(formData, 'target_agency_id')

  if (!title) return { error: 'Duyuru başlığı zorunludur.' }
  if (title.length > 200) return { error: 'Duyuru başlığı en fazla 200 karakter olabilir.' }
  if (!message) return { error: 'Duyuru metni zorunludur.' }
  if (message.length > 2000) return { error: 'Duyuru metni en fazla 2000 karakter olabilir.' }

  const targetScope = (VALID_SCOPES as readonly string[]).includes(targetScopeRaw)
    ? targetScopeRaw
    : 'all'

  let targetAgencyId: string | null = null
  if (targetScope === 'single_agency') {
    if (!isValidUuid(targetAgencyIdRaw)) {
      return { error: 'Hedef ajansı seçmeniz gerekiyor.' }
    }
    targetAgencyId = targetAgencyIdRaw
  }

  await ensureSuperAdminSchema()

  try {
    const whereProfile =
      targetScope === 'agency_owners'
        ? { role: 'agency_owner', is_active: { not: false } }
        : targetScope === 'employees'
        ? { role: 'employee', is_active: { not: false } }
        : targetScope === 'customers'
        ? { role: 'customer', is_active: { not: false } }
        : targetScope === 'single_agency' && targetAgencyId
        ? { agency_id: targetAgencyId, is_active: { not: false } }
        : { role: { not: 'super_admin' }, is_active: { not: false } }

    const recipients = await prisma.profiles.findMany({
      where: whereProfile,
      select: { id: true },
    })

    const notificationText = `📢 ${title}: ${message}`

    const createdAnnouncement = await prisma.$transaction(async (tx) => {
      const ann = await tx.platform_announcements.create({
        data: {
          created_by_id: admin.id,
          title,
          message,
          target_scope: targetScope,
          target_agency_id: targetAgencyId,
          recipient_count: recipients.length,
        },
      })

      if (recipients.length > 0) {
        const CHUNK = 200
        for (let i = 0; i < recipients.length; i += CHUNK) {
          const chunk = recipients.slice(i, i + CHUNK)
          await tx.notifications.createMany({
            data: chunk.map((r) => ({
              profile_id: r.id,
              type: notification_type.system,
              message: notificationText,
              is_read: false,
            })),
          })
        }
      }

      return ann
    })

    const scopeLabels: Record<string, string> = {
      all: 'Tüm Kullanıcılar',
      agency_owners: 'Ajans Sahipleri',
      employees: 'Çalışanlar',
      customers: 'Müşteriler',
      single_agency: 'Seçili Ajans',
    }
    const actorName =
      [admin.firstName, admin.lastName].filter(Boolean).join(' ') || admin.email || 'Süper Admin'

    await prisma.admin_audit_logs
      .create({
        data: {
          actor_id: admin.id,
          action_type: 'announcement_sent',
          target_type: 'announcement',
          target_id: createdAnnouncement.id,
          target_label: scopeLabels[targetScope] ?? targetScope,
          summary: `${actorName}, "${title}" duyurusunu ${recipients.length} kullanıcıya (${scopeLabels[targetScope] ?? targetScope}) gönderdi.`,
          metadata: { recipientCount: recipients.length, targetScope, targetAgencyId },
        },
      })
      .catch(() => {})

    revalidateCommunicationPaths()
    return {
      success: true,
      recipientCount: recipients.length,
      message: `Duyuru ${recipients.length} kullanıcıya başarıyla iletildi.`,
    }
  } catch {
    return { error: 'Duyuru gönderilirken bir hata oluştu.' }
  }
}
