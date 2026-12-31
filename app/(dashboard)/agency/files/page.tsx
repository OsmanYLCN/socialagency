import type { Metadata } from 'next'
import { isAgencyApproved, requireAgencyOwner } from '@/lib/auth'
import { PendingAgencyGate } from '@/components/dashboard/PendingAgencyGate'
import { MediaVaultClient } from '@/components/storage/MediaVaultClient'
import { loadMediaVaultData } from '@/lib/storage-loader'

export const metadata: Metadata = {
  title: 'Medya Kasası – SMAUP',
  description: 'Ajans ve marka dosyalarınızı, videolarınızı ve tasarımlarınızı tek kasada güvenle saklayın.',
}

export default async function AgencyFilesPage() {
  const user = await requireAgencyOwner()

  if (!isAgencyApproved(user)) {
    return <PendingAgencyGate moduleName="Medya Kasası" />
  }

  const initialData = await loadMediaVaultData({
    role: 'agency_owner',
    userId: user.id,
    agencyId: user.agencyId,
  })

  return (
    <div className="mx-auto max-w-7xl pb-12">
      <MediaVaultClient initialData={initialData} />
    </div>
  )
}
