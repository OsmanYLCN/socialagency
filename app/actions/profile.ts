'use server'

import { cookies } from 'next/headers'
import { prisma } from '@/lib/prisma'
import { getServiceClient, getAnonClient } from '@/lib/supabase/server'
import { getAuthenticatedUser, requireAuthenticatedUser } from '@/lib/auth'
import {
  getFormString,
  normalizeTurkishPhone,
  validateEmail,
  validatePassword,
  validateTurkishPhone,
} from '@/lib/validation'

export interface ProfileDetails {
  id: string
  firstName: string
  lastName: string
  fullName: string
  email: string
  phone: string
  role: string
  avatarUrl?: string
}

// Kullanıcının profil bilgilerini getirir
export async function getProfileDetailsAction(): Promise<ProfileDetails | null> {
  const user = await getAuthenticatedUser()
  if (!user) {
    return null
  }

  const userId = user.id
  const userRole = user.role
  const cookieStore = await cookies()
  const serviceClient = getServiceClient()

  let email = cookieStore.get('user-email')?.value ?? ''
  let phone = cookieStore.get('user-phone')?.value ?? ''
  let avatarUrl = cookieStore.get('user-avatar')?.value ?? ''

  try {
    const { data: userData } = await serviceClient.auth.admin.getUserById(userId)
    if (userData?.user) {
      email = userData.user.email ?? email
      phone = userData.user.phone || (userData.user.user_metadata?.phone as string) || phone
      if (!avatarUrl && userData.user.user_metadata?.avatar_url) {
        avatarUrl = userData.user.user_metadata.avatar_url as string
      }
    }
  } catch {
  }

  try {
    const { data: profData } = await serviceClient
      .from('profiles')
      .select('avatar_url')
      .eq('id', userId)
      .maybeSingle()
    if (profData?.avatar_url) {
      avatarUrl = profData.avatar_url
    }
  } catch {
  }

  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: {
      first_name: true,
      last_name: true,
      role: true,
      users: { select: { email: true, phone: true } },
      agencies: { select: { contact_email: true } },
    },
  })

  if (!email) {
    email = profile?.users?.email || profile?.agencies?.contact_email || ''
  }
  if (!phone) {
    phone = profile?.users?.phone || ''
  }

  if (phone) {
    phone = phone.replace(/\D/g, '')
    if (phone.startsWith('90') && phone.length > 10) {
      phone = phone.slice(2)
    }
    while (phone.startsWith('0')) {
      phone = phone.slice(1)
    }
    phone = phone.slice(0, 10)
  }

  const firstName = profile?.first_name ?? ''
  const lastName = profile?.last_name ?? ''
  const fullName =
    [firstName, lastName].filter(Boolean).join(' ') ||
    cookieStore.get('user-name')?.value ||
    'Kullanıcı'

  return {
    id: userId,
    firstName,
    lastName,
    fullName,
    email,
    phone,
    role: profile?.role ?? userRole,
    avatarUrl,
  }
}

