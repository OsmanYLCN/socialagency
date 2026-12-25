'use client'

import { useState, useRef, useEffect } from 'react'
import { ChevronDown, LogOut, Settings, User } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { logoutAction } from '@/app/actions/auth'
import { getProfileDetailsAction } from '@/app/actions/profile'
import { ROLE_SETTINGS } from '@/lib/constants'
import { getInitials, avatarLoader } from '@/lib/utils'
import { UserProfileModal } from './UserProfileModal'
import { NotificationsPopover } from './NotificationsPopover'
import { VerifiedBadge } from './VerifiedBadge'

const ROLE_BADGE: Record<string, { label: string; textColor: string; colors: string }> = {
  super_admin: {
    label: 'Süper Admin',
    textColor: 'text-rose-600',
    colors: 'bg-rose-50 text-rose-600 border border-rose-200/60',
  },
  agency_owner: {
    label: 'Ajans Sahibi',
    textColor: 'text-indigo-600',
    colors: 'bg-indigo-50 text-indigo-600 border border-indigo-200/60',
  },
  employee: {
    label: 'Çalışan',
    textColor: 'text-emerald-600',
    colors: 'bg-emerald-50 text-emerald-600 border border-emerald-200/60',
  },
  customer: {
    label: 'Müşteri',
    textColor: 'text-amber-600',
    colors: 'bg-amber-50 text-amber-600 border border-amber-200/60',
  },
}

interface TopbarProps {
  userName: string
  role: string
  agencyStatus?: string | null
  agencyVerified?: boolean
  initialEmail?: string
  initialPhone?: string
  initialAvatar?: string
}

