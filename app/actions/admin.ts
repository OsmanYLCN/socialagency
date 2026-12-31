'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { getSuperAdmin } from '@/lib/auth'
import { ensureSuperAdminSchema } from '@/lib/super-admin-db'
import { getServiceClient } from '@/lib/supabase/server'
import {
  getFormString,
  isValidUuid,
  normalizeHttpUrl,
  normalizeTurkishPhone,
  sanitizeInstagramHandle,
  validateDate,
  validateEmail,
  validateHttpUrl,
  validatePassword,
  validateTurkishPhone,
} from '@/lib/validation'
import { PLAN_TIER_META, type AgencyPlanTier } from '@/lib/platform-settings'
import { agency_status, notification_type, Prisma, work_model_type } from '@prisma/client'

type ActionResult = { success?: boolean; error?: string; message?: string; agencyId?: string }

function getAdminDisplayName(admin: {
  firstName: string | null
  lastName: string | null
  email: string | null
}): string {
  return [admin.firstName, admin.lastName].filter(Boolean).join(' ') || admin.email || 'Süper Admin'
}

function revalidateAdminPaths(agencyId?: string) {
  revalidatePath('/admin')
  revalidatePath('/admin/agencies')
  if (agencyId) {
    revalidatePath(`/admin/agencies/${agencyId}`)
  }
  revalidatePath('/admin/users')
  revalidatePath('/admin/operations')
  revalidatePath('/admin/platform')
  revalidatePath('/admin/activity')
  revalidatePath('/admin/messages')
  revalidatePath('/agency')
  revalidatePath('/agency/organization')
  revalidatePath('/register')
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
    await Promise.all([
      logAdminAudit({
        actorId: admin.id,
        actionType: 'agency_approved',
        targetType: 'agency',
        targetId: agency.id,
        targetLabel: agency.name,
        summary: grantBadge
          ? `${actorName}, "${agency.name}" ajansını onayladı ve Mavi Tik rozetini tanımladı.`
          : `${actorName}, "${agency.name}" ajansını onayladı.`,
        metadata: { previousStatus: agency.status, grantBadge },
      }),
      notifyAgencyOwners(
        agency.id,
        grantBadge
          ? `Tebrikler! "${agency.name}" ajansınız onaylandı ve Mavi Tik rozetiniz tanımlandı. Tüm modüller artık kullanıma açık.`
          : `Tebrikler! "${agency.name}" ajansınız onaylandı. Tüm modüller artık kullanıma açık.`
      ),
    ])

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

// ============================================================================
// 3. TAM AJANS YÖNETİMİ (MANUEL OLUŞTURMA, DÜZENLEME, PAKET/KOTA, KALICI SİLME)
// ============================================================================

const VALID_PLAN_TIERS: AgencyPlanTier[] = ['trial', 'starter', 'pro', 'enterprise']

function parseOptionalQuota(raw: string): number | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const num = parseInt(trimmed, 10)
  if (!Number.isFinite(num) || num <= 0) return null
  return Math.min(num, 100000)
}

