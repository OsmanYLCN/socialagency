// Çoklu Para Birimi (TRY, USD, EUR, GBP) ve Global Ajans Saat Dilimi Yardımcıları

export type CurrencyCode = 'TRY' | 'USD' | 'EUR' | 'GBP'

export interface CurrencyMeta {
  code: CurrencyCode
  symbol: string
  locale: string
  label: string
  labelEn: string
}

export const SUPPORTED_CURRENCIES: readonly CurrencyMeta[] = [
  { code: 'TRY', symbol: '₺', locale: 'tr-TR', label: 'Türk Lirası (TRY - ₺)', labelEn: 'Turkish Lira (TRY - ₺)' },
  { code: 'USD', symbol: '$', locale: 'en-US', label: 'ABD Doları (USD - $)', labelEn: 'US Dollar (USD - $)' },
  { code: 'EUR', symbol: '€', locale: 'de-DE', label: 'Euro (EUR - €)', labelEn: 'Euro (EUR - €)' },
  { code: 'GBP', symbol: '£', locale: 'en-GB', label: 'İngiliz Sterlini (GBP - £)', labelEn: 'British Pound (GBP - £)' },
] as const

export const CURRENCY_MAP: Record<CurrencyCode, CurrencyMeta> = {
  TRY: SUPPORTED_CURRENCIES[0],
  USD: SUPPORTED_CURRENCIES[1],
  EUR: SUPPORTED_CURRENCIES[2],
  GBP: SUPPORTED_CURRENCIES[3],
}

export const AGENCY_TIMEZONES = [
  { value: 'Europe/Istanbul', label: 'İstanbul (GMT+3)' },
  { value: 'UTC', label: 'UTC (GMT+0)' },
  { value: 'Europe/London', label: 'Londra (GMT+0 / +1)' },
  { value: 'Europe/Berlin', label: 'Berlin / Paris / Amsterdam (GMT+1 / +2)' },
  { value: 'Asia/Dubai', label: 'Dubai (GMT+4)' },
  { value: 'America/New_York', label: 'New York (GMT-5 / -4)' },
  { value: 'America/Chicago', label: 'Chicago (GMT-6 / -5)' },
  { value: 'America/Los_Angeles', label: 'Los Angeles (GMT-8 / -7)' },
  { value: 'America/Toronto', label: 'Toronto (GMT-5 / -4)' },
  { value: 'America/Sao_Paulo', label: 'São Paulo (GMT-3)' },
  { value: 'Asia/Singapore', label: 'Singapur (GMT+8)' },
  { value: 'Asia/Tokyo', label: 'Tokyo (GMT+9)' },
  { value: 'Australia/Sydney', label: 'Sidney (GMT+10 / +11)' },
] as const

export function normalizeCurrency(value?: string | null): CurrencyCode {
  if (!value) return 'TRY'
  const upper = value.trim().toUpperCase()
  if (upper === 'USD' || upper === 'EUR' || upper === 'GBP' || upper === 'TRY') {
    return upper
  }
  return 'TRY'
}

export function normalizeTimezone(value?: string | null): string {
  const trimmed = (value || '').trim()
  if (!trimmed || trimmed.length > 64) return 'Europe/Istanbul'
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: trimmed }).format(new Date())
    return trimmed
  } catch {
    return 'Europe/Istanbul'
  }
}

export function getCurrencySymbol(currency?: string | null): string {
  return CURRENCY_MAP[normalizeCurrency(currency)].symbol
}

export function formatMoney(amount: number, currency?: string | null): string {
  const code = normalizeCurrency(currency)
  const safe = Number.isFinite(amount) ? amount : 0

  if (code === 'TRY') {
    return `${safe.toLocaleString('tr-TR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} ₺`
  }

  const meta = CURRENCY_MAP[code]
  try {
    return new Intl.NumberFormat(meta.locale, {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safe)
  } catch {
    return `${meta.symbol}${safe.toFixed(2)}`
  }
}

export function formatCompactMoney(amount: number, currency?: string | null): string {
  const code = normalizeCurrency(currency)
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0

  if (code === 'TRY') {
    return `${safe.toLocaleString('tr-TR')} ₺`
  }

  const meta = CURRENCY_MAP[code]
  try {
    return new Intl.NumberFormat(meta.locale, {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(safe)
  } catch {
    return `${meta.symbol}${safe}`
  }
}
