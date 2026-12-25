'use client'

import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Activity,
  AlertTriangle,
  Briefcase,
  CheckSquare,
  Download,
  ExternalLink,
  Search,
  Trash2,
  Video,
} from 'lucide-react'
import {
  adminDeleteBrandAction,
  adminDeleteMeetingAction,
  adminDeleteTaskAction,
} from '@/app/actions/admin'
import { VerifiedBadge } from '@/components/dashboard/VerifiedBadge'
import { downloadSafeCsv } from '@/lib/csv'
import { formatDateWithSettings } from '@/lib/settings'

export interface AdminOpsAgencyOption {
  id: string
  name: string
}

export interface AdminOpsBrandItem {
  id: string
  name: string
  monthlyFee: number
  agencyId: string
  agencyName: string
  agencyVerified: boolean
  contactName: string
  contactEmail: string
  tasksCount: number
  createdAt: string | null
}

export interface AdminOpsTaskItem {
  id: string
  agencyId: string
  agencyName: string
  brandName: string
  assigneeName: string
  platform: string
  content: string
  status: string
  dueDate: string
  isOverdue: boolean
}

export interface AdminOpsMeetingItem {
  id: string
  agencyId: string
  agencyName: string
  brandName: string
  title: string
  platform: string
  status: string
  scheduledAt: string
}

type OpsTab = 'brands' | 'tasks' | 'meetings'

const TASK_STATUS_META: Record<string, { label: string; cls: string }> = {
  unassigned: {
    label: 'Atanmadı',
    cls: 'border-slate-200 bg-slate-50 text-slate-600 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-300',
  },
  in_progress: {
    label: 'Üretimde',
    cls: 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/50 dark:bg-blue-950/40 dark:text-blue-300',
  },
  pending_approval: {
    label: 'Onayda',
    cls: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300',
  },
  revision_requested: {
    label: 'Revize',
    cls: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300',
  },
  completed: {
    label: 'Tamamlandı',
    cls: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300',
  },
}

const MEETING_STATUS_META: Record<string, { label: string; cls: string }> = {
  scheduled: {
    label: 'Planlandı',
    cls: 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900/50 dark:bg-indigo-950/40 dark:text-indigo-300',
  },
  requested: {
    label: 'Talep Edildi',
    cls: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300',
  },
  completed: {
    label: 'Tamamlandı',
    cls: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300',
  },
  cancelled: {
    label: 'İptal',
    cls: 'border-slate-200 bg-slate-50 text-slate-600 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-400',
  },
}

const MEETING_PLATFORM_LABEL: Record<string, string> = {
  google_meet: 'Google Meet',
  teams: 'Microsoft Teams',
  zoom: 'Zoom',
  in_person: 'Yüz Yüze',
  other: 'Diğer',
}

function formatMoney(amount: number): string {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    maximumFractionDigits: 0,
  }).format(amount)
}

function formatMeetingTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('tr-TR', {
      timeZone: 'Europe/Istanbul',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso))
  } catch {
    return ''
  }
}