export async function adminCreateAgencyAction(
  prevState: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  void prevState
  const admin = await getSuperAdmin()
  if (!admin) return { error: 'Bu işlem için Süper Admin yetkisi gereklidir.' }

  const agencyName = getFormString(formData, 'agency_name')
  const ownerFullName = getFormString(formData, 'owner_name')
  const email = getFormString(formData, 'email').toLowerCase()
  const password = getFormString(formData, 'password')
  const rawPhone = getFormString(formData, 'phone')
  const phone = rawPhone ? normalizeTurkishPhone(rawPhone) : ''
  const sector = getFormString(formData, 'sector').slice(0, 100)
  const rawWebsite = getFormString(formData, 'website')
  const address = getFormString(formData, 'address').slice(0, 500)
  const planTierRaw = getFormString(formData, 'plan_tier') || 'starter'
  const approveNow = getFormString(formData, 'approve_now') === 'true'

  if (!agencyName || !ownerFullName) {
    return { error: 'Ajans adı ve yetkili ad soyad zorunludur.' }
  }
  if (agencyName.length > 255 || ownerFullName.length > 200) {
    return { error: 'Ajans adı veya yetkili adı çok uzun.' }
  }

  const emailErr = validateEmail(email)
  if (emailErr) return { error: emailErr }
  const passErr = validatePassword(password)
  if (passErr) return { error: passErr }
  const phoneErr = validateTurkishPhone(phone)
  if (phoneErr) return { error: phoneErr }
  const websiteErr = validateHttpUrl(rawWebsite, 'Web sitesi', true)
  if (websiteErr) return { error: websiteErr }
  const website = normalizeHttpUrl(rawWebsite, true)

  const planTier: AgencyPlanTier = VALID_PLAN_TIERS.includes(planTierRaw as AgencyPlanTier)
    ? (planTierRaw as AgencyPlanTier)
    : 'starter'
  const planDefaults = PLAN_TIER_META[planTier]

  const nameParts = ownerFullName.trim().split(/\s+/).filter(Boolean)
  const firstName = nameParts[0] ?? ownerFullName
  const lastName = nameParts.slice(1).join(' ') || ''

  await ensureSuperAdminSchema()

  const serviceClient = getServiceClient()
  const { data: createdAuth, error: authErr } = await serviceClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      full_name: ownerFullName,
      first_name: firstName,
      last_name: lastName,
      phone: phone || null,
    },
  })

  if (authErr || !createdAuth.user) {
    const msg = authErr?.message ?? 'Yetkili kullanıcı oluşturulamadı.'
    if (msg.includes('already registered') || msg.includes('already exists')) {
      return { error: 'Bu e-posta adresi sistemde zaten kayıtlı.' }
    }
    return { error: msg }
  }

  const socialMedia: Record<string, string> = {}
  if (website) socialMedia.website = website
  if (sector) socialMedia.sector = sector

  try {
    const createdAgency = await prisma.$transaction(async (tx) => {
      const agency = await tx.agencies.create({
        data: {
          name: agencyName,
          contact_email: email,
          contact_phone: phone || null,
          address: address || null,
          social_media: socialMedia,
          status: approveNow ? agency_status.approved : agency_status.pending,
          is_verified: approveNow,
          verified_at: approveNow ? new Date() : null,
          reviewed_by: approveNow ? admin.id : null,
          plan_tier: planTier,
          max_brands: planDefaults.defaultMaxBrands,
          max_employees: planDefaults.defaultMaxEmployees,
          max_storage_gb: planDefaults.defaultMaxStorageGb,
        },
      })

      await tx.profiles.create({
        data: {
          id: createdAuth.user.id,
          agency_id: agency.id,
          role: 'agency_owner',
          first_name: firstName,
          last_name: lastName,
          is_active: true,
        },
      })

      return agency
    })

    const actorName = getAdminDisplayName(admin)
    await logAdminAudit({
      actorId: admin.id,
      actionType: 'agency_created',
      targetType: 'agency',
      targetId: createdAgency.id,
      targetLabel: agencyName,
      summary: approveNow
        ? `${actorName}, "${agencyName}" ajansını (${email}) manuel olarak oluşturdu ve Mavi Tik ile onayladı.`
        : `${actorName}, "${agencyName}" ajansını (${email}) manuel olarak oluşturdu.`,
      metadata: { planTier, approveNow },
    })

    revalidateAdminPaths(createdAgency.id)
    return {
      success: true,
      agencyId: createdAgency.id,
      message: `"${agencyName}" ajansı ve yetkili hesabı başarıyla oluşturuldu.`,
    }
  } catch {
    const { error: rollbackErr } = await serviceClient.auth.admin.deleteUser(createdAuth.user.id)
    if (rollbackErr) {
      console.error('adminCreateAgencyAction auth rollback failed:', rollbackErr.message)
    }
    return { error: 'Ajans oluşturulurken veritabanı hatası oluştu.' }
  }
}

