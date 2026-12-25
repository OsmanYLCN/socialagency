'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { getSuperAdmin } from '@/lib/auth'
import { ensureSuperAdminSchema } from '@/lib/super-admin-db'
import { getServiceClient } from '@/lib/supabase/server'
import {
  getFormString,
  isValidUuid,
  validateEmail,
  validatePassword,
} from '@/lib/validation'
import { agency_status, notification_type, Prisma } from '@prisma/client'

type ActionResult = { success?: boolean; error?: string; message?: string }

function getAdminDisplayName(admin: {
  firstName: string | null
  lastName: string | null
  email: string | null
}): string {
  return [admin.firstName, admin.lastName].filter(Boolean).join(' ') || admin.email || 'Süper Admin'
}

function revalidateAdminPaths() {
  revalidatePath('/admin')
  revalidatePath('/admin/agencies')
  revalidatePath('/admin/users')
  revalidatePath('/admin/activity')
  revalidatePath('/admin/messages')
  revalidatePath('/agency')
  revalidatePath('/agency/organization')
}

async function logAdminAudit(params: {
  actorId: string
  actionType: string
  targetType: string
  targetId?: string | null
  targetLabel: string
  summary: string
  metadata?: Prisma.InputJsonValue
}) {
  try {
    await prisma.admin_audit_logs.create({
      data: {
        actor_id: params.actorId,
        action_type: params.actionType,
        target_type: params.targetType,
        target_id: params.targetId ?? null,
        target_label: params.targetLabel.slice(0, 255),
        summary: params.summary,
        metadata: params.metadata ?? {},
      },
    })
  } catch {
    // Denetim kaydı hatası ana aksiyonu engellememeli
  }
}

async function notifyAgencyOwners(agencyId: string, message: string) {
  try {
    const owners = await prisma.profiles.findMany({
      where: { agency_id: agencyId, role: 'agency_owner', is_active: { not: false } },
      select: { id: true },
    })
    if (owners.length > 0) {
      await prisma.notifications.createMany({
        data: owners.map((o) => ({
          profile_id: o.id,
          type: notification_type.system,
          message,
          is_read: false,
        })),
      })
    }
  } catch {
    // Bildirim hatasını sessizce geç
  }
}

// ============================================================================
// 1. AJANS ONAY, RED, ASKIYA ALMA & MAVİ TİK YÖNETİMİ
// ============================================================================

export async function approveAgencyAction(
  agencyId: string,
  grantBadge = true
): Promise<ActionResult> {
  const admin = await getSuperAdmin()
  if (!admin) return { error: 'Bu işlem için Süper Admin yetkisi gereklidir.' }
  if (!isValidUuid(agencyId)) return { error: 'Geçersiz ajans kimliği.' }

  await ensureSuperAdminSchema()

  const agency = await prisma.agencies.findUnique({
    where: { id: agencyId },
    select: { id: true, name: true, status: true },
  })
  if (!agency) return { error: 'Ajans bulunamadı.' }

  try {
    await prisma.agencies.update({
      where: { id: agencyId },
      data: {
        status: agency_status.approved,
        is_verified: grantBadge,
        verified_at: grantBadge ? new Date() : null,
        reviewed_by: admin.id,
        rejection_reason: null,
      },
    })

    const actorName = getAdminDisplayName(admin)
    await logAdminAudit({
      actorId: admin.id,
      actionType: 'agency_approved',
      targetType: 'agency',
      targetId: agency.id,
      targetLabel: agency.name,
      summary: grantBadge
        ? `${actorName}, "${agency.name}" ajansını onayladı ve Mavi Tik rozetini tanımladı.`
        : `${actorName}, "${agency.name}" ajansını onayladı.`,
      metadata: { previousStatus: agency.status, grantBadge },
    })

    await notifyAgencyOwners(
      agency.id,
      grantBadge
        ? `Tebrikler! "${agency.name}" ajansınız onaylandı ve Mavi Tik rozetiniz tanımlandı. Tüm modüller artık kullanıma açık.`
        : `Tebrikler! "${agency.name}" ajansınız onaylandı. Tüm modüller artık kullanıma açık.`
    )

    revalidateAdminPaths()
    return {
      success: true,
      message: grantBadge
        ? `"${agency.name}" onaylandı ve Mavi Tik tanımlandı.`
        : `"${agency.name}" onaylandı.`,
    }
  } catch {
    return { error: 'Ajans onaylanırken bir hata oluştu.' }
  }
}

