export function getFormString(formData: FormData, field: string): string {
  const value = formData.get(field)
  return typeof value === 'string' ? value.trim() : ''
}

export function validateEmail(value: string): string | null {
  if (!value) return 'E-posta adresi zorunludur.'
  if (value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    return 'Geçerli bir e-posta adresi girilmelidir.'
  }
  return null
}

export function validatePassword(value: string, label = 'Şifre'): string | null {
  if (!value) return `${label} zorunludur.`
  if (value.length < 6) return `${label} en az 6 karakter olmalıdır.`
  if (value.length > 128) return `${label} en fazla 128 karakter olabilir.`
  return null
}

export function parseNonNegativeNumber(
  value: string,
  label: string,
  max = 99_999_999.99
): number | string {
  if (!value) return 0
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed < 0) {
    return `${label} geçerli ve negatif olmayan bir sayı olmalıdır.`
  }
  if (parsed > max) {
    return `${label} en fazla ${max.toLocaleString('tr-TR')} olabilir.`
  }
  return parsed
}

export function validateHttpUrl(
  value: string,
  label = 'Bağlantı',
  allowBareDomain = false
): string | null {
  if (!value) return null
  if (value.length > 2048) {
    return `${label} adresi en fazla 2048 karakter olabilir.`
  }

  let candidate = value.trim()
  const hasExplicitHttp = /^https?:\/\//i.test(candidate)
  if (!hasExplicitHttp) {
    if (!allowBareDomain) {
      return `${label} adresi yalnızca http:// veya https:// ile başlamalıdır.`
    }
    // Şema prefix'i (javascript:, data:, http:alert vb.) taşımıyorsa alan adı olarak https:// ekle
    if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(candidate)) {
      return `${label} adresi yalnızca http:// veya https:// protokolünü destekler.`
    }
    candidate = `https://${candidate}`
  }

  try {
    const parsed = new URL(candidate)
    if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || !parsed.hostname) {
      return `${label} adresi yalnızca http:// veya https:// ile başlamalıdır.`
    }
    return null
  } catch {
    return `${label} için geçerli bir URL (https://...) girilmelidir.`
  }
}

export function normalizeHttpUrl(value: string, allowBareDomain = false): string {
  const trimmed = value.trim()
  if (!trimmed) return ''
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (allowBareDomain && !/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed)) {
    return `https://${trimmed}`
  }
  return trimmed
}

export function isValidUuid(value?: string | null): value is string {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.trim())
  )
}

export function parsePageNumber(raw?: string | null): number {
  if (!raw) return 1
  const parsed = Number.parseInt(raw, 10)
  return Number.isFinite(parsed) && parsed >= 1 ? Math.min(parsed, 10000) : 1
}

export function sanitizeInstagramHandle(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ''
  // Tam Instagram URL'si girildiyse kullanıcı adını güvenli çıkar veya geçersiz protokolleri reddet
  if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed)) {
    try {
      const parsed = new URL(trimmed)
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return ''
      const cleanPath = parsed.pathname.replace(/^\/+|\/+$/g, '').split('/')[0] || ''
      return cleanPath.replace(/[^a-zA-Z0-9._]/g, '').slice(0, 64)
    } catch {
      return ''
    }
  }
  return trimmed.replace(/^@+/, '').replace(/[^a-zA-Z0-9._]/g, '').slice(0, 64)
}

export function validateDate(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return 'Geçerli bir tarih seçilmelidir.'
  }

  const date = new Date(`${value}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    return 'Geçerli bir tarih seçilmelidir.'
  }

  return null
}

// Uluslararası E.164 (+1, +44, +49, +90 vb.) ve Türkiye yerel cep telefonu formatlarını normalize eder
export function normalizePhone(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ''

  let cleaned = trimmed.replace(/[\s\-().]/g, '')
  if (cleaned.startsWith('00')) {
    cleaned = `+${cleaned.slice(2)}`
  }

  if (cleaned.startsWith('+')) {
    const digits = cleaned.slice(1).replace(/\D/g, '').slice(0, 15)
    return digits ? `+${digits}` : ''
  }

  const digits = cleaned.replace(/\D/g, '')
  if (!digits) return ''

  // Türkiye mobil numaraları için geriye dönük tam uyumluluk (5XXXXXXXXX veya 05XXXXXXXXX -> +905XXXXXXXXX)
  if (/^5\d{9}$/.test(digits)) {
    return `+90${digits}`
  }
  if (/^05\d{9}$/.test(digits)) {
    return `+90${digits.slice(1)}`
  }
  if (/^905\d{9}$/.test(digits)) {
    return `+${digits}`
  }

  return digits.slice(0, 15)
}

// Form girişlerinde kullanıcının +, rakam, boşluk, tire ve parantez yazmasına izin verir
export function sanitizePhoneInput(value: string): string {
  const cleaned = value.replace(/[^\d+\s\-()]/g, '')
  const hasPlus = cleaned.startsWith('+')
  const rest = cleaned.replace(/\+/g, '')
  return (hasPlus ? `+${rest}` : rest).slice(0, 24)
}

export function validatePhone(value: string): string | null {
  if (!value || !value.trim()) return null
  const normalized = normalizePhone(value)
  if (!normalized) {
    return 'Geçerli bir telefon numarası girin (örn. +90 5XX XXX XX XX veya +1 415 555 0199).'
  }
  if (normalized.startsWith('+')) {
    if (!/^\+[1-9]\d{6,14}$/.test(normalized)) {
      return 'Uluslararası telefon numarası ülke kodu dahil 7 ile 15 rakam arasında olmalıdır (örn. +90 5XX XXX XX XX).'
    }
    return null
  }
  if (!/^\d{7,15}$/.test(normalized)) {
    return 'Telefon numarası 7 ile 15 rakam arasında olmalıdır (örn. +90 5XX XXX XX XX).'
  }
  return null
}

// Geriye dönük uyumluluk için mevcut importları koruyan takma adlar
export function normalizeTurkishPhone(value: string): string {
  return normalizePhone(value)
}

export function validateTurkishPhone(value: string): string | null {
  return validatePhone(value)
}