export async function adminUpdateAgencyAction(
  prevState: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  void prevState
  const admin = await getSuperAdmin()
  if (!admin) return { error: 'Bu işlem için Süper Admin yetkisi gereklidir.' }

  const agencyId = getFormString(formData, 'agency_id')
  const name = getFormString(formData, 'name')
  const contactEmail = getFormString(formData, 'contact_email')
  const contactPhone = getFormString(formData, 'contact_phone')
  const establishedYearStr = getFormString(formData, 'established_year')
  const employeeCountStr = getFormString(formData, 'employee_count')
  const workModelStr = getFormString(formData, 'work_model')
  const address = getFormString(formData, 'address')
  const website = getFormString(formData, 'website')
  const instagram = getFormString(formData, 'instagram')
  const linkedin = getFormString(formData, 'linkedin')
  const sector = getFormString(formData, 'sector')
  const taxOffice = getFormString(formData, 'tax_office')
  const taxId = getFormString(formData, 'tax_id')
  const description = getFormString(formData, 'description')

  if (!isValidUuid(agencyId)) return { error: 'Geçersiz ajans kimliği.' }
  if (!name) return { error: 'Ajans adı zorunludur.' }
  if (name.length > 255) return { error: 'Ajans adı çok uzun.' }
  if (contactPhone.length > 30) return { error: 'Telefon numarası en fazla 30 karakter olabilir.' }
  if (address.length > 500) return { error: 'Adres en fazla 500 karakter olabilir.' }
  if (sector.length > 100) return { error: 'Sektör en fazla 100 karakter olabilir.' }
  if (taxOffice.length > 100) return { error: 'Vergi dairesi en fazla 100 karakter olabilir.' }
  if (taxId.length > 50) return { error: 'Vergi no en fazla 50 karakter olabilir.' }
  if (description.length > 2000) return { error: 'Açıklama en fazla 2000 karakter olabilir.' }

  const emailErr = validateEmail(contactEmail)
  if (emailErr) return { error: emailErr }
  const websiteErr = validateHttpUrl(website, 'Web sitesi', true)
  if (websiteErr) return { error: websiteErr }
  const linkedinErr = validateHttpUrl(linkedin, 'LinkedIn', true)
  if (linkedinErr) return { error: linkedinErr }

  let establishedYear: number | null = null
  if (establishedYearStr) {
    const y = parseInt(establishedYearStr, 10)
    const curYear = new Date().getFullYear()
    if (isNaN(y) || y < 1950 || y > curYear + 1) {
      return { error: `Kuruluş yılı 1950 ile ${curYear} arasında olmalıdır.` }
    }
    establishedYear = y
  }

  let employeeCount: number | null = null
  if (employeeCountStr) {
    const c = parseInt(employeeCountStr, 10)
    if (isNaN(c) || c < 1 || c > 10000) {
      return { error: 'Ekip büyüklüğü 1 ile 10.000 arasında olmalıdır.' }
    }
    employeeCount = c
  }

  const validWorkModels = Object.values(work_model_type) as string[]
  const workModel: work_model_type | null =
    workModelStr && validWorkModels.includes(workModelStr)
      ? (workModelStr as work_model_type)
      : null

  await ensureSuperAdminSchema()

  const currentAgency = await prisma.agencies.findUnique({
    where: { id: agencyId },
    select: { id: true, name: true, social_media: true },
  })
  if (!currentAgency) return { error: 'Ajans bulunamadı.' }

  const existingSocial =
    currentAgency.social_media &&
    typeof currentAgency.social_media === 'object' &&
    !Array.isArray(currentAgency.social_media)
      ? (currentAgency.social_media as Record<string, unknown>)
      : {}

  try {
    await prisma.agencies.update({
      where: { id: agencyId },
      data: {
        name,
        contact_email: contactEmail,
        contact_phone: contactPhone || null,
        established_year: establishedYear,
        employee_count: employeeCount,
        work_model: workModel,
        address: address || null,
        social_media: {
          ...existingSocial,
          website: normalizeHttpUrl(website, true) || null,
          instagram: sanitizeInstagramHandle(instagram) || null,
          linkedin: normalizeHttpUrl(linkedin, true) || null,
          sector: sector || null,
          tax_office: taxOffice || null,
          tax_id: taxId || null,
          description: description || null,
        },
      },
    })

    const actorName = getAdminDisplayName(admin)
    await logAdminAudit({
      actorId: admin.id,
      actionType: 'agency_updated',
      targetType: 'agency',
      targetId: agencyId,
      targetLabel: name,
      summary: `${actorName}, "${name}" ajansının kurumsal bilgilerini güncelledi.`,
    })

    revalidateAdminPaths(agencyId)
    return { success: true, message: 'Ajans bilgileri başarıyla güncellendi.' }
  } catch {
    return { error: 'Ajans bilgileri güncellenirken bir hata oluştu.' }
  }
}

