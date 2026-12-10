export type MeetingPlatform = 'google_meet' | 'teams' | 'zoom' | 'other'
export type MeetingStatus = 'requested' | 'scheduled' | 'completed' | 'cancelled' | 'rejected'
export type PlannerBucket =
  | 'genel'
  | 'musteri_gorusmesi'
  | 'icerik_onayi'
  | 'ic_ekip'
  | 'raporlama'

export interface MeetingParticipantDTO {
  id: string
  fullName: string
  role: string
  department?: string | null
}

export interface MeetingItemDTO {
  id: string
  title: string
  description: string | null
  platform: MeetingPlatform
  meetingUrl: string | null
  scheduledAt: string
  durationMinutes: number
  status: MeetingStatus
  plannerBucket: PlannerBucket
  brandId: string | null
  brandName: string | null
  requesterName: string | null
  requestNote: string | null
  rejectionReason: string | null
  participants: MeetingParticipantDTO[]
}

export interface MeetingBrandOption {
  id: string
  name: string
}

export interface MeetingEmployeeOption {
  id: string
  fullName: string
  department?: string | null
  title?: string | null
}

export const MEETING_PLATFORMS: Record<
  MeetingPlatform,
  { label: string; shortLabel: string; badgeCls: string; accentCls: string; placeholder: string }
> = {
  google_meet: {
    label: 'Google Meet',
    shortLabel: 'Meet',
    badgeCls:
      'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/50',
    accentCls: 'border-l-emerald-500',
    placeholder: 'https://meet.google.com/xxx-yyyy-zzz',
  },
  teams: {
    label: 'Microsoft Teams',
    shortLabel: 'Teams',
    badgeCls:
      'bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-900/50',
    accentCls: 'border-l-indigo-500',
    placeholder: 'https://teams.microsoft.com/l/meetup-join/...',
  },
  zoom: {
    label: 'Zoom',
    shortLabel: 'Zoom',
    badgeCls:
      'bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-900/50',
    accentCls: 'border-l-sky-500',
    placeholder: 'https://zoom.us/j/1234567890',
  },
  other: {
    label: 'Diğer Bağlantı',
    shortLabel: 'Online',
    badgeCls:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-[#222632] dark:text-slate-300 dark:border-[#2e3446]',
    accentCls: 'border-l-slate-400',
    placeholder: 'https://...',
  },
}

export const PLANNER_BUCKETS: Array<{ id: PlannerBucket; label: string; dotCls: string }> = [
  { id: 'musteri_gorusmesi', label: 'Müşteri Görüşmesi', dotCls: 'bg-indigo-500' },
  { id: 'icerik_onayi', label: 'İçerik & Revize Onayı', dotCls: 'bg-amber-500' },
  { id: 'ic_ekip', label: 'İç Ekip Sync', dotCls: 'bg-emerald-500' },
  { id: 'raporlama', label: 'Aylık Raporlama', dotCls: 'bg-purple-500' },
  { id: 'genel', label: 'Genel / Planlama', dotCls: 'bg-slate-400' },
]

export const MEETING_STATUS_LABELS: Record<
  MeetingStatus,
  { label: string; badgeCls: string }
> = {
  requested: {
    label: 'Talep Bekliyor',
    badgeCls:
      'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/50',
  },
  scheduled: {
    label: 'Planlandı',
    badgeCls:
      'bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-900/50',
  },
  completed: {
    label: 'Tamamlandı',
    badgeCls:
      'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/50',
  },
  cancelled: {
    label: 'İptal Edildi',
    badgeCls:
      'bg-slate-100 text-slate-600 border-slate-200 dark:bg-[#222632] dark:text-slate-400 dark:border-[#2e3446]',
  },
  rejected: {
    label: 'Reddedildi',
    badgeCls:
      'bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/50',
  },
}
