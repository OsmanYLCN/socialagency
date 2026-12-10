import type { Metadata } from 'next'
import { SettingsShell } from '@/components/dashboard/settings/SettingsShell'
import { requireEmployee } from '@/lib/auth'

export const metadata: Metadata = {
  title: 'Ayarlar – SMAUP',
  description: 'Çalışan arayüz ve bildirim ayarları',
}

export default async function EmployeeSettingsPage() {
  await requireEmployee()
  return <SettingsShell />
}