export async function adminUpdateAgencyPlanAction(
  prevState: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  void prevState
  const admin = await getSuperAdmin()
  if (!admin) return { error: 'Bu işlem için Süper Admin yetkisi gereklidir.' }

  const agencyId = getFormString(formData, 'agency_id')
  const planTierRaw = getFormString(formData, 'plan_tier') || 'trial'
  const planExpiresAtStr = getFormString(formData, 'plan_expires_at')
  const maxBrandsRaw = getFormString(formData, 'max_brands')
  const maxEmployeesRaw = getFormString(formData, 'max_employees')
  const maxStorageGbRaw = getFormString(formData, 'max_storage_gb')

  if (!isValidUuid(agencyId)) return { error: 'Geçersiz ajans kimliği.' }
  const planTier: AgencyPlanTier = VALID_PLAN_TIERS.includes(planTierRaw as AgencyPlanTier)
    ? (planTierRaw as AgencyPlanTier)
    : 'trial'

  let planExpiresAt: Date | null = null
  if (planExpiresAtStr) {
    const dateErr = validateDate(planExpiresAtStr)
    if (dateErr) return { error: dateErr }
    planExpiresAt = new Date(`${planExpiresAtStr}T23:59:59+03:00`)
  }

  const maxBrands = parseOptionalQuota(maxBrandsRaw)
  const maxEmployees = parseOptionalQuota(maxEmployeesRaw)
  const maxStorageGb = parseOptionalQuota(maxStorageGbRaw)

  await ensureSuperAdminSchema()

  const agency = await prisma.agencies.findUnique({
    where: { id: agencyId },
    select: { id: true, name: true },
  })
  if (!agency) return { error: 'Ajans bulunamadı.' }

  try {
    await prisma.agencies.update({
      where: { id: agencyId },
      data: {
        plan_tier: planTier,
        plan_expires_at: planExpiresAt,
        max_brands: maxBrands,
        max_employees: maxEmployees,
        max_storage_gb: maxStorageGb,
      },
    })

    const planLabel = PLAN_TIER_META[planTier].label
    const actorName = getAdminDisplayName(admin)
    await logAdminAudit({
      actorId: admin.id,
      actionType: 'agency_plan_updated',
      targetType: 'agency',
      targetId: agency.id,
      targetLabel: agency.name,
      summary: `${actorName}, "${agency.name}" paketini "${planLabel}" olarak güncelledi (Marka: ${maxBrands ?? 'Sınırsız'}, Çalışan: ${maxEmployees ?? 'Sınırsız'}, Depolama: ${maxStorageGb ? `${maxStorageGb} GB` : 'Sınırsız'}).`,
      metadata: { planTier, maxBrands, maxEmployees, maxStorageGb, planExpiresAt: planExpiresAtStr || null },
    })

    await notifyAgencyOwners(
      agency.id,
      `Ajans paketiniz platform yönetimi tarafından "${planLabel}" olarak güncellendi.`
    )

    revalidateAdminPaths(agencyId)
    return { success: true, message: `"${agency.name}" paket ve kota ayarları kaydedildi.` }
  } catch {
    return { error: 'Paket ve kota bilgileri güncellenirken hata oluştu.' }
  }
}

