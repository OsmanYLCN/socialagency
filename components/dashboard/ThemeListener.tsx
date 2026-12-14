'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import {
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEY,
  getSavedSettings,
  saveSettings,
  applyAllPreferences,
  applyThemePreference,
} from '@/lib/settings'
import { applyDomLanguage } from '@/lib/i18n'
import { getUserSettingsFromServerAction } from '@/app/actions/profile'

export function ThemeListener() {
  const pathname = usePathname()

  useEffect(() => {
    // Sayfa ilk yüklendiğinde ayarları oku ve uygula
    const currentSettings = getSavedSettings()
    applyAllPreferences(currentSettings)

    // Tarayıcıda kayıtlı ayar yoksa sunucudaki kullanıcı tercihini çekip senkronize et
    let hasLocalSettings = false
    try {
      hasLocalSettings = Boolean(localStorage.getItem(SETTINGS_STORAGE_KEY))
    } catch {
      hasLocalSettings = true
    }

    if (!hasLocalSettings) {
      getUserSettingsFromServerAction()
        .then((remote) => {
          if (remote) {
            const merged = { ...DEFAULT_SETTINGS, ...(remote as Partial<typeof DEFAULT_SETTINGS>) }
            saveSettings(merged)
          }
        })
        .catch(() => {})
    }

    // Sistem teması seçiliyse işletim sistemi renk modu değişimini dinle
    let mediaQuery: MediaQueryList | null = null
    try {
      mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    } catch {
      mediaQuery = null
    }
    const handleSystemThemeChange = () => {
      const active = getSavedSettings()
      if (active.theme === 'system') {
        applyThemePreference('system')
      }
    }

    if (mediaQuery) {
      try {
        mediaQuery.addEventListener('change', handleSystemThemeChange)
      } catch {
        mediaQuery.addListener(handleSystemThemeChange)
      }
    }

    // Ayar değişikliklerini (aynı sekme ve diğer sekmeler) dinle
    const handleSettingsSync = () => {
      const updated = getSavedSettings()
      applyAllPreferences(updated)
    }

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === SETTINGS_STORAGE_KEY) {
        handleSettingsSync()
      }
    }

    window.addEventListener('smaup-settings-changed', handleSettingsSync)
    window.addEventListener('storage', handleStorageChange)

    return () => {
      if (mediaQuery) {
        try {
          mediaQuery.removeEventListener('change', handleSystemThemeChange)
        } catch {
          mediaQuery.removeListener(handleSystemThemeChange)
        }
      }
      window.removeEventListener('smaup-settings-changed', handleSettingsSync)
      window.removeEventListener('storage', handleStorageChange)
    }
  }, [])

  // Her rota geçişinde seçili dili yeni sayfa içeriğine anında uygula
  useEffect(() => {
    const active = getSavedSettings()
    applyDomLanguage(active.language)
  }, [pathname])

  return null
}
