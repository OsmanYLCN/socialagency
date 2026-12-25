import type { Metadata } from 'next'
import { isAgencyApproved, requireAgencyOwner } from '@/lib/auth'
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

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-12">
      <CreateCustomerPageForm />
    </div>
  )
}