export async function adminDeleteAgencyAction(
  prevState: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  void prevState
  const admin = await getSuperAdmin()
  if (!admin) return { error: 'Bu işlem için Süper Admin yetkisi gereklidir.' }

  const agencyId = getFormString(formData, 'agency_id')
  const confirmName = getFormString(formData, 'confirm_name')

  if (!isValidUuid(agencyId)) return { error: 'Geçersiz ajans kimliği.' }

  await ensureSuperAdminSchema()

  const agency = await prisma.agencies.findUnique({
    where: { id: agencyId },
    include: {
      profiles: {
        where: { role: { not: 'super_admin' } },
        select: { id: true },
      },
    },
  })
  if (!agency) return { error: 'Ajans bulunamadı.' }

  if (confirmName.trim().toLocaleLowerCase('tr-TR') !== agency.name.trim().toLocaleLowerCase('tr-TR')) {
    return { error: 'Silmeyi onaylamak için ajans adını birebir yazmalısınız.' }
  }

  const userIdsToDelete = agency.profiles.map((p) => p.id)

  try {
    await prisma.$transaction(async (tx) => {
      await tx.payroll_records.deleteMany({ where: { agency_id: agencyId } })
      await tx.agencies.delete({ where: { id: agencyId } })
    })

    const serviceClient = getServiceClient()
    for (const uid of userIdsToDelete) {
      const { error: delAuthErr } = await serviceClient.auth.admin.deleteUser(uid)
      if (delAuthErr) {
        console.error('adminDeleteAgencyAction deleteUser warning:', uid, delAuthErr.message)
      }
    }

    const actorName = getAdminDisplayName(admin)
    await logAdminAudit({
      actorId: admin.id,
      actionType: 'agency_deleted',
      targetType: 'agency',
      targetId: null,
      targetLabel: agency.name,
      summary: `${actorName}, "${agency.name}" ajansını ve bağlı ${userIdsToDelete.length} kullanıcı hesabını kalıcı olarak sildi.`,
      metadata: { deletedUsersCount: userIdsToDelete.length },
    })

    revalidateAdminPaths()
    return { success: true, message: `"${agency.name}" kalıcı olarak silindi.` }
  } catch {
    return { error: 'Ajans silinirken bir hata oluştu.' }
  }
}

// ============================================================================
// 4. TAM KULLANICI KONTROLÜ (DÜZENLEME, OTURUM KAPATMA, KALICI SİLME)
// ============================================================================

export async function adminUpdateUserAction(
  prevState: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  void prevState
  const admin = await getSuperAdmin()
  if (!admin) return { error: 'Bu işlem için Süper Admin yetkisi gereklidir.' }

  const profileId = getFormString(formData, 'profile_id')
  const firstName = getFormString(formData, 'first_name')
  const lastName = getFormString(formData, 'last_name')
  const email = getFormString(formData, 'email').toLowerCase()
  const rawPhone = getFormString(formData, 'phone')
  const phone = rawPhone ? normalizeTurkishPhone(rawPhone) : ''

  if (!isValidUuid(profileId)) return { error: 'Geçersiz kullanıcı kimliği.' }
  if (!firstName) return { error: 'Ad alanı zorunludur.' }
  if (firstName.length > 100 || lastName.length > 100) {
    return { error: 'Ad veya soyad en fazla 100 karakter olabilir.' }
  }
  const emailErr = validateEmail(email)
  if (emailErr) return { error: emailErr }
  const phoneErr = validateTurkishPhone(phone)
  if (phoneErr) return { error: phoneErr }

  await ensureSuperAdminSchema()

  const target = await prisma.profiles.findUnique({
    where: { id: profileId },
    select: {
      id: true,
      role: true,
      users: { select: { email: true, raw_user_meta_data: true } },
    },
  })
  if (!target) return { error: 'Kullanıcı bulunamadı.' }
  if (target.role === 'super_admin' && target.id !== admin.id) {
    return { error: 'Başka bir Süper Admin hesabının kimlik bilgileri buradan değiştirilemez.' }
  }

  const prevMeta =
    target.users?.raw_user_meta_data &&
    typeof target.users.raw_user_meta_data === 'object' &&
    !Array.isArray(target.users.raw_user_meta_data)
      ? (target.users.raw_user_meta_data as Record<string, unknown>)
      : {}

  const fullName = [firstName, lastName].filter(Boolean).join(' ')

  try {
    const serviceClient = getServiceClient()
    const { error: authErr } = await serviceClient.auth.admin.updateUserById(profileId, {
      email,
      email_confirm: true,
      user_metadata: {
        ...prevMeta,
        first_name: firstName,
        last_name: lastName,
        full_name: fullName,
        phone: phone || null,
      },
    })
    if (authErr) {
      return { error: `Kimlik bilgisi güncellenemedi: ${authErr.message}` }
    }

    await prisma.profiles.update({
      where: { id: profileId },
      data: {
        first_name: firstName,
        last_name: lastName,
      },
    })

    const actorName = getAdminDisplayName(admin)
    await logAdminAudit({
      actorId: admin.id,
      actionType: 'user_updated',
      targetType: 'user',
      targetId: profileId,
      targetLabel: fullName,
      summary: `${actorName}, "${fullName}" (${email}) kullanıcısının profil bilgilerini güncelledi.`,
    })

    revalidateAdminPaths()
    return { success: true, message: `"${fullName}" kullanıcı bilgileri güncellendi.` }
  } catch {
    return { error: 'Kullanıcı bilgileri güncellenirken bir hata oluştu.' }
  }
}

