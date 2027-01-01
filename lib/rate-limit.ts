import { headers } from 'next/headers'

export interface RateLimitOptions {
  key: string
  limit: number
  windowSeconds: number
}

export interface RateLimitResult {
  allowed: boolean
  remaining: number
  retryAfterSeconds: number
  backend: 'upstash' | 'memory'
}

interface MemoryBucket {
  count: number
  resetAt: number
}

const MAX_MEMORY_BUCKETS = 5000

const globalForRateLimit = globalThis as unknown as {
  __smaupRateLimitStore?: Map<string, MemoryBucket>
}

function getMemoryStore(): Map<string, MemoryBucket> {
  if (!globalForRateLimit.__smaupRateLimitStore) {
    globalForRateLimit.__smaupRateLimitStore = new Map()
  }
  return globalForRateLimit.__smaupRateLimitStore
}

export function isDistributedRateLimitConfigured(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL?.trim() &&
      process.env.UPSTASH_REDIS_REST_TOKEN?.trim()
  )
}

export async function getClientIp(): Promise<string> {
  try {
    const h = await headers()
    const cfIp = h.get('cf-connecting-ip')?.trim()
    if (cfIp) return cfIp.slice(0, 64)

    const realIp = h.get('x-real-ip')?.trim()
    if (realIp) return realIp.slice(0, 64)

    const forwarded = h.get('x-forwarded-for')
    if (forwarded) {
      const first = forwarded.split(',')[0]?.trim()
      if (first) return first.slice(0, 64)
    }
  } catch {
    // Request headers erişilemezse (ör. statik bağlam) güvenli varsayılana düş
  }
  return 'unknown'
}

function checkMemoryRateLimit(opts: RateLimitOptions): RateLimitResult {
  const store = getMemoryStore()
  const now = Date.now()

  // Bellek şişmesini önlemek için süresi dolmuş kayıtları temizle
  if (store.size > MAX_MEMORY_BUCKETS) {
    for (const [k, v] of store.entries()) {
      if (v.resetAt <= now) {
        store.delete(k)
      }
    }
    if (store.size > MAX_MEMORY_BUCKETS) {
      const oldestKey = store.keys().next().value
      if (oldestKey) store.delete(oldestKey)
    }
  }

  const existing = store.get(opts.key)
  if (!existing || existing.resetAt <= now) {
    const resetAt = now + opts.windowSeconds * 1000
    store.set(opts.key, { count: 1, resetAt })
    return {
      allowed: true,
      remaining: Math.max(0, opts.limit - 1),
      retryAfterSeconds: opts.windowSeconds,
      backend: 'memory',
    }
  }

  existing.count += 1
  const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000))
  const allowed = existing.count <= opts.limit

  return {
    allowed,
    remaining: Math.max(0, opts.limit - existing.count),
    retryAfterSeconds,
    backend: 'memory',
  }
}

async function checkUpstashRateLimit(opts: RateLimitOptions): Promise<RateLimitResult | null> {
  const baseUrl = process.env.UPSTASH_REDIS_REST_URL?.trim().replace(/\/+$/, '')
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim()
  if (!baseUrl || !token) return null

  const redisKey = `smaup:rl:${opts.key}`
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 2500)

  try {
    const res = await fetch(`${baseUrl}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['INCR', redisKey],
        ['TTL', redisKey],
      ]),
      cache: 'no-store',
      signal: controller.signal,
    })

    if (!res.ok) return null
    const data = (await res.json()) as Array<{ result?: number | string }>
    const count = Number(data?.[0]?.result ?? 0)
    let ttl = Number(data?.[1]?.result ?? -1)

    if (!Number.isFinite(count) || count <= 0) return null

    if (ttl < 0) {
      ttl = opts.windowSeconds
      await fetch(`${baseUrl}/expire/${encodeURIComponent(redisKey)}/${opts.windowSeconds}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
        signal: controller.signal,
      }).catch(() => {})
    }

    return {
      allowed: count <= opts.limit,
      remaining: Math.max(0, opts.limit - count),
      retryAfterSeconds: Math.max(1, Math.ceil(ttl)),
      backend: 'upstash',
    }
  } catch {
    return null
  } finally {
    clearTimeout(timeout)
  }
}

// Upstash Redis varsa dağıtık (multi-instance), yoksa süreç içi bellek tabanlı hız sınırlandırıcı
export async function checkRateLimit(opts: RateLimitOptions): Promise<RateLimitResult> {
  if (isDistributedRateLimitConfigured()) {
    const upstashRes = await checkUpstashRateLimit(opts)
    if (upstashRes) return upstashRes
  }
  return checkMemoryRateLimit(opts)
}

export function formatRateLimitMessage(retryAfterSeconds: number): string {
  if (retryAfterSeconds >= 60) {
    const mins = Math.ceil(retryAfterSeconds / 60)
    return `Çok fazla istek gönderildi. Lütfen ${mins} dakika sonra tekrar deneyin.`
  }
  return `Çok fazla istek gönderildi. Lütfen ${Math.max(1, retryAfterSeconds)} saniye sonra tekrar deneyin.`
}