// Kullanıcının profil bilgilerini günceller
export async function updateProfileDetailsAction(
  prevState: { success?: boolean; error?: string; message?: string; fullName?: string; avatarUrl?: string } | null,
  formData: FormData
) {
  const user = await requireAuthenticatedUser()
  const cookieStore = await cookies()
  const userId = user.id
  const serviceClient = getServiceClient()
  const isNameLocked = user.role === 'employee' || user.role === 'customer'
  const firstName = isNameLocked ? (user.firstName || '') : getFormString(formData, 'first_name')
  const lastName = isNameLocked ? (user.lastName || '') : getFormString(formData, 'last_name')
  const phone = normalizeTurkishPhone(getFormString(formData, 'phone'))
  const email = getFormString(formData, 'email')
  const currentPassword = getFormString(formData, 'current_password')
  const removeAvatar = formData.get('removeAvatar') === 'true'
  const avatarFile = formData.get('avatar') as File | null

  if (!firstName) return { error: 'Ad alanı zorunludur.' }
  if (firstName.length > 100 || lastName.length > 100) return { error: 'Ad veya soyad çok uzun.' }
  const emailError = validateEmail(email)
  if (emailError) return { error: emailError }
  const phoneError = validateTurkishPhone(phone)
  if (phoneError) return { error: phoneError }

  const normalizedCurrentEmail = (user.email ?? '').trim().toLowerCase()
  const emailChanged = email.trim().toLowerCase() !== normalizedCurrentEmail
  if (emailChanged) {
    if (!user.email) {
      return { error: 'E-posta değişikliği için mevcut oturum e-postası doğrulanamadı.' }
    }
    if (!currentPassword) {
      return { error: 'E-posta adresinizi değiştirmek için mevcut şifrenizi girmelisiniz.' }
    }
    const verifyClient = getAnonClient()
    const { data: verifyData, error: verifyError } = await verifyClient.auth.signInWithPassword({
      email: user.email,
      password: currentPassword,
    })
    if (verifyData?.session) {
      await verifyClient.auth.signOut({ scope: 'local' }).catch(() => {})
    }
    if (verifyError) {
      return { error: 'Mevcut şifreniz hatalı olduğu için e-posta adresi değiştirilemedi.' }
    }
  }

  const fullName = [firstName, lastName].filter(Boolean).join(' ')

  let newAvatarUrl: string | undefined = undefined
  let currentAvatarFilename = ''

  try {
    const { data: profData } = await serviceClient.from('profiles').select('avatar_url').eq('id', userId).single()
    if (profData?.avatar_url) {
      const parts = profData.avatar_url.split('/')
      currentAvatarFilename = parts[parts.length - 1]
    }
  } catch {}

  if (removeAvatar) {
    newAvatarUrl = ''
    if (currentAvatarFilename) {
      await serviceClient.storage.from('avatars').remove([currentAvatarFilename])
    }
  } else if (avatarFile && typeof avatarFile === 'object' && 'size' in avatarFile && avatarFile.size > 0) {
    if (!avatarFile.type.startsWith('image/')) {
      return { error: 'Lütfen geçerli bir görsel dosyası (PNG, JPG, WEBP) seçin.' }
    }
    if (avatarFile.size > 5 * 1024 * 1024) {
      return { error: 'Profil fotoğrafı en fazla 5MB boyutunda olabilir.' }
    }

    try {
      const buffer = Buffer.from(await avatarFile.arrayBuffer())

      // Magic Bytes kontrolü: uzantı ve Content-Type istemciden değil gerçek dosya imzasından türetilir
      let detectedType: { ext: string; mime: string } | null = null
      if (buffer.length >= 4) {
        if (buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) {
          detectedType = { ext: 'jpg', mime: 'image/jpeg' }
        } else if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47) {
          detectedType = { ext: 'png', mime: 'image/png' }
        } else if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38) {
          detectedType = { ext: 'gif', mime: 'image/gif' }
        } else if (
          buffer.length >= 12 &&
          buffer[0] === 0x52 &&
          buffer[1] === 0x49 &&
          buffer[2] === 0x46 &&
          buffer[3] === 0x46 &&
          buffer[8] === 0x57 &&
          buffer[9] === 0x45 &&
          buffer[10] === 0x42 &&
          buffer[11] === 0x50
        ) {
          detectedType = { ext: 'webp', mime: 'image/webp' }
        }
      }

      if (!detectedType) {
        return { error: 'Geçersiz dosya formatı. Lütfen gerçek bir PNG, JPG, WEBP veya GIF görseli yükleyin.' }
      }

      const filename = `${userId}-${Date.now()}.${detectedType.ext}`

      const { error: uploadError } = await serviceClient.storage
        .from('avatars')
        .upload(filename, buffer, {
          contentType: detectedType.mime,
          upsert: true,
        })

      if (uploadError) {
        return { error: `Fotoğraf yüklenemedi: ${uploadError.message}` }
      }

      if (currentAvatarFilename) {
        await serviceClient.storage.from('avatars').remove([currentAvatarFilename])
      }

      const { data: publicUrlData } = serviceClient.storage
        .from('avatars')
        .getPublicUrl(filename)

      newAvatarUrl = publicUrlData.publicUrl
    } catch (uploadErr) {
      const msg = uploadErr instanceof Error ? uploadErr.message : 'Görsel yüklenirken hata oluştu.'
      return { error: msg }
    }
  }

  try {
    const userMetadata: Record<string, unknown> = {
      first_name: firstName,
      last_name: lastName,
      full_name: fullName,
      phone: phone,
    }
    if (newAvatarUrl !== undefined) {
      userMetadata.avatar_url = newAvatarUrl || null
    }

    const authUpdates: {
      email?: string
      email_confirm?: boolean
      phone?: string
      user_metadata: typeof userMetadata
    } = {
      user_metadata: userMetadata,
    }

    if (emailChanged) {
      authUpdates.email = email
      authUpdates.email_confirm = true
    }

    if (phone) {
      const { error: phoneAuthError } = await serviceClient.auth.admin.updateUserById(userId, {
        ...authUpdates,
        phone: `+90${phone}`,
      })
      if (phoneAuthError) {
        if (emailChanged) {
          return {
            error:
              phoneAuthError.message.toLowerCase().includes('already') ||
              phoneAuthError.message.toLowerCase().includes('duplicate')
                ? 'Bu e-posta veya telefon numarası başka bir hesap tarafından kullanılıyor.'
                : 'Kimlik doğrulama bilgileri güncellenemedi.',
          }
        }
        const { error: fallbackAuthError } = await serviceClient.auth.admin.updateUserById(
          userId,
          authUpdates
        )
        if (fallbackAuthError) {
          return { error: 'Kimlik doğrulama bilgileri güncellenemedi.' }
        }
      }
    } else {
      const { error: authUpdateError } = await serviceClient.auth.admin.updateUserById(
        userId,
        authUpdates
      )
      if (authUpdateError) {
        return {
          error:
            authUpdateError.message.toLowerCase().includes('already') ||
            authUpdateError.message.toLowerCase().includes('duplicate')
              ? 'Bu e-posta adresi başka bir hesap tarafından kullanılıyor.'
              : 'Kimlik doğrulama bilgileri güncellenemedi.',
        }
      }
    }

    const profileUpdateData: Record<string, unknown> = {
      first_name: firstName,
      last_name: lastName,
    }
    if (newAvatarUrl !== undefined) {
      profileUpdateData.avatar_url = newAvatarUrl || null
    }

    const { error: profileError } = await serviceClient
      .from('profiles')
      .update(profileUpdateData)
      .eq('id', userId)

    if (profileError) {
      return { error: `Profil güncellenemedi: ${profileError.message}` }
    }

    const cookieOptions = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax' as const,
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    }

    cookieStore.set('user-name', fullName, cookieOptions)

    if (email) {
      cookieStore.set('user-email', email, cookieOptions)
    }

    if (phone) {
      cookieStore.set('user-phone', phone, cookieOptions)
    } else {
      cookieStore.delete('user-phone')
    }

    if (newAvatarUrl) {
      cookieStore.set('user-avatar', newAvatarUrl, cookieOptions)
    } else if (removeAvatar) {
      cookieStore.delete('user-avatar')
    }

    return {
      success: true,
      message: 'Kişisel bilgileriniz başarıyla güncellendi.',
      fullName,
      avatarUrl: newAvatarUrl !== undefined ? newAvatarUrl : undefined,
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Güncelleme sırasında hata oluştu.'
    return { error: msg }
  }
}