export async function adminRevokeUserSessionsAction(profileId: string): Promise<ActionResult> {
  const admin = await getSuperAdmin()
  if (!admin) return { error: 'Bu işlem için Süper Admin yetkisi gereklidir.' }
  if (!isValidUuid(profileId)) return { error: 'Geçersiz kullanıcı kimliği.' }
  if (profileId === admin.id) {
    return { error: 'Kendi oturumunuzu bu alandan kapatamazsınız (Ayarlar > Güvenlik kullanın).' }
  }

  await ensureSuperAdminSchema()

  const target = await prisma.profiles.findUnique({
    where: { id: profileId },
    select: {
      id: true,
      first_name: true,
      last_name: true,
      users: { select: { email: true } },
    },
  })
  if (!target) return { error: 'Kullanıcı bulunamadı.' }

  const targetLabel =
    [target.first_name, target.last_name].filter(Boolean).join(' ') ||
    target.users?.email ||
    'Kullanıcı'

  try {
    const deleted = await prisma.sessions.deleteMany({
      where: { user_id: profileId },
    })

    const actorName = getAdminDisplayName(admin)
    await logAdminAudit({
      actorId: admin.id,
      actionType: 'user_sessions_revoked',
      targetType: 'user',
      targetId: profileId,
      targetLabel,
      summary: `${actorName}, "${targetLabel}" kullanıcısının tüm aktif oturumlarını (${deleted.count} cihaz) uzaktan sonlandırdı.`,
      metadata: { revokedSessions: deleted.count },
    })

    revalidateAdminPaths()
    return {
      success: true,
      message:
        deleted.count > 0
          ? `"${targetLabel}" kullanıcısının ${deleted.count} aktif oturumu sonlandırıldı.`
          : `"${targetLabel}" kullanıcısına ait açık oturum bulunmadı.`,
    }
  } catch {
    return { error: 'Kullanıcı oturumları sonlandırılırken bir hata oluştu.' }
  }
}

export async function adminDeleteUserAction(
  prevState: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  void prevState
  const admin = await getSuperAdmin()
  if (!admin) return { error: 'Bu işlem için Süper Admin yetkisi gereklidir.' }

  const profileId = getFormString(formData, 'profile_id')
  const confirmEmail = getFormString(formData, 'confirm_email').toLowerCase()

  if (!isValidUuid(profileId)) return { error: 'Geçersiz kullanıcı kimliği.' }
  if (profileId === admin.id) {
    return { error: 'Kendi Süper Admin hesabınızı silemezsiniz.' }
  }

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

  const targetEmail = (target.users?.email ?? '').toLowerCase()
  if (!targetEmail || confirmEmail !== targetEmail) {
    return { error: 'Silmeyi onaylamak için kullanıcının e-posta adresini birebir yazın.' }
  }

  if (target.role === 'super_admin') {
    const superAdminCount = await prisma.profiles.count({
      where: { role: 'super_admin', is_active: { not: false } },
    })
    if (superAdminCount <= 1) {
      return { error: 'Sistemdeki son aktif Süper Admin hesabı silinemez.' }
    }
  }

  const targetLabel =
    [target.first_name, target.last_name].filter(Boolean).join(' ') || targetEmail

  try {
    await prisma.$transaction(async (tx) => {
      await tx.tasks.updateMany({
        where: { assignee_id: profileId },
        data: { assignee_id: null, status: 'unassigned' },
      })
      await tx.payroll_records.deleteMany({
        where: { employee_id: profileId },
      })
      await tx.profiles.delete({
        where: { id: profileId },
      })
    })

    const serviceClient = getServiceClient()
    const { error: delAuthErr } = await serviceClient.auth.admin.deleteUser(profileId)
    if (delAuthErr) {
      return { error: `Profil silindi ancak auth hesabı silinemedi: ${delAuthErr.message}` }
    }

    const actorName = getAdminDisplayName(admin)
    await logAdminAudit({
      actorId: admin.id,
      actionType: 'user_deleted',
      targetType: 'user',
      targetId: null,
      targetLabel,
      summary: `${actorName}, "${targetLabel}" (${targetEmail}) kullanıcısını kalıcı olarak sildi.`,
      metadata: { role: target.role },
    })

    revalidateAdminPaths()
    return { success: true, message: `"${targetLabel}" kalıcı olarak silindi.` }
  } catch {
    return { error: 'Kullanıcı silinirken bir hata oluştu.' }
  }
}

