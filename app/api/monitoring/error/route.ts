import { NextResponse } from 'next/server'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'
import { reportServerError } from '@/lib/monitoring'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const ip = await getClientIp()
  const rl = await checkRateLimit({
    key: `monitoring:error:${ip}`,
    limit: 20,
    windowSeconds: 60,
  })
  if (!rl.allowed) {
    return NextResponse.json({ ok: false, error: 'rate_limited' }, { status: 429 })
  }

  try {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ ok: false, error: 'invalid_payload' }, { status: 400 })
    }

    const message =
      typeof body.message === 'string' && body.message.trim()
        ? body.message.trim().slice(0, 800)
        : 'Client rendering error'
    const name =
      typeof body.name === 'string' && body.name.trim()
        ? body.name.trim().slice(0, 120)
        : 'ClientError'
    const source =
      typeof body.source === 'string' && body.source.trim()
        ? body.source.trim().slice(0, 120)
        : 'client-boundary'
    const digest =
      typeof body.digest === 'string' && body.digest.trim()
        ? body.digest.trim().slice(0, 120)
        : undefined
    const path =
      typeof body.path === 'string' && body.path.trim()
        ? body.path.trim().slice(0, 300)
        : undefined

    const syntheticError = new Error(message)
    syntheticError.name = name

    await reportServerError(syntheticError, {
      source,
      digest,
      path,
    })

    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 })
  }
}
