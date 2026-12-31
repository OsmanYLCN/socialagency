import { prisma } from '@/lib/prisma'
import { ensureSuperAdminSchema } from '@/lib/super-admin-db'

export type BannerType = 'info' | 'warning' | 'success' | 'danger'
export type AgencyPlanTier = 'trial' | 'starter' | 'pro' | 'enterprise'

export interface PlatformSettingsDTO {
  maintenanceMode: boolean
  maintenanceMessage: string
  registrationOpen: boolean
  registrationClosedMessage: string
  bannerEnabled: boolean
  bannerText: string
  bannerType: BannerType
  updatedAt: string | null
}

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettingsDTO = {
  maintenanceMode: false,
  maintenanceMessage:
    'SMAUP platformunda planlı bakım ve iyileştirme çalışması yapılmaktadır. Kısa süre içinde yeniden hizmetinizde olacağız.',
  registrationOpen: true,
  registrationClosedMessage:
    'Yeni ajans kayıtları geçici olarak durdurulmuştur. Bilgi almak için platform yönetimiyle iletişime geçebilirsiniz.',
  bannerEnabled: false,
  bannerText: '',
  bannerType: 'info',
  updatedAt: null,
}

export const PLAN_TIER_META: Record<
  AgencyPlanTier,
  {
    label: string
    defaultMaxBrands: number | null
    defaultMaxEmployees: number | null
    defaultMaxStorageGb: number | null
    defaultMaxFileSizeMb: number
    badgeClass: string
  }
> = {
  trial: {
    label: 'Deneme (Trial)',
    defaultMaxBrands: 5,
    defaultMaxEmployees: 3,
    defaultMaxStorageGb: 5,
    defaultMaxFileSizeMb: 250,
    badgeClass:
      'border-slate-200 bg-slate-50 text-slate-700 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-300',
  },
  starter: {
    label: 'Başlangıç',
    defaultMaxBrands: 15,
    defaultMaxEmployees: 8,
    defaultMaxStorageGb: 50,
    defaultMaxFileSizeMb: 1024,
    badgeClass:
      'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/50 dark:bg-blue-950/40 dark:text-blue-300',
  },
  pro: {
    label: 'Profesyonel',
    defaultMaxBrands: 50,
    defaultMaxEmployees: 25,
    defaultMaxStorageGb: 250,
    defaultMaxFileSizeMb: 3072,
    badgeClass:
      'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900/50 dark:bg-indigo-950/40 dark:text-indigo-300',
  },
  enterprise: {
    label: 'Kurumsal (Sınırsız)',
    defaultMaxBrands: null,
    defaultMaxEmployees: null,
    defaultMaxStorageGb: 1024,
    defaultMaxFileSizeMb: 5120,
    badgeClass:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300',
  },
}

export async function getPlatformSettings(): Promise<PlatformSettingsDTO> {
  try {
    await ensureSuperAdminSchema()
    const row = await prisma.platform_settings.findUnique({ where: { id: 1 } })
    if (!row) return DEFAULT_PLATFORM_SETTINGS

    const bannerType: BannerType =
      row.banner_type === 'warning' ||
      row.banner_type === 'success' ||
      row.banner_type === 'danger'
        ? row.banner_type
        : 'info'

    return {
      maintenanceMode: row.maintenance_mode,
      maintenanceMessage:
        row.maintenance_message?.trim() || DEFAULT_PLATFORM_SETTINGS.maintenanceMessage,
      registrationOpen: row.registration_open,
      registrationClosedMessage:
        row.registration_closed_message?.trim() ||
        DEFAULT_PLATFORM_SETTINGS.registrationClosedMessage,
      bannerEnabled: row.banner_enabled,
      bannerText: row.banner_text?.trim() || '',
      bannerType,
      updatedAt: row.updated_at ? row.updated_at.toISOString() : null,
    }
  } catch {
    return DEFAULT_PLATFORM_SETTINGS
  }
}