export function AdminOperationsClientView({
  agencies,
  brands,
  tasks,
  meetings,
}: {
  agencies: AdminOpsAgencyOption[]
  brands: AdminOpsBrandItem[]
  tasks: AdminOpsTaskItem[]
  meetings: AdminOpsMeetingItem[]
}) {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<OpsTab>('brands')
  const [search, setSearch] = useState('')
  const [agencyFilter, setAgencyFilter] = useState<string>('all')
  const [taskFilter, setTaskFilter] = useState<string>('all')
  const [meetingFilter, setMeetingFilter] = useState<string>('all')
  const [isPending, startTransition] = useTransition()
  const [busyId, setBusyId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const overdueCount = useMemo(() => tasks.filter((t) => t.isOverdue).length, [tasks])

  const filteredBrands = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr-TR')
    return brands.filter((b) => {
      if (agencyFilter !== 'all' && b.agencyId !== agencyFilter) return false
      if (!q) return true
      return (
        b.name.toLocaleLowerCase('tr-TR').includes(q) ||
        b.agencyName.toLocaleLowerCase('tr-TR').includes(q) ||
        b.contactName.toLocaleLowerCase('tr-TR').includes(q) ||
        b.contactEmail.toLocaleLowerCase('tr-TR').includes(q)
      )
    })
  }, [brands, agencyFilter, search])

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr-TR')
    return tasks.filter((t) => {
      if (agencyFilter !== 'all' && t.agencyId !== agencyFilter) return false
      if (taskFilter === 'overdue' && !t.isOverdue) return false
      if (taskFilter !== 'all' && taskFilter !== 'overdue' && t.status !== taskFilter) return false
      if (!q) return true
      return (
        t.brandName.toLocaleLowerCase('tr-TR').includes(q) ||
        t.agencyName.toLocaleLowerCase('tr-TR').includes(q) ||
        t.assigneeName.toLocaleLowerCase('tr-TR').includes(q) ||
        t.content.toLocaleLowerCase('tr-TR').includes(q) ||
        t.platform.toLocaleLowerCase('tr-TR').includes(q)
      )
    })
  }, [tasks, agencyFilter, taskFilter, search])

  const filteredMeetings = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr-TR')
    return meetings.filter((m) => {
      if (agencyFilter !== 'all' && m.agencyId !== agencyFilter) return false
      if (meetingFilter !== 'all' && m.status !== meetingFilter) return false
      if (!q) return true
      return (
        m.title.toLocaleLowerCase('tr-TR').includes(q) ||
        m.agencyName.toLocaleLowerCase('tr-TR').includes(q) ||
        m.brandName.toLocaleLowerCase('tr-TR').includes(q)
      )
    })
  }, [meetings, agencyFilter, meetingFilter, search])

  function handleDeleteBrand(brand: AdminOpsBrandItem) {
    if (
      !window.confirm(
        `"${brand.name}" markasını (${brand.agencyName}), bağlı müşteri hesabını ve tüm görevlerini kalıcı olarak silmek istediğinize emin misiniz?`
      )
    ) {
      return
    }
    setFeedback(null)
    setBusyId(brand.id)
    startTransition(async () => {
      const res = await adminDeleteBrandAction(brand.id)
      setBusyId(null)
      if (res.error) {
        setFeedback({ type: 'error', text: res.error })
      } else {
        setFeedback({ type: 'success', text: res.message ?? 'Marka silindi.' })
        router.refresh()
      }
    })
  }

  function handleDeleteTask(task: AdminOpsTaskItem) {
    if (
      !window.confirm(
        `"${task.brandName} – ${task.content}" görevini (${task.agencyName}) kalıcı olarak silmek istiyor musunuz?`
      )
    ) {
      return
    }
    setFeedback(null)
    setBusyId(task.id)
    startTransition(async () => {
      const res = await adminDeleteTaskAction(task.id)
      setBusyId(null)
      if (res.error) {
        setFeedback({ type: 'error', text: res.error })
      } else {
        setFeedback({ type: 'success', text: res.message ?? 'Görev silindi.' })
        router.refresh()
      }
    })
  }

  function handleDeleteMeeting(meeting: AdminOpsMeetingItem) {
    if (
      !window.confirm(
        `"${meeting.title}" toplantısını (${meeting.agencyName}) kalıcı olarak silmek istiyor musunuz?`
      )
    ) {
      return
    }
    setFeedback(null)
    setBusyId(meeting.id)
    startTransition(async () => {
      const res = await adminDeleteMeetingAction(meeting.id)
      setBusyId(null)
      if (res.error) {
        setFeedback({ type: 'error', text: res.error })
      } else {
        setFeedback({ type: 'success', text: res.message ?? 'Toplantı silindi.' })
        router.refresh()
      }
    })
  }

  function handleExportCsv() {
    if (activeTab === 'brands') {
      downloadSafeCsv(
        'smaup-markalar.csv',
        ['Marka', 'Ajans', 'Müşteri Yetkilisi', 'E-posta', 'Aylık Ücret (TRY)', 'Görev Sayısı', 'Oluşturulma'],
        filteredBrands.map((b) => [
          b.name,
          b.agencyName,
          b.contactName,
          b.contactEmail,
          b.monthlyFee,
          b.tasksCount,
          b.createdAt ? formatDateWithSettings(b.createdAt) : '-',
        ])
      )
      return
    }
    if (activeTab === 'tasks') {
      downloadSafeCsv(
        'smaup-gorevler.csv',
        ['Ajans', 'Marka', 'Platform', 'İçerik', 'Sorumlu', 'Durum', 'Gecikmiş', 'Teslim Tarihi'],
        filteredTasks.map((t) => [
          t.agencyName,
          t.brandName,
          t.platform,
          t.content,
          t.assigneeName,
          TASK_STATUS_META[t.status]?.label ?? t.status,
          t.isOverdue ? 'Evet' : 'Hayır',
          formatDateWithSettings(t.dueDate),
        ])
      )
      return
    }
    downloadSafeCsv(
      'smaup-toplantilar.csv',
      ['Ajans', 'Marka / Tür', 'Başlık', 'Platform', 'Durum', 'Tarih', 'Saat'],
      filteredMeetings.map((m) => [
        m.agencyName,
        m.brandName,
        m.title,
        MEETING_PLATFORM_LABEL[m.platform] ?? m.platform,
        MEETING_STATUS_META[m.status]?.label ?? m.status,
        formatDateWithSettings(m.scheduledAt),
        formatMeetingTime(m.scheduledAt),
      ])
    )
  }

  return (
    <div className="space-y-6">
      {/* Üst Başlık */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400">
            <Activity className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            Operasyon & Gözetim
          </h1>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex w-fit items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 dark:border-[#272b37] dark:bg-[#16181f] dark:text-slate-200 dark:hover:bg-[#1e212b]"
        >
          <Download className="h-4 w-4" />
          <span>Aktif Sekmeyi CSV İndir</span>
        </button>
      </div>

      {/* Özet KPI Kartları */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveTab('brands')}
          className={`flex items-center gap-4 rounded-2xl border px-5 py-4 text-left shadow-xs transition-all ${
            activeTab === 'brands'
              ? 'border-indigo-300 bg-indigo-50/40 dark:border-indigo-700 dark:bg-indigo-950/20'
              : 'border-slate-200/80 bg-white hover:border-slate-300 dark:border-[#272b37] dark:bg-[#16181f]'
          }`}
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
            <Briefcase className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Markalar
            </p>
            <p className="mt-0.5 text-2xl font-black tabular-nums text-slate-900 dark:text-slate-100">
              {brands.length}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('tasks')
            setTaskFilter('all')
          }}
          className={`flex items-center gap-4 rounded-2xl border px-5 py-4 text-left shadow-xs transition-all ${
            activeTab === 'tasks' && taskFilter !== 'overdue'
              ? 'border-sky-300 bg-sky-50/40 dark:border-sky-700 dark:bg-sky-950/20'
              : 'border-slate-200/80 bg-white hover:border-slate-300 dark:border-[#272b37] dark:bg-[#16181f]'
          }`}
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400">
            <CheckSquare className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Son Görevler
            </p>
            <p className="mt-0.5 text-2xl font-black tabular-nums text-slate-900 dark:text-slate-100">
              {tasks.length}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('tasks')
            setTaskFilter('overdue')
          }}
          className={`flex items-center gap-4 rounded-2xl border px-5 py-4 text-left shadow-xs transition-all ${
            activeTab === 'tasks' && taskFilter === 'overdue'
              ? 'border-rose-300 bg-rose-50/50 dark:border-rose-700 dark:bg-rose-950/30'
              : 'border-slate-200/80 bg-white hover:border-rose-200 dark:border-[#272b37] dark:bg-[#16181f]'
          }`}
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-rose-500">
              Geciken Görev
            </p>
            <p className="mt-0.5 text-2xl font-black tabular-nums text-slate-900 dark:text-slate-100">
              {overdueCount}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('meetings')}
          className={`flex items-center gap-4 rounded-2xl border px-5 py-4 text-left shadow-xs transition-all ${
            activeTab === 'meetings'
              ? 'border-emerald-300 bg-emerald-50/40 dark:border-emerald-700 dark:bg-emerald-950/20'
              : 'border-slate-200/80 bg-white hover:border-slate-300 dark:border-[#272b37] dark:bg-[#16181f]'
          }`}
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
            <Video className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Toplantılar
            </p>
            <p className="mt-0.5 text-2xl font-black tabular-nums text-slate-900 dark:text-slate-100">
              {meetings.length}
            </p>
          </div>
        </button>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-semibold ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Sekme & Filtre Çubuğu */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-3 dark:border-[#272b37]">
          <button
            type="button"
            onClick={() => setActiveTab('brands')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
              activeTab === 'brands'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-[#1e212b] dark:text-slate-300 dark:hover:bg-[#272b37]'
            }`}
          >
            <Briefcase className="h-3.5 w-3.5" />
            <span>Markalar & Müşteriler ({filteredBrands.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('tasks')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
              activeTab === 'tasks'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-[#1e212b] dark:text-slate-300 dark:hover:bg-[#272b37]'
            }`}
          >
            <CheckSquare className="h-3.5 w-3.5" />
            <span>Görevler ({filteredTasks.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('meetings')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
              activeTab === 'meetings'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-[#1e212b] dark:text-slate-300 dark:hover:bg-[#272b37]'
            }`}
          >
            <Video className="h-3.5 w-3.5" />
            <span>Toplantılar ({filteredMeetings.length})</span>
          </button>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Ajans, marka, içerik veya yetkili ara..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-10 pr-3.5 text-xs font-medium text-slate-800 outline-none transition-colors focus:border-indigo-500 focus:bg-white dark:border-[#272b37] dark:bg-[#12141b] dark:text-slate-100"
            />
          </div>

          <select
            value={agencyFilter}
            onChange={(e) => setAgencyFilter(e.target.value)}
            aria-label="Ajans filtresi"
            className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#12141b] dark:text-slate-200"
          >
            <option value="all">Tüm Ajanslar ({agencies.length})</option>
            {agencies.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>

          {activeTab === 'tasks' && (
            <select
              value={taskFilter}
              onChange={(e) => setTaskFilter(e.target.value)}
              aria-label="Görev durum filtresi"
              className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#12141b] dark:text-slate-200"
            >
              <option value="all">Tüm Durumlar</option>
              <option value="overdue">Yalnızca Gecikenler ({overdueCount})</option>
              <option value="unassigned">Atanmadı</option>
              <option value="in_progress">Üretimde</option>
              <option value="pending_approval">Onayda</option>
              <option value="revision_requested">Revize</option>
              <option value="completed">Tamamlandı</option>
            </select>
          )}

          {activeTab === 'meetings' && (
            <select
              value={meetingFilter}
              onChange={(e) => setMeetingFilter(e.target.value)}
              aria-label="Toplantı durum filtresi"
              className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#12141b] dark:text-slate-200"
            >
              <option value="all">Tüm Durumlar</option>
              <option value="scheduled">Planlandı</option>
              <option value="requested">Talep Edildi</option>
              <option value="completed">Tamamlandı</option>
              <option value="cancelled">İptal</option>
            </select>
          )}
        </div>
      </div>

      {/* İçerik Tablosu */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
        <div className="overflow-x-auto">
          {activeTab === 'brands' && (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-[#272b37] dark:bg-[#12141b] dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Marka</th>
                  <th className="px-4 py-3">Bağlı Ajans</th>
                  <th className="px-4 py-3">Müşteri Yetkilisi</th>
                  <th className="px-4 py-3">Aylık Ücret</th>
                  <th className="px-4 py-3">Görev</th>
                  <th className="px-4 py-3">Kayıt</th>
                  <th className="px-4 py-3 text-right">Müdahale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#272b37]">
                {filteredBrands.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-slate-500 dark:text-slate-400">
                      Kriterlere uyan marka bulunamadı.
                    </td>
                  </tr>
                ) : (
                  filteredBrands.map((brand) => (
                    <tr
                      key={brand.id}
                      className="transition-colors hover:bg-slate-50/60 dark:hover:bg-[#1a1d25]"
                    >
                      <td className="px-4 py-3 font-bold text-slate-900 dark:text-slate-100">
                        <span data-no-translate="true">{brand.name}</span>
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/admin/agencies/${brand.agencyId}`}
                          className="inline-flex items-center gap-1.5 font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                        >
                          <span data-no-translate="true">{brand.agencyName}</span>
                          {brand.agencyVerified && <VerifiedBadge size="sm" />}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        <p data-no-translate="true" className="font-medium">
                          {brand.contactName}
                        </p>
                        <p data-no-translate="true" className="text-[11px] text-slate-400">
                          {brand.contactEmail}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                        {formatMoney(brand.monthlyFee)}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-slate-600 dark:text-slate-300">
                        {brand.tasksCount}
                      </td>
                      <td
                        className="px-4 py-3 text-slate-500 dark:text-slate-400"
                        suppressHydrationWarning
                      >
                        {brand.createdAt ? formatDateWithSettings(brand.createdAt) : '-'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            href={`/admin/agencies/${brand.agencyId}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50 dark:border-[#272b37] dark:text-slate-200 dark:hover:bg-[#1e212b]"
                          >
                            <ExternalLink className="h-3 w-3" />
                            <span>Ajans</span>
                          </Link>
                          <button
                            type="button"
                            disabled={isPending && busyId === brand.id}
                            onClick={() => handleDeleteBrand(brand)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Sil</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {activeTab === 'tasks' && (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-[#272b37] dark:bg-[#12141b] dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Ajans / Marka</th>
                  <th className="px-4 py-3">Görev</th>
                  <th className="px-4 py-3">Sorumlu</th>
                  <th className="px-4 py-3">Durum</th>
                  <th className="px-4 py-3">Teslim</th>
                  <th className="px-4 py-3 text-right">Müdahale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#272b37]">
                {filteredTasks.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-slate-500 dark:text-slate-400">
                      Kriterlere uyan görev bulunamadı.
                    </td>
                  </tr>
                ) : (
                  filteredTasks.map((task) => {
                    const statusInfo = TASK_STATUS_META[task.status] ?? TASK_STATUS_META.unassigned
                    return (
                      <tr
                        key={task.id}
                        className="transition-colors hover:bg-slate-50/60 dark:hover:bg-[#1a1d25]"
                      >
                        <td className="px-4 py-3">
                          {task.agencyId ? (
                            <Link
                              href={`/admin/agencies/${task.agencyId}`}
                              data-no-translate="true"
                              className="font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                            >
                              {task.agencyName}
                            </Link>
                          ) : (
                            <span className="font-bold text-slate-800 dark:text-slate-100">
                              {task.agencyName}
                            </span>
                          )}
                          <p data-no-translate="true" className="text-[11px] text-slate-500 dark:text-slate-400">
                            {task.brandName}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-bold text-slate-900 dark:text-slate-100">
                            {task.platform}
                          </span>
                          <span className="text-slate-400"> • </span>
                          <span className="text-slate-700 dark:text-slate-300">{task.content}</span>
                        </td>
                        <td
                          data-no-translate="true"
                          className="px-4 py-3 text-slate-600 dark:text-slate-300"
                        >
                          {task.assigneeName}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusInfo.cls}`}
                            >
                              {statusInfo.label}
                            </span>
                            {task.isOverdue && (
                              <span className="inline-flex rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
                                Gecikti
                              </span>
                            )}
                          </div>
                        </td>
                        <td
                          className={`px-4 py-3 font-semibold tabular-nums ${
                            task.isOverdue
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                          suppressHydrationWarning
                        >
                          {formatDateWithSettings(task.dueDate)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            disabled={isPending && busyId === task.id}
                            onClick={() => handleDeleteTask(task)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Sil</span>
                          </button>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          )}

          {activeTab === 'meetings' && (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-[#272b37] dark:bg-[#12141b] dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Ajans / Marka</th>
                  <th className="px-4 py-3">Toplantı Başlığı</th>
                  <th className="px-4 py-3">Platform</th>
                  <th className="px-4 py-3">Durum</th>
                  <th className="px-4 py-3">Tarih & Saat</th>
                  <th className="px-4 py-3 text-right">Müdahale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#272b37]">
                {filteredMeetings.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-slate-500 dark:text-slate-400">
                      Kriterlere uyan toplantı bulunamadı.
                    </td>
                  </tr>
                ) : (
                  filteredMeetings.map((meeting) => {
                    const statusInfo =
                      MEETING_STATUS_META[meeting.status] ?? MEETING_STATUS_META.scheduled
                    return (
                      <tr
                        key={meeting.id}
                        className="transition-colors hover:bg-slate-50/60 dark:hover:bg-[#1a1d25]"
                      >
                        <td className="px-4 py-3">
                          <Link
                            href={`/admin/agencies/${meeting.agencyId}`}
                            data-no-translate="true"
                            className="font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                          >
                            {meeting.agencyName}
                          </Link>
                          <p data-no-translate="true" className="text-[11px] text-slate-500 dark:text-slate-400">
                            {meeting.brandName}
                          </p>
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                          {meeting.title}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                          {MEETING_PLATFORM_LABEL[meeting.platform] ?? meeting.platform}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusInfo.cls}`}
                          >
                            {statusInfo.label}
                          </span>
                        </td>
                        <td
                          className="px-4 py-3 font-medium tabular-nums text-slate-600 dark:text-slate-300"
                          suppressHydrationWarning
                        >
                          {formatDateWithSettings(meeting.scheduledAt)}{' '}
                          <span className="text-slate-400">
                            {formatMeetingTime(meeting.scheduledAt)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            disabled={isPending && busyId === meeting.id}
                            onClick={() => handleDeleteMeeting(meeting)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Sil</span>
                          </button>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}
