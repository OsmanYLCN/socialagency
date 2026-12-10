import type { Metadata } from 'next'
import { SettingsShell } from '@/components/dashboard/settings/SettingsShell'
import { requireAgencyOwner } from '@/lib/auth'

export const metadata: Metadata = {
  title: 'Ayarlar – SMAUP',
  description: 'Sistem görünüm ve tercih ayarları',
}

export default async function AgencySettingsPage() {
  await requireAgencyOwner()
  return <SettingsShell />
}
