import type { Metadata } from 'next'
import { SettingsShell } from '@/components/dashboard/settings/SettingsShell'
import { requireRole } from '@/lib/auth'

export const metadata: Metadata = {
  title: 'Ayarlar – SMAUP',
  description: 'Müşteri arayüz ve bildirim ayarları',
}

export default async function CustomerSettingsPage() {
  await requireRole('customer')
  return <SettingsShell />
}