// ============================================================================
// 5. GLOBAL OPERASYON MÜDAHALESİ (MARKA / GÖREV / TOPLANTI SİLME)
// ============================================================================

export async function adminDeleteBrandAction(brandId: string): Promise<ActionResult> {
  const admin = await getSuperAdmin()
  if (!admin) return { error: 'Bu işlem için Süper Admin yetkisi gereklidir.' }
  if (!isValidUuid(brandId)) return { error: 'Geçersiz marka kimliği.' }

  await ensureSuperAdminSchema()

  const brand = await prisma.brands.findUnique({
    where: { id: brandId },
    include: {
      agencies: { select: { id: true, name: true } },
      profiles: { where: { role: 'customer' }, select: { id: true } },
    },
  })
  if (!brand) return { error: 'Marka bulunamadı.' }

  const customerIds = brand.profiles.map((p) => p.id)

  try {
    await prisma.$transaction(async (tx) => {
      if (customerIds.length > 0) {
        await tx.profiles.deleteMany({ where: { id: { in: customerIds } } })
      }
      await tx.tasks.deleteMany({ where: { brand_id: brandId } })
      await tx.brands.delete({ where: { id: brandId } })
    })

    const serviceClient = getServiceClient()
    for (const uid of customerIds) {
      await serviceClient.auth.admin.deleteUser(uid).catch(() => {})
    }

    const actorName = getAdminDisplayName(admin)
    await logAdminAudit({
      actorId: admin.id,
      actionType: 'brand_deleted',
      targetType: 'agency',
      targetId: brand.agency_id,
      targetLabel: brand.name,
      summary: `${actorName}, "${brand.agencies.name}" ajansına bağlı "${brand.name}" markasını kaldırdı.`,
    })

    revalidateAdminPaths(brand.agency_id)
    return { success: true, message: `"${brand.name}" markası silindi.` }
  } catch {
    return { error: 'Marka silinirken bir hata oluştu.' }
  }
}

export async function adminDeleteTaskAction(taskId: string): Promise<ActionResult> {
  const admin = await getSuperAdmin()
  if (!admin) return { error: 'Bu işlem için Süper Admin yetkisi gereklidir.' }
  if (!isValidUuid(taskId)) return { error: 'Geçersiz görev kimliği.' }

  await ensureSuperAdminSchema()

  const task = await prisma.tasks.findUnique({
    where: { id: taskId },
    include: {
      brands: { select: { name: true } },
      agencies: { select: { id: true, name: true } },
    },
  })
  if (!task) return { error: 'Görev bulunamadı.' }

  try {
    await prisma.tasks.delete({ where: { id: taskId } })

    const actorName = getAdminDisplayName(admin)
    await logAdminAudit({
      actorId: admin.id,
      actionType: 'task_deleted',
      targetType: 'agency',
      targetId: task.agency_id,
      targetLabel: `${task.brands.name} – ${task.content}`,
      summary: `${actorName}, "${task.agencies?.name ?? 'Ajans'}" altındaki "${task.brands.name} (${task.platform} ${task.content})" görevini sildi.`,
    })

    revalidateAdminPaths(task.agency_id ?? undefined)
    return { success: true, message: 'Görev silindi.' }
  } catch {
    return { error: 'Görev silinirken bir hata oluştu.' }
  }
}

