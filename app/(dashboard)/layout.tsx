import type { Metadata } from 'next'
import { Suspense } from 'react'
import { cookies } from 'next/headers'
import { AlertTriangle, Info, CheckCircle2, Wrench, LogOut } from 'lucide-react'
import { requireAuthenticatedUser } from '@/lib/auth'
import { getPlatformSettings } from '@/lib/platform-settings'
import { logoutAction } from '@/app/actions/auth'
import { Sidebar } from '@/components/dashboard/Sidebar'
import { Topbar } from '@/components/dashboard/Topbar'
import { RouteProgressBar } from '@/components/dashboard/RouteProgressBar'

export const metadata: Metadata = {
  title: 'Panel – SMAUP',
  description: 'B2B Sosyal Medya Ajans Yönetim Paneli',
}

// Ortak dashboard düzenini oluşturur
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [user, platformSettings] = await Promise.all([
    requireAuthenticatedUser(),
    getPlatformSettings(),
  ])
  const cookieStore = await cookies()
  const userRole = user.role
  const userName =
    [user.firstName, user.lastName].filter(Boolean).join(' ') ||
    cookieStore.get('user-name')?.value ||
    ''
  const userEmail = user.email || cookieStore.get('user-email')?.value || ''
  const userPhone = user.phone || cookieStore.get('user-phone')?.value || ''
  const userAvatar = cookieStore.get('user-avatar')?.value ?? ''

  // Bakım modu aktifse Süper Admin dışındaki tüm kullanıcıları bilgilendirme ekranında tut
  if (platformSettings.maintenanceMode && userRole !== 'super_admin') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-[#0e1015]">
        <div className="w-full max-w-lg rounded-3xl border border-amber-200/80 bg-white p-8 sm:p-10 text-center shadow-xl dark:border-amber-900/40 dark:bg-[#16181f]">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-400">
            <Wrench className="h-8 w-8" />
          </div>
          <h1 className="text-xl font-black tracking-tight text-slate-900 sm:text-2xl dark:text-slate-100">
            Planlı Bakım Çalışması
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {platformSettings.maintenanceMessage}
          </p>
          <div className="mt-7 flex justify-center">
            <form action={logoutAction}>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-200 cursor-pointer"
              >
                <LogOut className="h-4 w-4 text-rose-500" />
                <span>Oturumu Kapat</span>
              </button>
            </form>
          </div>
        </div>
      </main>
    )
  }

  const bannerClasses: Record<string, string> = {
    info: 'border-indigo-200/80 bg-indigo-50 text-indigo-800 dark:border-indigo-900/50 dark:bg-indigo-950/40 dark:text-indigo-200',
    warning:
      'border-amber-200/80 bg-amber-50 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200',
    success:
      'border-emerald-200/80 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-200',
    danger:
      'border-rose-200/80 bg-rose-50 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-200',
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-50 dark:bg-[#0e1015] transition-colors duration-150">
      <Suspense fallback={null}>
        <RouteProgressBar />
      </Suspense>
      <Sidebar
        role={userRole}
        agencyStatus={user.agencyStatus}
        agencyVerified={user.agencyVerified}
      />

      <div className="flex flex-1 flex-col overflow-hidden">
        <Topbar
          userName={userName}
          role={userRole}
          agencyStatus={user.agencyStatus}
          agencyVerified={user.agencyVerified}
          initialEmail={userEmail}
          initialPhone={userPhone}
          initialAvatar={userAvatar}
        />

        {platformSettings.maintenanceMode && userRole === 'super_admin' && (
          <div className="flex items-center justify-center gap-2 border-b border-amber-300 bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200">
            <Wrench className="h-3.5 w-3.5 shrink-0" />
            <span>Bakım Modu Aktif — Şu anda sisteme yalnızca Süper Admin hesapları erişebiliyor.</span>
          </div>
        )}

        {platformSettings.bannerEnabled && platformSettings.bannerText && (
          <div
            className={`flex items-center justify-center gap-2 border-b px-4 py-2 text-xs font-semibold ${
              bannerClasses[platformSettings.bannerType] ?? bannerClasses.info
            }`}
          >
            {platformSettings.bannerType === 'warning' || platformSettings.bannerType === 'danger' ? (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            ) : platformSettings.bannerType === 'success' ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <Info className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>{platformSettings.bannerText}</span>
          </div>
        )}

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  )
}
