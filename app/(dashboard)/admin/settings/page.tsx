import type { Metadata } from 'next'
import { SettingsShell } from '@/components/dashboard/settings/SettingsShell'
import { requireRole } from '@/lib/auth'

export const metadata: Metadata = {
  title: 'Sistem Ayarları – SMAUP',
  description: 'Sistem ve platform ayarları',
}

export default async function AdminSettingsPage() {
  await requireRole('super_admin')
  return <SettingsShell />
}
