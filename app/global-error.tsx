'use client'

import { useEffect } from 'react'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('Global application error:', error)
    fetch('/api/monitoring/error', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source: 'global-error-boundary',
        name: error.name || 'GlobalError',
        message: error.message || 'Unhandled global rendering error',
        digest: error.digest,
        path: typeof window !== 'undefined' ? window.location.pathname : undefined,
      }),
    }).catch(() => {})
  }, [error])

  return (
    <html lang="tr">
      <body className="flex min-h-screen items-center justify-center bg-[#f7f7f5] p-6 font-sans text-slate-900 antialiased dark:bg-[#0c0d10] dark:text-slate-100">
        <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm dark:border-rose-950/60 dark:bg-[#16181f]">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400">
            <span className="text-xl font-bold">!</span>
          </div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Beklenmeyen bir hata oluştu
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            Uygulama yüklenirken teknik bir sorunla karşılaşıldı. Hata otomatik olarak kayıt altına alındı.
          </p>
          {error.digest && (
            <p className="mt-2 font-mono text-[11px] text-slate-400">
              Referans Kodu: {error.digest}
            </p>
          )}
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-700 dark:bg-indigo-600 dark:hover:bg-indigo-500 cursor-pointer"
            >
              Tekrar Dene
            </button>
          </div>
        </div>
      </body>
    </html>
  )
}
