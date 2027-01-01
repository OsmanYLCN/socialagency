import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { isAgencyApproved, requireAgencyOwner } from '@/lib/auth'
import { ensureSuperAdminSchema } from '@/lib/super-admin-db'
import { normalizeCurrency } from '@/lib/currency'
import { PendingAgencyGate } from '@/components/dashboard/PendingAgencyGate'
import { CreateEmployeePageForm } from './_components/CreateEmployeePageForm'

export const metadata: Metadata = {
  title: 'Yeni Çalışan & Personel Ekle – SMAUP',
  description: 'Ajans kadronuza yeni bir ekip üyesi ve çalışan hesabı tanımlayın.',
}

export default async function NewEmployeePage() {
  const owner = await requireAgencyOwner()
  if (!isAgencyApproved(owner)) {
    return <PendingAgencyGate moduleName="Çalışan Ekleme" />
  }

  await ensureSuperAdminSchema()
  const agency = await prisma.agencies.findUnique({
    where: { id: owner.agencyId },
    select: { currency: true },
  })

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-12">
      <CreateEmployeePageForm currency={normalizeCurrency(agency?.currency)} />
    </div>
  )
}