// Dashboard üst çubuğunu ve kullanıcı menüsünü gösterir
export function Topbar({
  userName,
  role,
  agencyStatus = null,
  agencyVerified = false,
  initialEmail = '',
  initialPhone = '',
  initialAvatar = '',
}: TopbarProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [modalTab, setModalTab] = useState<'info' | 'password'>('info')

  const [nameOverride, setNameOverride] = useState<string | null>(null)
  const [emailOverride, setEmailOverride] = useState<string | null>(null)
  const [phoneOverride, setPhoneOverride] = useState<string | null>(null)
  const [avatarOverride, setAvatarOverride] = useState<string | null>(null)

  const menuRef = useRef<HTMLDivElement>(null)

  const currentName = nameOverride ?? (userName || 'Ajans Yöneticisi')
  const isGenericDisplayName =
    currentName === 'Platform Yöneticisi' ||
    currentName === 'Ajans Yöneticisi' ||
    currentName === 'Kullanıcı'
  const currentEmail = emailOverride ?? initialEmail
  const currentPhone = phoneOverride ?? initialPhone
  const currentAvatar = avatarOverride ?? initialAvatar

  useEffect(() => {
    if (!initialEmail) {
      getProfileDetailsAction().then((p) => {
        if (p?.email) setEmailOverride(p.email)
        if (p?.phone) setPhoneOverride(p.phone)
        if (p?.avatarUrl !== undefined) setAvatarOverride(p.avatarUrl || '')
        if (p?.fullName && (!userName || userName === 'Kullanıcı' || userName === 'Ajans Yöneticisi')) {
          setNameOverride(p.fullName)
        }
      })
    }
  }, [initialEmail, userName])

  const badge = ROLE_BADGE[role] ?? ROLE_BADGE.agency_owner
  const initials = getInitials(currentName)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleOpenInfoModal = () => {
    setIsOpen(false)
    setModalTab('info')
    setIsModalOpen(true)
  }

  return (
    <>
      <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200/80 bg-white dark:border-[#262a36] dark:bg-[#14161d] px-6">
        <div className="flex flex-1 items-center gap-2">
          {role === 'agency_owner' && agencyVerified && <VerifiedBadge showLabel />}
          {role === 'agency_owner' && agencyStatus === 'pending' && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/90 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
              <span>Onay Bekleniyor (Kısıtlı Mod)</span>
            </span>
          )}
        </div>
        <div className="flex items-center gap-2.5">
          <NotificationsPopover role={role} />

          <Link
            href={ROLE_SETTINGS[role] ?? '/agency/settings'}
            aria-label="Ayarlar"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:border-[#262a36] dark:bg-[#1e212b] dark:text-slate-400 dark:hover:bg-[#252935] dark:hover:text-slate-200 transition-all"
          >
            <Settings className="h-4 w-4" />
          </Link>

          <div className="mx-1 h-5 w-px bg-slate-200 dark:bg-[#262a36]" />

          <div className="relative" ref={menuRef}>
            <button
              id="topbar-user-menu"
              aria-label="Kullanıcı menüsü"
              aria-expanded={isOpen}
              onClick={() => setIsOpen((prev) => !prev)}
              className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-1.5 hover:border-slate-300 hover:bg-slate-100 dark:border-[#262a36] dark:bg-[#1a1d26] dark:hover:border-[#383d4e] dark:hover:bg-[#222632] transition-all cursor-pointer"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-600 text-[11px] font-bold text-white shadow-xs">
                {currentAvatar ? (
                  <Image
                    loader={avatarLoader}
                    src={currentAvatar}
                    alt={currentName}
                    width={32}
                    height={32}
                    unoptimized
                    className="h-full w-full object-cover"
                  />
                ) : (
                  initials
                )}
              </div>
              <div className="text-left hidden sm:block">
                <div className="flex items-center gap-1">
                  <p data-no-translate={isGenericDisplayName ? undefined : 'true'} className="text-xs font-bold leading-none text-slate-900 dark:text-slate-100">{currentName}</p>
                  {role === 'agency_owner' && agencyVerified && <VerifiedBadge size="sm" />}
                </div>
                <p className={`mt-1 text-[11px] font-semibold leading-none ${badge.textColor}`}>
                  {badge.label}
                </p>
              </div>
              <ChevronDown
                className={`h-3.5 w-3.5 text-slate-400 dark:text-slate-500 transition-transform duration-200 ${
                  isOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isOpen && (
              <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xl shadow-slate-900/10 dark:border-[#262a36] dark:bg-[#16181f] dark:shadow-black/60 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                <div className="flex items-start gap-3 p-3 border-b border-slate-100 bg-slate-50/50 dark:border-[#262a36] dark:bg-[#1e212b]/60 rounded-xl mb-1">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-600 text-xs font-bold text-white shadow-xs">
                    {currentAvatar ? (
                      <Image
                        loader={avatarLoader}
                        src={currentAvatar}
                        alt={currentName}
                        width={36}
                        height={36}
                        unoptimized
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      initials
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p data-no-translate={isGenericDisplayName ? undefined : 'true'} className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">{currentName}</p>
                    {currentEmail && (
                      <p data-no-translate="true" className="text-[11px] text-slate-400 dark:text-slate-400 truncate">{currentEmail}</p>
                    )}
                    <span className={`mt-1.5 inline-block rounded-md px-1.5 py-0.5 text-[9px] font-bold tracking-wide ${badge.colors}`}>
                      {badge.label}
                    </span>
                  </div>
                </div>

                <div className="space-y-0.5">
                  <button
                    type="button"
                    onClick={handleOpenInfoModal}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100 transition-colors cursor-pointer"
                  >
                    <User className="h-4 w-4 text-slate-400 dark:text-slate-500" />
                    <span>Kişisel Bilgiler</span>
                  </button>
                </div>

                <div className="my-1 border-t border-slate-100 dark:border-slate-700/60" />

                <form
                  action={logoutAction}
                  onSubmit={() => {
                    try {
                      localStorage.removeItem('smaup_draft_create_task')
                      localStorage.removeItem('smaup_user_settings')
                    } catch {
                      // Depolama erişim hatasını yoksay
                    }
                  }}
                >
                  <button
                    type="submit"
                    id="topbar-logout-button"
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/30 dark:text-rose-400 dark:hover:text-rose-300 transition-colors cursor-pointer"
                  >
                    <LogOut className="h-4 w-4 text-rose-500" />
                    <span>Çıkış Yap</span>
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </header>

      <UserProfileModal
        key={`${isModalOpen}-${modalTab}-${currentName}-${currentEmail}-${currentPhone}-${currentAvatar}`}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        initialTab={modalTab}
        initialData={{
          fullName: currentName,
          email: currentEmail,
          phone: currentPhone,
          role: role,
          avatarUrl: currentAvatar,
        }}
        onProfileUpdated={(newName, newEmail, newPhone, newAvatar) => {
          if (newName) setNameOverride(newName)
          if (newEmail) setEmailOverride(newEmail)
          if (newPhone) setPhoneOverride(newPhone)
          if (newAvatar !== undefined) setAvatarOverride(newAvatar)
        }}
      />
    </>
  )
}