export async function rejectAgencyAction(
  agencyId: string,
  reason: string
): Promise<ActionResult> {
  const admin = await getSuperAdmin()
  if (!admin) return { error: 'Bu işlem için Süper Admin yetkisi gereklidir.' }
  if (!isValidUuid(agencyId)) return { error: 'Geçersiz ajans kimliği.' }

  const trimmedReason = reason.trim()
  if (!trimmedReason) return { error: 'Lütfen red gerekçesini yazın.' }
  if (trimmedReason.length > 500) {
    return { error: 'Red gerekçesi en fazla 500 karakter olabilir.' }
  }

  await ensureSuperAdminSchema()

  const agency = await prisma.agencies.findUnique({
    where: { id: agencyId },
    select: { id: true, name: true, status: true },
  })
  if (!agency) return { error: 'Ajans bulunamadı.' }

  try {
    await prisma.agencies.update({
      where: { id: agencyId },
      data: {
        status: agency_status.rejected,
        is_verified: false,
        verified_at: null,
        reviewed_by: admin.id,
        rejection_reason: trimmedReason,
      },
    })

    const actorName = getAdminDisplayName(admin)
    await logAdminAudit({
      actorId: admin.id,
      actionType: 'agency_rejected',
      targetType: 'agency',
      targetId: agency.id,
      targetLabel: agency.name,
      summary: `${actorName}, "${agency.name}" başvurusunu reddetti. Gerekçe: ${trimmedReason}`,
      metadata: { previousStatus: agency.status, reason: trimmedReason },
    })

    revalidateAdminPaths()
    return { success: true, message: `"${agency.name}" başvurusu reddedildi.` }
  } catch {
    return { error: 'Ajans reddedilirken bir hata oluştu.' }
  }
}

export async function suspendAgencyAction(
  agencyId: string,
  reason = ''
): Promise<ActionResult> {
  const admin = await getSuperAdmin()
  if (!admin) return { error: 'Bu işlem için Süper Admin yetkisi gereklidir.' }
  if (!isValidUuid(agencyId)) return { error: 'Geçersiz ajans kimliği.' }

  const trimmedReason = reason.trim().slice(0, 500)
  await ensureSuperAdminSchema()

  const agency = await prisma.agencies.findUnique({
    where: { id: agencyId },
    select: { id: true, name: true, status: true },
  })
  if (!agency) return { error: 'Ajans bulunamadı.' }

  try {
    await prisma.agencies.update({
      where: { id: agencyId },
      data: {
        status: agency_status.suspended,
        reviewed_by: admin.id,
        ...(trimmedReason ? { rejection_reason: trimmedReason } : {}),
      },
    })

    const actorName = getAdminDisplayName(admin)
    await logAdminAudit({
      actorId: admin.id,
      actionType: 'agency_suspended',
      targetType: 'agency',
      targetId: agency.id,
      targetLabel: agency.name,
      summary: trimmedReason
        ? `${actorName}, "${agency.name}" ajansını askıya aldı. Not: ${trimmedReason}`
        : `${actorName}, "${agency.name}" ajansını geçici olarak askıya aldı.`,
      metadata: { previousStatus: agency.status, reason: trimmedReason || null },
    })

    revalidateAdminPaths()
    return { success: true, message: `"${agency.name}" askıya alındı.` }
  } catch {
    return { error: 'Ajans askıya alınırken bir hata oluştu.' }
  }
}