// Kullanıcının şifresini değiştirir
export async function changePasswordAction(
  prevState: { success?: boolean; error?: string; message?: string } | null,
  formData: FormData
) {
  const user = await requireAuthenticatedUser()
  const userId = user.id
  
  if (!user.email) {
    return { error: 'Şifre değiştirmek için hesabınıza bağlı bir e-posta adresi bulunmalıdır.' }
  }

  const currentPassword = getFormString(formData, 'current_password')
  const newPassword = getFormString(formData, 'new_password')
  const confirmPassword = getFormString(formData, 'confirm_password')
  
  if (!currentPassword) {
    return { error: 'Mevcut şifrenizi girmelisiniz.' }
  }
  
  const passwordError = validatePassword(newPassword, 'Yeni şifre')
  if (passwordError) return { error: passwordError }

  if (newPassword !== confirmPassword) {
    return { error: 'Girdiğiniz yeni şifreler eşleşmiyor.' }
  }

  const anonClient = getAnonClient()

  // Mevcut şifreyi doğrula (geçici doğrulama oturumunu hemen kapat)
  const { data: verifyData, error: signInError } = await anonClient.auth.signInWithPassword({
    email: user.email,
    password: currentPassword,
  })
  if (verifyData?.session) {
    await anonClient.auth.signOut({ scope: 'local' }).catch(() => {})
  }

  if (signInError) {
    return { error: 'Mevcut şifrenizi yanlış girdiniz.' }
  }

  const serviceClient = getServiceClient()
  try {
    const { error: updateError } = await serviceClient.auth.admin.updateUserById(userId, {
      password: newPassword,
    })

    if (updateError) {
      return { error: `Şifre güncellenemedi: ${updateError.message}` }
    }

    return {
      success: true,
      message: 'Şifreniz güvenli bir şekilde güncellendi.',
    }
  } catch (err: unknown) {
    const msg =
      err instanceof Error ? err.message : 'Şifre güncellenirken beklenmedik bir hata oluştu.'
    return { error: msg }
  }
}


