'use client'

import { useActionState, useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Pencil,
  Power,
  RefreshCw,
  Search,
  ShieldPlus,
  Trash2,
  X,
} from 'lucide-react'
import {
  adminDeleteUserAction,
  adminResetUserPasswordAction,
  adminRevokeUserSessionsAction,
  adminUpdateUserAction,
  createSuperAdminAction,
  toggleUserActiveStatusAction,
} from '@/app/actions/admin'
import { VerifiedBadge } from '@/components/dashboard/VerifiedBadge'
import { downloadSafeCsv } from '@/lib/csv'
import { generateSecurePassword } from '@/lib/utils'
import { formatDateWithSettings } from '@/lib/settings'

export interface AdminUserItem {
  id: string
  firstName: string
  lastName: string
  fullName: string
  email: string
  phone: string
  role: string
  isActive: boolean
  agencyName: string | null
  agencyVerified: boolean
  brandName: string | null
  createdAt: string | null
  lastSignInAt: string | null
}

interface AdminUsersClientViewProps {
  users: AdminUserItem[]
  currentAdminId: string
}

const ROLE_CONFIG: Record<string, { label: string; className: string }> = {
  super_admin: {
    label: 'Süper Admin',
    className:
      'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300',
  },
  agency_owner: {
    label: 'Ajans Sahibi',
    className:
      'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900/50 dark:bg-indigo-950/40 dark:text-indigo-300',
  },
  employee: {
    label: 'Çalışan',
    className:
      'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300',
  },
  customer: {
    label: 'Müşteri',
    className:
      'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300',
  },
}

