import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { isAgencyApproved, requireAgencyOwner } from '@/lib/auth'
import { ensureSuperAdminSchema } from '@/lib/super-admin-db'
import { normalizeCurrency } from '@/lib/currency'
import { PendingAgencyGate } from '@/components/dashboard/PendingAgencyGate'
import { CreateCustomerPageForm } from './_components/CreateCustomerPageForm'

export const metadata: Metadata = {
  title: 'Yeni Müşteri & Marka Ekle – SMAUP',
  description: 'Ajansınıza yeni bir kurumsal müşteri hesabı ve marka profili tanımlayın.',
}

export default async function NewCustomerPage() {
  const owner = await requireAgencyOwner()
  if (!isAgencyApproved(owner)) {
    return <PendingAgencyGate moduleName="Müşteri Ekleme" />
  }

  await ensureSuperAdminSchema()
  const agency = await prisma.agencies.findUnique({
    where: { id: owner.agencyId },
    select: { currency: true },
  })

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-12">
      <CreateCustomerPageForm currency={normalizeCurrency(agency?.currency)} />
    </div>
  )
}
