import type { Metadata } from 'next'
import { requireRole } from '@/lib/auth'
import { MediaVaultClient } from '@/components/storage/MediaVaultClient'
import { loadMediaVaultData } from '@/lib/storage-loader'

export const metadata: Metadata = {
  title: 'Medya Kasası – SMAUP',
  description: 'Onaylanan içeriklerinizi indirin ve ajansınıza ham fotoğraf/video yükleyin.',
}

export default async function CustomerFilesPage() {
  const user = await requireRole('customer')
  if (!user.agencyId || !user.brandId) {
    return (
      <div className="mx-auto max-w-2xl py-16 text-center text-sm text-slate-500">
        Marka eşleşmesi bulunamadı.
      </div>
    )
  }

  const initialData = await loadMediaVaultData({
    role: 'customer',
    userId: user.id,
    agencyId: user.agencyId,
    brandId: user.brandId,
  })

  return (
    <div className="mx-auto max-w-7xl pb-12">
      <MediaVaultClient initialData={initialData} />
    </div>
  )
}