export async function adminDeleteMeetingAction(meetingId: string): Promise<ActionResult> {
  const admin = await getSuperAdmin()
  if (!admin) return { error: 'Bu işlem için Süper Admin yetkisi gereklidir.' }
  if (!isValidUuid(meetingId)) return { error: 'Geçersiz toplantı kimliği.' }

  await ensureSuperAdminSchema()

  const meeting = await prisma.meetings.findUnique({
    where: { id: meetingId },
    include: { agencies: { select: { id: true, name: true } } },
  })
  if (!meeting) return { error: 'Toplantı bulunamadı.' }

  try {
    await prisma.meetings.delete({ where: { id: meetingId } })

    const actorName = getAdminDisplayName(admin)
    await logAdminAudit({
      actorId: admin.id,
      actionType: 'meeting_deleted',
      targetType: 'agency',
      targetId: meeting.agency_id,
      targetLabel: meeting.title,
      summary: `${actorName}, "${meeting.agencies.name}" ajansındaki "${meeting.title}" toplantısını kaldırdı.`,
    })

    revalidateAdminPaths(meeting.agency_id)
    return { success: true, message: `"${meeting.title}" toplantısı silindi.` }
  } catch {
    return { error: 'Toplantı silinirken bir hata oluştu.' }
  }
}

// ============================================================================
// 6. PLATFORM KONTROLLERİ (BAKIM MODU, KAYIT AÇ/KAPAT, GLOBAL DUYURU BANDI)
// ============================================================================

export async function updatePlatformSettingsAction(
  prevState: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  void prevState
  const admin = await getSuperAdmin()
  if (!admin) return { error: 'Bu işlem için Süper Admin yetkisi gereklidir.' }

  const maintenanceMode = getFormString(formData, 'maintenance_mode') === 'true'
  const maintenanceMessage = getFormString(formData, 'maintenance_message').slice(0, 1000)
  const registrationOpen = getFormString(formData, 'registration_open') === 'true'
  const registrationClosedMessage = getFormString(formData, 'registration_closed_message').slice(
    0,
    1000
  )
  const bannerEnabled = getFormString(formData, 'banner_enabled') === 'true'
  const bannerText = getFormString(formData, 'banner_text').slice(0, 400)
  const bannerTypeRaw = getFormString(formData, 'banner_type') || 'info'
  const bannerType =
    bannerTypeRaw === 'warning' || bannerTypeRaw === 'success' || bannerTypeRaw === 'danger'
      ? bannerTypeRaw
      : 'info'

  if (bannerEnabled && !bannerText) {
    return { error: 'Global duyuru bandını aktif etmek için duyuru metni yazmalısınız.' }
  }

  await ensureSuperAdminSchema()

  try {
    await prisma.platform_settings.upsert({
      where: { id: 1 },
      create: {
        id: 1,
        maintenance_mode: maintenanceMode,
        maintenance_message: maintenanceMessage || null,
        registration_open: registrationOpen,
        registration_closed_message: registrationClosedMessage || null,
        banner_enabled: bannerEnabled,
        banner_text: bannerText || null,
        banner_type: bannerType,
        updated_by_id: admin.id,
        updated_at: new Date(),
      },
      update: {
        maintenance_mode: maintenanceMode,
        maintenance_message: maintenanceMessage || null,
        registration_open: registrationOpen,
        registration_closed_message: registrationClosedMessage || null,
        banner_enabled: bannerEnabled,
        banner_text: bannerText || null,
        banner_type: bannerType,
        updated_by_id: admin.id,
        updated_at: new Date(),
      },
    })

    const actorName = getAdminDisplayName(admin)
    const parts: string[] = [
      `Bakım Modu: ${maintenanceMode ? 'Açık' : 'Kapalı'}`,
      `Yeni Kayıtlar: ${registrationOpen ? 'Açık' : 'Kapalı'}`,
      `Üst Duyuru Bandı: ${bannerEnabled ? 'Açık' : 'Kapalı'}`,
    ]
    await logAdminAudit({
      actorId: admin.id,
      actionType: 'platform_settings_updated',
      targetType: 'announcement',
      targetId: null,
      targetLabel: 'Platform Kontrolleri',
      summary: `${actorName}, platform sistem ayarlarını güncelledi (${parts.join(' • ')}).`,
      metadata: { maintenanceMode, registrationOpen, bannerEnabled, bannerType },
    })

    revalidateAdminPaths()
    revalidatePath('/', 'layout')
    return { success: true, message: 'Platform sistem ayarları kaydedildi ve anında uygulandı.' }
  } catch {
    return { error: 'Platform ayarları kaydedilirken bir hata oluştu.' }
  }
}