export interface ActiveSessionDTO {
  id: string
  userAgent: string
  ip: string
  updatedAt: string
  createdAt: string
  isCurrent: boolean
}

export interface SessionSecurityInfo {
  email: string
  role: string
  emailConfirmed: boolean
  lastSignInAt: string | null
  createdAt: string | null
  sessions: ActiveSessionDTO[]
}

// Kullanıcının gerçek aktif oturumlarını ve güvenlik durumunu getirir
export async function getSessionSecurityInfoAction(): Promise<SessionSecurityInfo | null> {
  const user = await getAuthenticatedUser()
  if (!user) return null

  const [dbUser, dbSessions] = await Promise.all([
    prisma.users.findUnique({
      where: { id: user.id },
      select: {
        email: true,
        email_confirmed_at: true,
        last_sign_in_at: true,
        created_at: true,
      },
    }),
    prisma.sessions.findMany({
      where: { user_id: user.id },
      orderBy: { updated_at: 'desc' },
      take: 6,
    }),
  ])

  const sessions: ActiveSessionDTO[] = dbSessions.map((s) => ({
    id: s.id,
    userAgent: s.user_agent || 'Web Tarayıcısı',
    ip: s.ip ? String(s.ip) : 'Doğrulanmış Ağ',
    updatedAt: s.updated_at?.toISOString() ?? new Date().toISOString(),
    createdAt: s.created_at?.toISOString() ?? new Date().toISOString(),
    isCurrent: Boolean(user.sessionId && s.id === user.sessionId),
  }))

  return {
    email: dbUser?.email || user.email || '',
    role: user.role,
    emailConfirmed: Boolean(dbUser?.email_confirmed_at),
    lastSignInAt: dbUser?.last_sign_in_at?.toISOString() ?? null,
    createdAt: dbUser?.created_at?.toISOString() ?? null,
    sessions,
  }
}

// Mevcut doğrulanmış oturum haricindeki diğer tüm açık oturumları sonlandırır
export async function terminateOtherSessionsAction(): Promise<{
  success: boolean
  removedCount?: number
  error?: string
}> {
  const user = await getAuthenticatedUser()
  if (!user) {
    return { success: false, error: 'Oturum doğrulanamadı.' }
  }

  try {
    const cookieStore = await cookies()
    const accessToken = cookieStore.get('sb-access-token')?.value
    const refreshToken = cookieStore.get('sb-refresh-token')?.value

    let remoteSignOutOk = false
    if (accessToken && refreshToken) {
      try {
        const anonClient = getAnonClient()
        const { error: setSessionError } = await anonClient.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        })
        if (!setSessionError) {
          const { error: signOutError } = await anonClient.auth.signOut({ scope: 'others' })
          if (!signOutError) {
            remoteSignOutOk = true
          }
        }
      } catch {
        // DB üzerinden güvenli ID bazlı temizliğe düş
      }
    }

    if (!user.sessionId) {
      if (remoteSignOutOk) {
        return { success: true, removedCount: 0 }
      }
      return {
        success: false,
        error: 'Mevcut oturum kimliği doğrulanamadığı için diğer oturumlar sonlandırılamadı.',
      }
    }

    const res = await prisma.sessions.deleteMany({
      where: {
        user_id: user.id,
        id: { not: user.sessionId },
      },
    })

    return { success: true, removedCount: res.count }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Diğer oturumlar kapatılırken hata oluştu.'
    return { success: false, error: msg }
  }
}

