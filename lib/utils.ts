import type { ImageLoaderProps } from 'next/image'

// Isimden bas harfleri olusturur
export function getInitials(name?: string | null): string {
  if (!name || typeof name !== 'string') return 'KL'
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'KL'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

// next/image icin passthrough loader (harici Supabase URL'leri icin)
export function avatarLoader({ src }: ImageLoaderProps): string {
  return src
}

// Harici bağlantılar için yalnızca güvenli http/https protokollerine izin verir (javascript:/data: XSS koruması)
export function getSafeExternalHref(url?: string | null, allowBareDomain = false): string | null {
  if (!url || typeof url !== 'string') return null
  const trimmed = url.trim()
  if (!trimmed || trimmed.length > 2048) return null

  let candidate = trimmed
  if (!/^https?:\/\//i.test(candidate)) {
    if (!allowBareDomain || /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(candidate)) {
      return null
    }
    candidate = `https://${candidate}`
  }

  try {
    const parsed = new URL(candidate)
    if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || !parsed.hostname) {
      return null
    }
    return parsed.href
  } catch {
    return null
  }
}

// Instagram kullanıcı adını temizleyip güvenli https://instagram.com/... URL'si döner
export function getSafeInstagramHref(rawHandle?: string | null): { href: string; handle: string } | null {
  if (!rawHandle || typeof rawHandle !== 'string') return null
  const trimmed = rawHandle.trim()
  if (!trimmed) return null

  let clean = trimmed
  if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(clean)) {
    try {
      const parsed = new URL(clean)
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
      clean = parsed.pathname.replace(/^\/+|\/+$/g, '').split('/')[0] || ''
    } catch {
      return null
    }
  } else {
    clean = clean.replace(/^@+/, '')
  }

  clean = clean.replace(/[^a-zA-Z0-9._]/g, '').slice(0, 64)
  if (!clean) return null
  return {
    href: `https://instagram.com/${encodeURIComponent(clean)}`,
    handle: clean,
  }
}

// Yerel tarihi YYYY-MM-DD formatinda doner (saat dilimi kaymalarini onler)
export function getLocalDateString(d: Date = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

// Sunucu/Vercel ortaminda UTC kaymalarini onlemek icin Istanbul saat dilimine gore YYYY-MM-DD doner
export function getIstanbulDateString(d: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Istanbul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d)
  } catch {
    return getLocalDateString(d)
  }
}

// Web Crypto API ile kriptografik olarak guvenli rastgele sifre uretir
export function generateSecurePassword(length = 12): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const lower = 'abcdefghjkmnpqrstuvwxyz'
  const digits = '23456789'
  const special = '!@#%&*'
  const all = upper + lower + digits + special

  const randomIndex = (max: number): number => {
    const cryptoObj = globalThis.crypto
    const buf = new Uint32Array(1)
    const limit = Math.floor(0x100000000 / max) * max
    let val = 0
    do {
      cryptoObj.getRandomValues(buf)
      val = buf[0]
    } while (val >= limit)
    return val % max
  }

  const pick = (set: string) => set[randomIndex(set.length)]
  const base = [pick(upper), pick(lower), pick(digits), pick(special)]
  for (let i = base.length; i < length; i++) {
    base.push(pick(all))
  }

  for (let i = base.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1)
    ;[base[i], base[j]] = [base[j], base[i]]
  }
  return base.join('')
}

// Bir gorevin teslim durumunu timezone kaymasi olmadan kesin hesaplar
export function getTaskDueStatus(
  dueDateStr?: string | null,
  status?: string | null,
  referenceDateStr?: string
) {
  const isCompleted = status === 'completed'
  if (!dueDateStr) {
    return { isOverdue: false, isToday: false, isCompleted }
  }
  const todayStr = referenceDateStr || getLocalDateString()
  const dueOnly = dueDateStr.slice(0, 10)

  return {
    isOverdue: !isCompleted && dueOnly < todayStr,
    isToday: !isCompleted && dueOnly === todayStr,
    isCompleted,
  }
}