export async function reactivateAgencyAction(agencyId: string): Promise<ActionResult> {
  const admin = await getSuperAdmin()
  if (!admin) return { error: 'Bu işlem için Süper Admin yetkisi gereklidir.' }
  if (!isValidUuid(agencyId)) return { error: 'Geçersiz ajans kimliği.' }

  await ensureSuperAdminSchema()

  const agency = await prisma.agencies.findUnique({
    where: { id: agencyId },
    select: { id: true, name: true, status: true, verified_at: true },
  })
  if (!agency) return { error: 'Ajans bulunamadı.' }

  try {
    await prisma.agencies.update({
      where: { id: agencyId },
      data: {
        status: agency_status.approved,
        is_verified: true,
        verified_at: agency.verified_at ?? new Date(),
        reviewed_by: admin.id,
        rejection_reason: null,
      },
    })

    const actorName = getAdminDisplayName(admin)
    await logAdminAudit({
      actorId: admin.id,
      actionType: 'agency_reactivated',
      targetType: 'agency',
      targetId: agency.id,
      targetLabel: agency.name,
      summary: `${actorName}, "${agency.name}" ajansını yeniden aktifleştirdi ve Mavi Tik doğrulamasını açtı.`,
      metadata: { previousStatus: agency.status },
    })

    await notifyAgencyOwners(
      agency.id,
      `"${agency.name}" ajans hesabınız platform yönetimi tarafından yeniden aktifleştirildi.`
    )

    revalidateAdminPaths()
    return { success: true, message: `"${agency.name}" yeniden aktifleştirildi.` }
  } catch {
    return { error: 'Ajans aktifleştirilirken bir hata oluştu.' }
  }
}

export async function toggleAgencyVerificationBadgeAction(
  agencyId: string,
  nextVerified: boolean
): Promise<ActionResult> {
  const admin = await getSuperAdmin()
  if (!admin) return { error: 'Bu işlem için Süper Admin yetkisi gereklidir.' }
  if (!isValidUuid(agencyId)) return { error: 'Geçersiz ajans kimliği.' }

  await ensureSuperAdminSchema()

  const agency = await prisma.agencies.findUnique({
    where: { id: agencyId },
    select: { id: true, name: true, status: true },
  })
  if (!agency) return { error: 'Ajans bulunamadı.' }
  if (agency.status !== agency_status.approved) {
    return { error: 'Mavi Tik rozeti yalnızca onaylı ajanslarda değiştirilebilir.' }
  }

  try {
    await prisma.agencies.update({
      where: { id: agencyId },
      data: {
        is_verified: nextVerified,
        verified_at: nextVerified ? new Date() : null,
        reviewed_by: admin.id,
      },
    })

    const actorName = getAdminDisplayName(admin)
    await logAdminAudit({
      actorId: admin.id,
      actionType: 'agency_badge_toggled',
      targetType: 'agency',
      targetId: agency.id,
      targetLabel: agency.name,
      summary: nextVerified
        ? `${actorName}, "${agency.name}" ajansına Mavi Tik rozeti verdi.`
        : `${actorName}, "${agency.name}" ajansının Mavi Tik rozetini kaldırdı.`,
      metadata: { isVerified: nextVerified },
    })

    if (nextVerified) {
      await notifyAgencyOwners(
        agency.id,
        `"${agency.name}" ajansınıza Doğrulanmış Ajans (Mavi Tik) rozeti tanımlandı.`
      )
    }

    revalidateAdminPaths()
    return {
      success: true,
      message: nextVerified
        ? `"${agency.name}" için Mavi Tik rozeti aktif edildi.`
        : `"${agency.name}" için Mavi Tik rozeti kaldırıldı.`,
    }
  } catch {
    return { error: 'Mavi Tik durumu güncellenirken bir hata oluştu.' }
  }
}