// Sadece izin verilen kullanıcı ayar alanlarını ve tiplerini kabul eder (JWT şişmesini önler)
function sanitizeSettingsPayload(raw: Record<string, unknown>): Record<string, unknown> {
  const safe: Record<string, unknown> = {}
  if (raw.theme === 'light' || raw.theme === 'dark' || raw.theme === 'system') safe.theme = raw.theme
  if (raw.density === 'comfortable' || raw.density === 'compact') safe.density = raw.density
  if (typeof raw.animations === 'boolean') safe.animations = raw.animations
  if (raw.language === 'tr' || raw.language === 'en') safe.language = raw.language
  if (typeof raw.timezone === 'string' && raw.timezone.length <= 64) safe.timezone = raw.timezone.trim()
  if (raw.dateFormat === 'DD.MM.YYYY' || raw.dateFormat === 'YYYY-MM-DD' || raw.dateFormat === 'DD/MM/YYYY') {
    safe.dateFormat = raw.dateFormat
  }
  if (raw.weekStart === 'monday' || raw.weekStart === 'sunday') safe.weekStart = raw.weekStart
  if (typeof raw.emailNotifications === 'boolean') safe.emailNotifications = raw.emailNotifications
  if (typeof raw.desktopNotifications === 'boolean') safe.desktopNotifications = raw.desktopNotifications
  if (typeof raw.soundEffects === 'boolean') safe.soundEffects = raw.soundEffects
  if (raw.defaultTaskView === 'kanban' || raw.defaultTaskView === 'list') {
    safe.defaultTaskView = raw.defaultTaskView
  }
  if (raw.defaultContentView === 'matrix' || raw.defaultContentView === 'calendar') {
    safe.defaultContentView = raw.defaultContentView
  }
  if (typeof raw.autoSaveDrafts === 'boolean') safe.autoSaveDrafts = raw.autoSaveDrafts
  if (typeof raw.confirmBeforeDelete === 'boolean') safe.confirmBeforeDelete = raw.confirmBeforeDelete
  return safe
}

// Kullanıcının bildirim, bölge ve çalışma alanı tercihlerini sunucuda (user_metadata.user_settings) saklar
export async function saveUserSettingsToServerAction(
  settingsPayload: Record<string, unknown>
): Promise<{ success: boolean; error?: string }> {
  const user = await getAuthenticatedUser()
  if (!user) {
    return { success: false, error: 'Oturum bulunamadı.' }
  }
  if (!settingsPayload || typeof settingsPayload !== 'object' || Array.isArray(settingsPayload)) {
    return { success: false, error: 'Geçersiz ayar verisi.' }
  }

  const sanitizedSettings = sanitizeSettingsPayload(settingsPayload)

  try {
    const serviceClient = getServiceClient()
    const { data: existing } = await serviceClient.auth.admin.getUserById(user.id)
    const currentMeta =
      existing?.user?.user_metadata && typeof existing.user.user_metadata === 'object'
        ? existing.user.user_metadata
        : {}

    const { error } = await serviceClient.auth.admin.updateUserById(user.id, {
      user_metadata: {
        ...currentMeta,
        user_settings: sanitizedSettings,
      },
    })

    if (error) {
      return { success: false, error: error.message }
    }
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Tercihler kaydedilemedi.'
    return { success: false, error: msg }
  }
}

// Kullanıcının sunucuda kayıtlı tercihlerini getirir
export async function getUserSettingsFromServerAction(): Promise<Record<string, unknown> | null> {
  const user = await getAuthenticatedUser()
  if (!user) return null

  try {
    const serviceClient = getServiceClient()
    const { data } = await serviceClient.auth.admin.getUserById(user.id)
    const saved = data?.user?.user_metadata?.user_settings
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      return saved as Record<string, unknown>
    }
    return null
  } catch {
    return null
  }
}
