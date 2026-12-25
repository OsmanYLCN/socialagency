import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { requireSuperAdmin } from '@/lib/auth'
import { ensureSuperAdminSchema } from '@/lib/super-admin-db'
import {
  AdminUsersClientView,
  type AdminUserItem,
} from './_components/AdminUsersClientView'

export const metadata: Metadata = {
  title: 'Kullanıcı Yönetimi – SMAUP',
  description: 'Platform genelindeki ajans sahipleri, çalışanlar, müşteriler ve Süper Admin hesaplarını yönetin.',
}

export default async function AdminUsersPage() {
  const currentAdmin = await requireSuperAdmin()
  await ensureSuperAdminSchema()

  const profilesRaw = await prisma.profiles.findMany({
    include: {
      users: { select: { email: true, phone: true, raw_user_meta_data: true, last_sign_in_at: true } },
      agencies: { select: { name: true, status: true, is_verified: true } },
      brands: { select: { name: true } },
    },
    orderBy: [{ created_at: 'desc' }],
    take: 500,
  })

  const users: AdminUserItem[] = profilesRaw.map((p) => {
    const meta =
      p.users?.raw_user_meta_data &&
      typeof p.users.raw_user_meta_data === 'object' &&
      !Array.isArray(p.users.raw_user_meta_data)
        ? (p.users.raw_user_meta_data as Record<string, unknown>)
        : {}
    const phone =
      p.users?.phone || (typeof meta.phone === 'string' ? meta.phone : '') || ''

    return {
      id: p.id,
      firstName: p.first_name ?? '',
      lastName: p.last_name ?? '',
      fullName:
        [p.first_name, p.last_name].filter(Boolean).join(' ') || p.users?.email || 'İsimsiz Kullanıcı',
      email: p.users?.email ?? '-',
      phone,
      role: p.role,
      isActive: p.is_active !== false,
      agencyName: p.agencies?.name ?? null,
      agencyVerified: Boolean(p.agencies?.status === 'approved' && p.agencies?.is_verified),
      brandName: p.brands?.name ?? null,
      createdAt: p.created_at ? p.created_at.toISOString() : null,
      lastSignInAt: p.users?.last_sign_in_at ? p.users.last_sign_in_at.toISOString() : null,
    }
  })

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-12">
      <AdminUsersClientView users={users} currentAdminId={currentAdmin.id} />
    </div>
  )
}