export async function updateAgencyAdminNotesAction(
  agencyId: string,
  notes: string
): Promise<ActionResult> {
  const admin = await getSuperAdmin()
  if (!admin) return { error: 'Bu işlem için Süper Admin yetkisi gereklidir.' }
  if (!isValidUuid(agencyId)) return { error: 'Geçersiz ajans kimliği.' }

  const trimmed = notes.trim()
  if (trimmed.length > 2000) {
    return { error: 'Yönetici notu en fazla 2000 karakter olabilir.' }
  }

  await ensureSuperAdminSchema()

  const agency = await prisma.agencies.findUnique({
    where: { id: agencyId },
    select: { id: true, name: true },
  })
  if (!agency) return { error: 'Ajans bulunamadı.' }

  try {
    await prisma.agencies.update({
      where: { id: agencyId },
      data: { admin_notes: trimmed || null },
    })

    const actorName = getAdminDisplayName(admin)
    await logAdminAudit({
      actorId: admin.id,
      actionType: 'agency_note_updated',
      targetType: 'agency',
      targetId: agency.id,
      targetLabel: agency.name,
      summary: `${actorName}, "${agency.name}" ajansı için iç yönetici notunu güncelledi.`,
    })

    revalidateAdminPaths()
    return { success: true, message: 'Yönetici notu kaydedildi.' }
  } catch {
    return { error: 'Not kaydedilirken bir hata oluştu.' }
  }
}

// ============================================================================
// 2. KULLANICI YÖNETİMİ & YENİ SÜPER ADMİN TANIMLAMA
// ============================================================================

export async function toggleUserActiveStatusAction(
  profileId: string,
  nextActive: boolean
): Promise<ActionResult> {
  const admin = await getSuperAdmin()
  if (!admin) return { error: 'Bu işlem için Süper Admin yetkisi gereklidir.' }
  if (!isValidUuid(profileId)) return { error: 'Geçersiz kullanıcı kimliği.' }
  if (profileId === admin.id) {
    return { error: 'Kendi Süper Admin hesabınızı pasife alamazsınız.' }
  }

  await ensureSuperAdminSchema()

  const target = await prisma.profiles.findUnique({
    where: { id: profileId },
    select: {
      id: true,
      first_name: true,
      last_name: true,
      role: true,
      users: { select: { email: true } },
    },
  })
  if (!target) return { error: 'Kullanıcı bulunamadı.' }

  const targetLabel =
    [target.first_name, target.last_name].filter(Boolean).join(' ') ||
    target.users?.email ||
    'Kullanıcı'

  try {
    await prisma.profiles.update({
      where: { id: profileId },
      data: { is_active: nextActive },
    })

    const actorName = getAdminDisplayName(admin)
    await logAdminAudit({
      actorId: admin.id,
      actionType: 'user_status_toggled',
      targetType: 'user',
      targetId: target.id,
      targetLabel,
      summary: nextActive
        ? `${actorName}, "${targetLabel}" kullanıcısını tekrar aktifleştirdi.`
        : `${actorName}, "${targetLabel}" kullanıcısının erişimini pasife aldı.`,
      metadata: { role: target.role, isActive: nextActive },
    })

    revalidateAdminPaths()
    return {
      success: true,
      message: nextActive
        ? `${targetLabel} hesabı aktifleştirildi.`
        : `${targetLabel} hesabı pasife alındı.`,
    }
  } catch {
    return { error: 'Kullanıcı durumu güncellenirken bir hata oluştu.' }
  }
}

