// Sistem ve Kullanıcı Ayarları Türleri ve Varsayılanları

import { applyDomLanguage } from './i18n'

export type ThemeMode = 'light' | 'dark' | 'system'
export type DensityMode = 'comfortable' | 'compact'
export type LanguageMode = 'tr' | 'en'
export type DateFormatMode = 'DD.MM.YYYY' | 'YYYY-MM-DD' | 'MM/DD/YYYY'
export type WeekStartMode = 'monday' | 'sunday'
export type TaskViewMode = 'kanban' | 'list'
export type ContentViewMode = 'matrix' | 'calendar'

export interface UserSettings {
  // Görünüm & Tema
  theme: ThemeMode
  density: DensityMode
  animations: boolean

  // Dil & Bölge
  language: LanguageMode
  timezone: string
  dateFormat: DateFormatMode
  weekStart: WeekStartMode

  // Bildirimler
  emailTaskAssigned: boolean
  emailTaskStatusChanged: boolean
  emailContentApproval: boolean
  emailWeeklyDigest: boolean
  soundEnabled: boolean
  desktopNotifications: boolean

  // Çalışma Alanı
  defaultTaskView: TaskViewMode
  defaultContentView: ContentViewMode
  autoSaveDrafts: boolean
}

export const DEFAULT_SETTINGS: UserSettings = {
  theme: 'light',
  density: 'comfortable',
  animations: true,

  language: 'tr',
  timezone: 'Europe/Istanbul',
  dateFormat: 'DD.MM.YYYY',
  weekStart: 'monday',

  emailTaskAssigned: true,
  emailTaskStatusChanged: true,
  emailContentApproval: true,
  emailWeeklyDigest: false,
  soundEnabled: true,
  desktopNotifications: false,

  defaultTaskView: 'kanban',
  defaultContentView: 'matrix',
  autoSaveDrafts: true,
}

export const SETTINGS_STORAGE_KEY = 'smaup_user_settings'

// Tarayıcıdan ayarları okur
export function getSavedSettings(): UserSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY)
    if (!raw) return DEFAULT_SETTINGS
    const parsed = JSON.parse(raw)
    return { ...DEFAULT_SETTINGS, ...parsed }
  } catch {
    return DEFAULT_SETTINGS
  }
}

// Ayarları tarayıcıya kaydeder
export function saveSettings(settings: UserSettings): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings))
    document.cookie = `smaup-lang=${settings.language}; path=/; max-age=31536000; SameSite=Lax`
    // Tüm tercihleri anında HTML sınıflarına ve arayüz diline yansıt
    applyAllPreferences(settings)
    window.dispatchEvent(new Event('smaup-settings-changed'))
  } catch (error) {
    console.error('Ayarlar kaydedilirken hata oluştu:', error)
  }
}

// Tema tercihini HTML elementine uygular
export function applyThemePreference(theme: ThemeMode): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  if (theme === 'dark') {
    root.classList.add('dark')
  } else if (theme === 'light') {
    root.classList.remove('dark')
  } else {
    // Sistem tercihini dinle
    const isDark = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
    if (isDark) {
      root.classList.add('dark')
    } else {
      root.classList.remove('dark')
    }
  }
}

// Yoğunluk tercihini HTML elementine uygular
export function applyDensityPreference(density: DensityMode): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  if (density === 'compact') {
    root.classList.add('compact-mode')
  } else {
    root.classList.remove('compact-mode')
  }
}

// Animasyon tercihini HTML elementine uygular
export function applyAnimationPreference(animations: boolean): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  if (animations === false) {
    root.classList.add('reduce-motion')
  } else {
    root.classList.remove('reduce-motion')
  }
}

// Dil tercihini HTML lang özniteliğine ve canlı arayüz çevirisine uygular
export function applyLanguagePreference(language: LanguageMode): void {
  if (typeof document === 'undefined') return
  applyDomLanguage(language === 'en' ? 'en' : 'tr')
}

// Tüm tercihleri tek seferde HTML elementine uygular
export function applyAllPreferences(settings: UserSettings): void {
  applyThemePreference(settings.theme)
  applyDensityPreference(settings.density)
  applyAnimationPreference(settings.animations)
  applyLanguagePreference(settings.language)
}

// Kullanıcının saat dilimi ve tarih formatı tercihine göre tarih biçimlendirir
export function formatDateWithSettings(
  dateInput: Date | string | null | undefined,
  customSettings?: UserSettings
): string {
  if (!dateInput) return '-'
  const settings = customSettings ?? getSavedSettings()
  const rawStr = typeof dateInput === 'string' ? dateInput : dateInput.toISOString()

  let year = ''
  let month = ''
  let day = ''

  // Saf YYYY-MM-DD tarihlerinde gün kayması olmaması için doğrudan parçala
  if (/^\d{4}-\d{2}-\d{2}$/.test(rawStr)) {
    ;[year, month, day] = rawStr.split('-')
  } else {
    const dt = typeof dateInput === 'string' ? new Date(dateInput) : dateInput
    if (Number.isNaN(dt.getTime())) return '-'
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: settings.timezone || 'Europe/Istanbul',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(dt)
      year = parts.find((p) => p.type === 'year')?.value ?? String(dt.getFullYear())
      month = parts.find((p) => p.type === 'month')?.value ?? String(dt.getMonth() + 1).padStart(2, '0')
      day = parts.find((p) => p.type === 'day')?.value ?? String(dt.getDate()).padStart(2, '0')
    } catch {
      year = String(dt.getFullYear())
      month = String(dt.getMonth() + 1).padStart(2, '0')
      day = String(dt.getDate()).padStart(2, '0')
    }
  }

  switch (settings.dateFormat) {
    case 'YYYY-MM-DD':
      return `${year}-${month}-${day}`
    case 'MM/DD/YYYY':
      return `${month}/${day}/${year}`
    case 'DD.MM.YYYY':
    default:
      return `${day}.${month}.${year}`
  }
}

// Kullanıcının saat dilimi tercihine göre saat (HH:mm) biçimlendirir
export function formatTimeWithSettings(
  dateInput: Date | string | null | undefined,
  customSettings?: UserSettings
): string {
  if (!dateInput) return '-'
  const settings = customSettings ?? getSavedSettings()
  const dt = typeof dateInput === 'string' ? new Date(dateInput) : dateInput
  if (Number.isNaN(dt.getTime())) return '-'
  const locale = settings.language === 'en' ? 'en-GB' : 'tr-TR'
  try {
    return new Intl.DateTimeFormat(locale, {
      timeZone: settings.timezone || 'Europe/Istanbul',
      hour: '2-digit',
      minute: '2-digit',
    }).format(dt)
  } catch {
    return dt.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
  }
}

// Kullanıcının tarih formatı + saat dilimi tercihine göre tarih ve saat biçimlendirir
export function formatDateTimeWithSettings(
  dateInput: Date | string | null | undefined,
  customSettings?: UserSettings
): string {
  if (!dateInput) return '-'
  const settings = customSettings ?? getSavedSettings()
  const datePart = formatDateWithSettings(dateInput, settings)
  const timePart = formatTimeWithSettings(dateInput, settings)
  if (datePart === '-') return '-'
  return `${datePart} ${timePart}`
}

// Yeni bildirim geldiğinde hafif bir Web Audio API uyarı sesi çalar
export function playNotificationSound(): void {
  if (typeof window === 'undefined') return
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(587.33, ctx.currentTime)
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.1)
    gain.gain.setValueAtTime(0.08, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.35)
  } catch {
    // Tarayıcı otomatik ses politikası engellerse sessizce geç
  }
}
