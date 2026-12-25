import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { requireSuperAdmin } from '@/lib/auth'
import { ensureSuperAdminSchema } from '@/lib/super-admin-db'
import {
  AdminActivityClientView,
  type AdminAuditLogItem,
} from './_components/AdminActivityClientView'

export const metadata: Metadata = {
  title: 'İşlem Geçmişi – SMAUP',
  description: 'Süper Admin tarafından gerçekleştirilen tüm ajans, kullanıcı ve duyuru işlemlerinin kaydı.',
}

export default async function AdminActivityPage() {
  await requireSuperAdmin()
  await ensureSuperAdminSchema()

  const logsRaw = await prisma.admin_audit_logs.findMany({
    include: {
      actor: {
        select: {
          first_name: true,
          last_name: true,
          users: { select: { email: true } },
        },
      },
    },
    orderBy: { created_at: 'desc' },
    take: 200,
  })

  const logs: AdminAuditLogItem[] = logsRaw.map((l) => ({
    id: l.id,
    actorName:
      [l.actor.first_name, l.actor.last_name].filter(Boolean).join(' ') ||
      l.actor.users?.email ||
      'Süper Admin',
    actionType: l.action_type,
    targetType: l.target_type,
    targetLabel: l.target_label,
    summary: l.summary,
    createdAt: l.created_at.toISOString(),
  }))

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-12">
      <AdminActivityClientView logs={logs} />
    </div>
  )
}
