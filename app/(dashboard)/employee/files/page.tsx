import type { Metadata } from 'next'
import { requireRole } from '@/lib/auth'
import { MediaVaultClient } from '@/components/storage/MediaVaultClient'
import { loadMediaVaultData } from '@/lib/storage-loader'

export const metadata: Metadata = {
  title: 'Medya Kasası – SMAUP',
  description: 'Marka dosyalarına, ham çekimlere ve tasarım teslimlerine doğrudan erişin.',
}

export default async function EmployeeFilesPage() {
  const user = await requireRole('employee')
  if (!user.agencyId) {
    return (
      <div className="mx-auto max-w-2xl py-16 text-center text-sm text-slate-500">
        Ajans eşleşmesi bulunamadı.
      </div>
    )
  }

  const initialData = await loadMediaVaultData({
    role: 'employee',
    userId: user.id,
    agencyId: user.agencyId,
  })

  return (
    <div className="mx-auto max-w-7xl pb-12">
      <MediaVaultClient initialData={initialData} />
    </div>
  )
}
