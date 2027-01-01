import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { isR2Configured } from '@/lib/storage'
import { isDistributedRateLimitConfigured } from '@/lib/rate-limit'
import { getErrorMonitoringBackend } from '@/lib/monitoring'

export const dynamic = 'force-dynamic'

export async function GET() {
  const startedAt = Date.now()
  let dbOk = false

  try {
    await prisma.$queryRaw`SELECT 1`
    dbOk = true
  } catch {
    dbOk = false
  }

  const latencyMs = Date.now() - startedAt
  const status = dbOk ? 'ok' : 'degraded'

  return NextResponse.json(
    {
      status,
      timestamp: new Date().toISOString(),
      db: {
        connected: dbOk,
        latencyMs,
      },
      services: {
        r2Configured: isR2Configured(),
        rateLimitBackend: isDistributedRateLimitConfigured() ? 'upstash' : 'memory',
        errorMonitoring: getErrorMonitoringBackend(),
      },
    },
    {
      status: dbOk ? 200 : 503,
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    }
  )
}