export function AdminUsersClientView({ users, currentAdminId }: AdminUsersClientViewProps) {
  const router = useRouter()
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [resetTargetId, setResetTargetId] = useState<string | null>(null)
  const [editTargetId, setEditTargetId] = useState<string | null>(null)
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null)
  const [isAddAdminOpen, setIsAddAdminOpen] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null)
  const [, startTransition] = useTransition()

  const resetTarget = useMemo(
    () => (resetTargetId ? users.find((u) => u.id === resetTargetId) ?? null : null),
    [users, resetTargetId]
  )
  const editTarget = useMemo(
    () => (editTargetId ? users.find((u) => u.id === editTargetId) ?? null : null),
    [users, editTargetId]
  )
  const deleteTarget = useMemo(
    () => (deleteTargetId ? users.find((u) => u.id === deleteTargetId) ?? null : null),
    [users, deleteTargetId]
  )

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr-TR')
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false
      if (statusFilter === 'active' && !u.isActive) return false
      if (statusFilter === 'inactive' && u.isActive) return false
      if (!q) return true
      return (
        u.fullName.toLocaleLowerCase('tr-TR').includes(q) ||
        u.email.toLocaleLowerCase('tr-TR').includes(q) ||
        (u.agencyName ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
        (u.brandName ?? '').toLocaleLowerCase('tr-TR').includes(q)
      )
    })
  }, [users, search, roleFilter, statusFilter])

  const handleToggleStatus = (user: AdminUserItem) => {
    setFeedback(null)
    setBusyId(user.id)
    startTransition(async () => {
      const res = await toggleUserActiveStatusAction(user.id, !user.isActive)
      setBusyId(null)
      if (res.error) {
        setFeedback({ text: res.error, isError: true })
      } else {
        setFeedback({ text: res.message ?? 'Kullanıcı durumu güncellendi.' })
        router.refresh()
      }
    })
  }

  const handleRevokeSessions = (user: AdminUserItem) => {
    if (!window.confirm(`"${user.fullName}" kullanıcısının tüm cihazlardaki oturumlarını kapatmak istiyor musunuz?`)) {
      return
    }
    setFeedback(null)
    setBusyId(user.id)
    startTransition(async () => {
      const res = await adminRevokeUserSessionsAction(user.id)
      setBusyId(null)
      if (res.error) {
        setFeedback({ text: res.error, isError: true })
      } else {
        setFeedback({ text: res.message ?? 'Oturumlar sonlandırıldı.' })
        router.refresh()
      }
    })
  }

  const handleExportCsv = () => {
    downloadSafeCsv(
      'smaup-kullanicilar.csv',
      ['Ad Soyad', 'E-posta', 'Telefon', 'Rol', 'Ajans', 'Marka', 'Durum', 'Kayıt Tarihi', 'Son Giriş'],
      filteredUsers.map((u) => [
        u.fullName,
        u.email,
        u.phone || '-',
        ROLE_CONFIG[u.role]?.label ?? u.role,
        u.agencyName ?? 'Platform Yönetimi',
        u.brandName ?? '-',
        u.isActive ? 'Aktif' : 'Pasif',
        u.createdAt ? formatDateWithSettings(u.createdAt) : '-',
        u.lastSignInAt ? formatDateWithSettings(u.lastSignInAt) : '-',
      ])
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            Kullanıcı Yönetimi
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Tüm kullanıcıları düzenleyin, oturumlarını uzaktan kapatın, şifre sıfırlayın veya yeni Süper Admin ekleyin.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-[#272b37] dark:bg-[#16181f] dark:text-slate-200 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>CSV İndir</span>
          </button>

          <button
            type="button"
            onClick={() => setIsAddAdminOpen(true)}
            className="inline-flex w-fit items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 cursor-pointer"
          >
            <ShieldPlus className="h-4 w-4" />
            <span>Yeni Süper Admin Ekle</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold ${
            feedback.isError
              ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="rounded-lg p-1 hover:bg-black/5 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Filtre Barı */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs sm:flex-row sm:items-center dark:border-[#272b37] dark:bg-[#16181f]">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ad soyad, e-posta, ajans veya marka ara..."
            className="h-9.5 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-xs text-slate-800 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="h-9.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 outline-none cursor-pointer dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-200"
        >
          <option value="all">Tüm Roller ({users.length})</option>
          <option value="super_admin">Süper Admin</option>
          <option value="agency_owner">Ajans Sahibi</option>
          <option value="employee">Çalışan</option>
          <option value="customer">Müşteri</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
          className="h-9.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 outline-none cursor-pointer dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-200"
        >
          <option value="all">Tüm Durumlar</option>
          <option value="active">Aktif Hesaplar</option>
          <option value="inactive">Pasif Hesaplar</option>
        </select>
      </div>

      {/* Tablo */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
        {filteredUsers.length === 0 ? (
          <div className="py-16 text-center text-xs text-slate-500 dark:text-slate-400">
            Eşleşen kullanıcı bulunamadı.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:border-[#272b37] dark:bg-[#14161d]">
                <tr>
                  <th className="px-5 py-3.5">Kullanıcı</th>
                  <th className="px-4 py-3.5">Rol</th>
                  <th className="px-4 py-3.5">Bağlı Ajans / Marka</th>
                  <th className="px-4 py-3.5">Durum</th>
                  <th className="px-4 py-3.5">Kayıt / Son Giriş</th>
                  <th className="px-5 py-3.5 text-right">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#272b37]">
                {filteredUsers.map((user) => {
                  const roleMeta = ROLE_CONFIG[user.role] ?? {
                    label: user.role,
                    className: 'border-slate-200 bg-slate-50 text-slate-700',
                  }
                  const isSelf = user.id === currentAdminId
                  const isBusy = busyId === user.id

                  return (
                    <tr
                      key={user.id}
                      className="transition-colors hover:bg-slate-50/60 dark:hover:bg-[#1a1d25]"
                    >
                      <td className="px-5 py-3.5">
                        <p className="font-bold text-slate-900 dark:text-slate-100">
                          {user.fullName}{' '}
                          {isSelf && (
                            <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-[#222632] dark:text-slate-400">
                              Siz
                            </span>
                          )}
                        </p>
                        <p
                          data-no-translate="true"
                          className="text-[11px] text-slate-500 dark:text-slate-400"
                        >
                          {user.email}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${roleMeta.className}`}
                        >
                          {roleMeta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        {user.agencyName ? (
                          <div className="flex items-center gap-1.5">
                            <span
                              data-no-translate="true"
                              className="font-semibold text-slate-700 dark:text-slate-200"
                            >
                              {user.agencyName}
                            </span>
                            {user.agencyVerified && <VerifiedBadge size="sm" />}
                          </div>
                        ) : (
                          <span className="text-slate-400">Platform Yönetimi</span>
                        )}
                        {user.brandName && (
                          <p className="text-[11px] text-slate-400">Marka: {user.brandName}</p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            user.isActive
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                              : 'bg-slate-100 text-slate-500 dark:bg-[#222632] dark:text-slate-400'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              user.isActive ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                          />
                          {user.isActive ? 'Aktif' : 'Pasif'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <p suppressHydrationWarning>
                          Kayıt: {user.createdAt ? formatDateWithSettings(user.createdAt) : '-'}
                        </p>
                        <p suppressHydrationWarning className="text-slate-400">
                          Son giriş:{' '}
                          {user.lastSignInAt ? formatDateWithSettings(user.lastSignInAt) : 'Yok'}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {(user.role !== 'super_admin' || isSelf) && (
                            <>
                              <button
                                type="button"
                                onClick={() => setEditTargetId(user.id)}
                                title="Bilgileri Düzenle"
                                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-indigo-300 hover:text-indigo-600 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-300 cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setResetTargetId(user.id)}
                                title="Geçici Şifre Tanımla"
                                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-amber-300 hover:text-amber-700 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-300 cursor-pointer"
                              >
                                <KeyRound className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}

                          {!isSelf && (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleRevokeSessions(user)}
                                title="Tüm Cihazlardan Çıkış Yaptır"
                                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-slate-300 hover:text-slate-900 disabled:opacity-50 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-300 cursor-pointer"
                              >
                                <LogOut className="h-3.5 w-3.5" />
                              </button>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleToggleStatus(user)}
                                title={user.isActive ? 'Hesabı Pasife Al' : 'Hesabı Aktifleştir'}
                                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold transition-colors disabled:opacity-50 cursor-pointer ${
                                  user.isActive
                                    ? 'border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300'
                                    : 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
                                }`}
                              >
                                {isBusy ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Power className="h-3.5 w-3.5" />
                                )}
                                <span>{user.isActive ? 'Pasif' : 'Aktif'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => setDeleteTargetId(user.id)}
                                title="Kullanıcıyı Kalıcı Sil"
                                className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Şifre Sıfırlama Modalı */}
      {resetTarget && (
        <AdminResetPasswordModal
          key={resetTarget.id}
          user={resetTarget}
          onClose={() => setResetTargetId(null)}
          onSuccess={(msg) => {
            setResetTargetId(null)
            setFeedback({ text: msg })
            router.refresh()
          }}
        />
      )}

      {/* Kullanıcı Bilgisi Düzenleme Modalı */}
      {editTarget && (
        <AdminEditUserModal
          key={editTarget.id}
          user={editTarget}
          onClose={() => setEditTargetId(null)}
          onSuccess={(msg) => {
            setEditTargetId(null)
            setFeedback({ text: msg })
            router.refresh()
          }}
        />
      )}

      {/* Kullanıcı Kalıcı Silme Modalı */}
      {deleteTarget && (
        <AdminDeleteUserModal
          key={deleteTarget.id}
          user={deleteTarget}
          onClose={() => setDeleteTargetId(null)}
          onSuccess={(msg) => {
            setDeleteTargetId(null)
            setFeedback({ text: msg })
            router.refresh()
          }}
        />
      )}

      {/* Yeni Süper Admin Ekleme Modalı */}
      {isAddAdminOpen && (
        <AddSuperAdminModal
          onClose={() => setIsAddAdminOpen(false)}
          onSuccess={(msg) => {
            setIsAddAdminOpen(false)
            setFeedback({ text: msg })
            router.refresh()
          }}
        />
      )}
    </div>
  )
}

function AdminResetPasswordModal({
  user,
  onClose,
  onSuccess,
}: {
  user: AdminUserItem
  onClose: () => void
  onSuccess: (msg: string) => void
}) {
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [copied, setCopied] = useState(false)

  const [state, formAction, isPending] = useActionState(
    async (
      prev: { success?: boolean; error?: string; message?: string } | null,
      formData: FormData
    ) => {
      const res = await adminResetUserPasswordAction(prev, formData)
      if (res.success) {
        onSuccess(res.message ?? 'Şifre güncellendi.')
      }
      return res
    },
    null
  )

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-[#272b37] dark:bg-[#16181f]">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Geçici Şifre Tanımla
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {user.fullName} ({user.email})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {state?.error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
            {state.error}
          </div>
        )}

        <form action={formAction} className="space-y-4">
          <input type="hidden" name="profile_id" value={user.id} />

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Yeni Şifre
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type={showPw ? 'text' : 'password'}
                  name="new_password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="En az 6 karakter"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-3 pr-9 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((p) => !p)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPassword(generateSecurePassword())
                  setShowPw(true)
                  setCopied(false)
                }}
                title="Güvenli şifre üret"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-300 cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={!password}
                onClick={() => {
                  navigator.clipboard
                    .writeText(password)
                    .then(() => {
                      setCopied(true)
                      setTimeout(() => setCopied(false), 2000)
                    })
                    .catch(() => {})
                }}
                title="Kopyala"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-300 cursor-pointer"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-[#272b37] dark:text-slate-300 cursor-pointer"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Şifreyi Güncelle</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function AddSuperAdminModal({
  onClose,
  onSuccess,
}: {
  onClose: () => void
  onSuccess: (msg: string) => void
}) {
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)

  const [state, formAction, isPending] = useActionState(
    async (
      prev: { success?: boolean; error?: string; message?: string } | null,
      formData: FormData
    ) => {
      const res = await createSuperAdminAction(prev, formData)
      if (res.success) {
        onSuccess(res.message ?? 'Yeni Süper Admin oluşturuldu.')
      }
      return res
    },
    null
  )

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-[#272b37] dark:bg-[#16181f]">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Yeni Süper Admin Tanımla
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Platform yönetim paneline tam erişimli yeni bir yönetici ekleyin.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {state?.error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
            {state.error}
          </div>
        )}

        <form action={formAction} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Ad <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="first_name"
                required
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Soyad <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="last_name"
                required
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              E-posta <span className="text-rose-500">*</span>
            </label>
            <input
              type="email"
              name="email"
              required
              placeholder="yonetici@smaup.com"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Giriş Şifresi <span className="text-rose-500">*</span>
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type={showPw ? 'text' : 'password'}
                  name="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="En az 6 karakter"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-3 pr-9 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((p) => !p)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPassword(generateSecurePassword())
                  setShowPw(true)
                }}
                title="Güvenli şifre üret"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-300 cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-[#272b37] dark:text-slate-300 cursor-pointer"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-500 cursor-pointer"
            >
              {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Yöneticiyi Oluştur</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function AdminEditUserModal({
  user,
  onClose,
  onSuccess,
}: {
  user: AdminUserItem
  onClose: () => void
  onSuccess: (msg: string) => void
}) {
  const [state, formAction, isPending] = useActionState(
    async (
      prev: { success?: boolean; error?: string; message?: string } | null,
      formData: FormData
    ) => {
      const res = await adminUpdateUserAction(prev, formData)
      if (res.success) {
        onSuccess(res.message ?? 'Kullanıcı bilgileri güncellendi.')
      }
      return res
    },
    null
  )

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-[#272b37] dark:bg-[#16181f]">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Kullanıcı Bilgilerini Düzenle
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {state?.error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
            {state.error}
          </div>
        )}

        <form action={formAction} className="space-y-3.5">
          <input type="hidden" name="profile_id" value={user.id} />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Ad <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="first_name"
                required
                defaultValue={user.firstName}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Soyad
              </label>
              <input
                type="text"
                name="last_name"
                defaultValue={user.lastName}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              E-posta <span className="text-rose-500">*</span>
            </label>
            <input
              type="email"
              name="email"
              required
              defaultValue={user.email}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Telefon
            </label>
            <input
              type="tel"
              name="phone"
              maxLength={24}
              defaultValue={user.phone}
              placeholder="+90 5XX XXX XX XX / +1 415 555 0199"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-[#272b37] dark:text-slate-300 cursor-pointer"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Kaydet</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function AdminDeleteUserModal({
  user,
  onClose,
  onSuccess,
}: {
  user: AdminUserItem
  onClose: () => void
  onSuccess: (msg: string) => void
}) {
  const [confirmEmail, setConfirmEmail] = useState('')

  const [state, formAction, isPending] = useActionState(
    async (
      prev: { success?: boolean; error?: string; message?: string } | null,
      formData: FormData
    ) => {
      const res = await adminDeleteUserAction(prev, formData)
      if (res.success) {
        onSuccess(res.message ?? 'Kullanıcı kalıcı olarak silindi.')
      }
      return res
    },
    null
  )

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 shadow-2xl dark:border-rose-900/50 dark:bg-[#16181f]">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Kullanıcıyı Kalıcı Sil
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mb-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <strong>{user.fullName}</strong> ({user.email}) hesabı sistemden kalıcı olarak
          kaldırılacaktır. Üzerindeki görevler iş havuzuna aktarılır.
        </p>

        {state?.error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
            {state.error}
          </div>
        )}

        <form action={formAction} className="space-y-4">
          <input type="hidden" name="profile_id" value={user.id} />

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Onaylamak için e-posta adresini yazın: <span className="font-mono">{user.email}</span>
            </label>
            <input
              type="email"
              name="confirm_email"
              required
              value={confirmEmail}
              onChange={(e) => setConfirmEmail(e.target.value)}
              placeholder={user.email}
              className="h-10 w-full rounded-xl border border-rose-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none focus:border-rose-500 dark:border-rose-900/50 dark:bg-[#1a1d25] dark:text-slate-100"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-[#272b37] dark:text-slate-300 cursor-pointer"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={isPending || confirmEmail.trim().toLowerCase() !== user.email.toLowerCase()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-40 cursor-pointer"
            >
              {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
              <span>Kalıcı Sil</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
