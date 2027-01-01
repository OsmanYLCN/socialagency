import crypto from 'crypto'

export interface MonitoringContext {
  source: string
  digest?: string
  path?: string
  userId?: string
  extra?: Record<string, string | number | boolean | null | undefined>
}

export type MonitoringBackend = 'sentry' | 'webhook' | 'stdout'

export function getErrorMonitoringBackend(): MonitoringBackend {
  if (process.env.SENTRY_DSN?.trim()) return 'sentry'
  if (process.env.ERROR_WEBHOOK_URL?.trim()) return 'webhook'
  return 'stdout'
}

function scrubSensitiveText(input: string, maxLen: number): string {
  return input
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
    .replace(/(password|token|secret|apikey|api_key)\s*[:=]\s*\S+/gi, '$1=[REDACTED]')
    .slice(0, maxLen)
}

function parseSentryDsn(dsn: string): {
  envelopeUrl: string
  publicKey: string
} | null {
  try {
    const parsed = new URL(dsn.trim())
    const publicKey = parsed.username
    const pathParts = parsed.pathname.split('/').filter(Boolean)
    const projectId = pathParts[pathParts.length - 1]
    if (!publicKey || !projectId || !parsed.host) return null
    const prefix = pathParts.slice(0, -1).join('/')
    const basePath = prefix ? `/${prefix}` : ''
    return {
      envelopeUrl: `${parsed.protocol}//${parsed.host}${basePath}/api/${projectId}/envelope/`,
      publicKey,
    }
  } catch {
    return null
  }
}

async function sendToSentry(payload: {
  message: string
  name: string
  stack?: string
  context: MonitoringContext
}): Promise<void> {
  const dsn = process.env.SENTRY_DSN?.trim()
  if (!dsn) return
  const parsed = parseSentryDsn(dsn)
  if (!parsed) return

  const eventId = crypto.randomBytes(16).toString('hex')
  const sentAt = new Date().toISOString()

  const header = JSON.stringify({
    event_id: eventId,
    sent_at: sentAt,
    dsn,
  })
  const itemHeader = JSON.stringify({ type: 'event' })
  const eventBody = JSON.stringify({
    event_id: eventId,
    timestamp: Math.floor(Date.now() / 1000),
    platform: 'javascript',
    level: 'error',
    environment: process.env.VERCEL_ENV || process.env.NODE_ENV || 'production',
    release: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) || undefined,
    tags: {
      source: payload.context.source,
      ...(payload.context.digest ? { digest: payload.context.digest } : {}),
    },
    extra: {
      path: payload.context.path ?? null,
      stack: payload.stack ?? null,
      ...(payload.context.extra ?? {}),
    },
    user: payload.context.userId ? { id: payload.context.userId } : undefined,
    exception: {
      values: [
        {
          type: payload.name,
          value: payload.message,
        },
      ],
    },
  })

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 2500)
  try {
    await fetch(parsed.envelopeUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-sentry-envelope',
        'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${parsed.publicKey}, sentry_client=smaup-monitor/1.0`,
      },
      body: `${header}\n${itemHeader}\n${eventBody}`,
      cache: 'no-store',
      signal: controller.signal,
    })
  } catch {
    // İzleme servisi erişilemezse uygulamayı asla etkileme
  } finally {
    clearTimeout(timeout)
  }
}

async function sendToWebhook(payload: {
  message: string
  name: string
  context: MonitoringContext
  timestamp: string
}): Promise<void> {
  const webhookUrl = process.env.ERROR_WEBHOOK_URL?.trim()
  if (!webhookUrl) return
  if (!/^https?:\/\//i.test(webhookUrl)) return

  const summary = `[SMAUP ERROR] (${payload.context.source}) ${payload.name}: ${payload.message}${
    payload.context.path ? ` | path=${payload.context.path}` : ''
  }${payload.context.digest ? ` | digest=${payload.context.digest}` : ''}`

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 2500)
  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: summary,
        content: summary,
        service: 'smaup',
        timestamp: payload.timestamp,
        error: {
          name: payload.name,
          message: payload.message,
        },
        context: payload.context,
      }),
      cache: 'no-store',
      signal: controller.signal,
    })
  } catch {
    // Webhook erişilemezse sessizce geç
  } finally {
    clearTimeout(timeout)
  }
}

// Sunucu ve istemci kaynaklı beklenmedik hataları yapılandırılmış JSON + opsiyonel Sentry/Webhook'a bildirir
export async function reportServerError(
  error: unknown,
  context: MonitoringContext
): Promise<void> {
  const timestamp = new Date().toISOString()
  const rawName = error instanceof Error ? error.name : 'Error'
  const rawMessage =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : 'Unknown error'
  const rawStack = error instanceof Error && error.stack ? error.stack : undefined

  const name = scrubSensitiveText(rawName || 'Error', 120)
  const message = scrubSensitiveText(rawMessage || 'Unknown error', 1000)
  const stack = rawStack ? scrubSensitiveText(rawStack, 3000) : undefined

  const safeContext: MonitoringContext = {
    source: scrubSensitiveText(context.source || 'unknown', 120),
    digest: context.digest ? scrubSensitiveText(context.digest, 120) : undefined,
    path: context.path ? scrubSensitiveText(context.path, 300) : undefined,
    userId: context.userId ? scrubSensitiveText(context.userId, 64) : undefined,
    extra: context.extra,
  }

  console.error(
    JSON.stringify({
      level: 'error',
      service: 'smaup',
      timestamp,
      name,
      message,
      source: safeContext.source,
      digest: safeContext.digest,
      path: safeContext.path,
      userId: safeContext.userId,
    })
  )

  const tasks: Promise<void>[] = []
  if (process.env.SENTRY_DSN?.trim()) {
    tasks.push(sendToSentry({ message, name, stack, context: safeContext }))
  }
  if (process.env.ERROR_WEBHOOK_URL?.trim()) {
    tasks.push(sendToWebhook({ message, name, context: safeContext, timestamp }))
  }
  if (tasks.length > 0) {
    await Promise.allSettled(tasks)
  }
}