export async function adminResetUserPasswordAction(
  prevState: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  void prevState
  const admin = await getSuperAdmin()
  if (!admin) return { error: 'Bu işlem için Süper Admin yetkisi gereklidir.' }

  const profileId = getFormString(formData, 'profile_id')
  const newPassword = getFormString(formData, 'new_password')

  if (!isValidUuid(profileId)) return { error: 'Geçersiz kullanıcı kimliği.' }
  const passErr = validatePassword(newPassword)
  if (passErr) return { error: passErr }

  await ensureSuperAdminSchema()

  const target = await prisma.profiles.findUnique({
    where: { id: profileId },
    select: {
      id: true,
      role: true,
      first_name: true,
      last_name: true,
      users: { select: { email: true } },
    },
  })
  if (!target) return { error: 'Kullanıcı bulunamadı.' }
  if (target.role === 'super_admin' && target.id !== admin.id) {
    return { error: 'Başka bir Süper Admin hesabının şifresi buradan sıfırlanamaz.' }
  }

  try {
    const serviceClient = getServiceClient()
    const { error } = await serviceClient.auth.admin.updateUserById(profileId, {
      password: newPassword,
    })
    if (error) {
      return { error: `Şifre sıfırlanamadı: ${error.message}` }
    }

    const targetLabel =
      [target.first_name, target.last_name].filter(Boolean).join(' ') ||
      target.users?.email ||
      'Kullanıcı'
    const actorName = getAdminDisplayName(admin)

    await logAdminAudit({
      actorId: admin.id,
      actionType: 'user_password_reset',
      targetType: 'user',
      targetId: target.id,
      targetLabel,
      summary: `${actorName}, "${targetLabel}" kullanıcısı için yeni geçici şifre tanımladı.`,
      metadata: { role: target.role },
    })

    revalidateAdminPaths()
    return { success: true, message: 'Kullanıcı şifresi başarıyla güncellendi.' }
  } catch {
    return { error: 'Şifre sıfırlanırken bir hata oluştu.' }
  }
}

export async function createSuperAdminAction(
  prevState: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  void prevState
  const admin = await getSuperAdmin()
  if (!admin) return { error: 'Bu işlem için Süper Admin yetkisi gereklidir.' }

  const firstName = getFormString(formData, 'first_name')
  const lastName = getFormString(formData, 'last_name')
  const email = getFormString(formData, 'email').toLowerCase()
  const password = getFormString(formData, 'password')

  if (!firstName || !lastName) return { error: 'Ad ve soyad zorunludur.' }
  if (firstName.length > 100 || lastName.length > 100) {
    return { error: 'Ad veya soyad en fazla 100 karakter olabilir.' }
  }

  const emailErr = validateEmail(email)
  if (emailErr) return { error: emailErr }
  const passErr = validatePassword(password)
  if (passErr) return { error: passErr }

  await ensureSuperAdminSchema()

  const serviceClient = getServiceClient()
  const fullName = `${firstName} ${lastName}`.trim()

  const { data: createdAuth, error: authErr } = await serviceClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName, first_name: firstName, last_name: lastName },
  })

  if (authErr || !createdAuth.user) {
    const msg = authErr?.message ?? 'Hesap oluşturulamadı.'
    if (msg.includes('already registered') || msg.includes('already exists')) {
      return { error: 'Bu e-posta adresi sistemde zaten kayıtlı.' }
    }
    return { error: `Yönetici hesabı oluşturulamadı: ${msg}` }
  }

  try {
    await prisma.profiles.create({
      data: {
        id: createdAuth.user.id,
        role: 'super_admin',
        first_name: firstName,
        last_name: lastName,
        agency_id: null,
        brand_id: null,
        is_active: true,
      },
    })

    const actorName = getAdminDisplayName(admin)
    await logAdminAudit({
      actorId: admin.id,
      actionType: 'super_admin_created',
      targetType: 'user',
      targetId: createdAuth.user.id,
      targetLabel: fullName,
      summary: `${actorName}, "${fullName}" (${email}) için yeni Süper Admin hesabı oluşturdu.`,
    })

    revalidateAdminPaths()
    return { success: true, message: `"${fullName}" Süper Admin olarak eklendi.` }
  } catch {
    const { error: rollbackErr } = await serviceClient.auth.admin.deleteUser(createdAuth.user.id)
    if (rollbackErr) {
      console.error('createSuperAdminAction auth rollback failed:', rollbackErr.message)
    }
    return { error: 'Süper Admin profili kaydedilirken hata oluştu.' }
  }
}
