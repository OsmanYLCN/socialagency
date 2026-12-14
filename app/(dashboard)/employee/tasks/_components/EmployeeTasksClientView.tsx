'use client'

import { useState, useTransition, useMemo, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import type { EmployeeTaskItem, BrandFilterOption } from '../../types'
import { EmployeeTasksHeader } from './EmployeeTasksHeader'
import { EmployeeTasksFilterBar } from './EmployeeTasksFilterBar'
import { EmployeeTasksKanbanView } from './EmployeeTasksKanbanView'
import { EmployeeTasksListView } from './EmployeeTasksListView'
import { EmployeeTaskDetailModal } from './EmployeeTaskDetailModal'
import { claimTaskAction } from '@/app/actions/employee'
import { getSavedSettings } from '@/lib/settings'

interface EmployeeTasksClientViewProps {
  myTasks: EmployeeTaskItem[]
  poolTasks: EmployeeTaskItem[]
  brands: BrandFilterOption[]
  initialTab?: 'my_tasks' | 'pool'
  initialTaskId?: string
  initialStatus?: string
}

export function EmployeeTasksClientView({
  myTasks,
  poolTasks,
  brands,
  initialTab = 'my_tasks',
  initialTaskId,
  initialStatus,
}: EmployeeTasksClientViewProps) {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<'my_tasks' | 'pool'>(initialTab)
  const [activeView, setActiveView] = useState<'kanban' | 'list'>('kanban')

  const [searchQuery, setSearchQuery] = useState('')
  const [selectedBrand, setSelectedBrand] = useState('all')
  const [selectedPlatform, setSelectedPlatform] = useState('all')
  const [selectedStatus, setSelectedStatus] = useState(initialStatus || 'all')

  // Kullanıcının Ayarlar -> Çalışma Alanı sekmesinde seçtiği varsayılan görünümü uygula
  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (!active) return
      const saved = getSavedSettings()
      if (saved.defaultTaskView === 'kanban' || saved.defaultTaskView === 'list') {
        setActiveView(saved.defaultTaskView)
      }
    })
    return () => {
      active = false
    }
  }, [])

  const [manualTaskId, setManualTaskId] = useState<string | null>(null)
  const [dismissedTaskId, setDismissedTaskId] = useState<string | null>(null)
  const [claimError, setClaimError] = useState<string | null>(null)

  const [, startTransition] = useTransition()

  // URL parametreleri (initialTab, initialStatus, initialTaskId) değiştiğinde senkronize et
  useEffect(() => {
    if (!initialTab) return
    let active = true
    Promise.resolve().then(() => {
      if (active) setActiveTab(initialTab)
    })
    return () => {
      active = false
    }
  }, [initialTab])

  useEffect(() => {
    if (!initialStatus) return
    let active = true
    Promise.resolve().then(() => {
      if (active) setSelectedStatus(initialStatus)
    })
    return () => {
      active = false
    }
  }, [initialStatus])

  useEffect(() => {
    if (initialTaskId) return
    let active = true
    Promise.resolve().then(() => {
      if (active) setDismissedTaskId(null)
    })
    return () => {
      active = false
    }
  }, [initialTaskId])

  const activeTaskId =
    manualTaskId ?? (initialTaskId && initialTaskId !== dismissedTaskId ? initialTaskId : null)

  const selectedTask = useMemo(() => {
    if (!activeTaskId) return null
    return (
      myTasks.find((t) => t.id === activeTaskId) ||
      poolTasks.find((t) => t.id === activeTaskId) ||
      null
    )
  }, [activeTaskId, myTasks, poolTasks])

  const closeModal = useCallback(() => {
    setManualTaskId(null)
    if (initialTaskId) {
      setDismissedTaskId(initialTaskId)
    }
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href)
      if (url.searchParams.has('taskId')) {
        url.searchParams.delete('taskId')
        router.replace(url.pathname + url.search, { scroll: false })
      }
    }
  }, [initialTaskId, router])

  const rawTasks = activeTab === 'my_tasks' ? myTasks : poolTasks

  const filteredTasks = useMemo(() => {
    return rawTasks.filter((task) => {
      if (searchQuery.trim()) {
        const query = searchQuery.toLocaleLowerCase('tr-TR')
        const brandMatch = task.brand_name.toLocaleLowerCase('tr-TR').includes(query)
        const noteMatch = (task.assignment_note || '').toLocaleLowerCase('tr-TR').includes(query)
        const platformMatch = task.platform.toLocaleLowerCase('tr-TR').includes(query)
        if (!brandMatch && !noteMatch && !platformMatch) return false
      }

      if (selectedBrand !== 'all' && task.brand_id !== selectedBrand) {
        return false
      }

      if (selectedPlatform !== 'all' && task.platform !== selectedPlatform) {
        return false
      }

      if (activeTab === 'my_tasks' && selectedStatus !== 'all' && task.status !== selectedStatus) {
        return false
      }

      return true
    })
  }, [rawTasks, searchQuery, selectedBrand, selectedPlatform, selectedStatus, activeTab])

  const handleTaskClick = (task: EmployeeTaskItem) => {
    setManualTaskId(task.id)
  }

  const handleClaimClick = async (task: EmployeeTaskItem) => {
    setClaimError(null)
    const formData = new FormData()
    formData.append('task_id', task.id)
    startTransition(async () => {
      const res = await claimTaskAction(null, formData)
      if (res?.error) {
        setClaimError(res.error)
      } else {
        router.refresh()
      }
    })
  }

  const handleResetFilters = () => {
    setSearchQuery('')
    setSelectedBrand('all')
    setSelectedPlatform('all')
    setSelectedStatus('all')
  }

  const handleTaskUpdated = useCallback(() => {
    router.refresh()
  }, [router])

  return (
    <div className="space-y-6">
      <EmployeeTasksHeader
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab)
          setSelectedStatus('all')
        }}
        activeView={activeView}
        onViewChange={setActiveView}
        myTasksCount={myTasks.length}
        poolCount={poolTasks.length}
      />

      <EmployeeTasksFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        selectedBrand={selectedBrand}
        onBrandChange={setSelectedBrand}
        selectedPlatform={selectedPlatform}
        onPlatformChange={setSelectedPlatform}
        selectedStatus={selectedStatus}
        onStatusChange={setSelectedStatus}
        brands={brands}
        activeTab={activeTab}
        onReset={handleResetFilters}
      />

      {claimError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
          {claimError}
        </div>
      )}

      {activeView === 'kanban' ? (
        <EmployeeTasksKanbanView
          tasks={filteredTasks}
          activeTab={activeTab}
          onTaskClick={handleTaskClick}
          onClaimClick={handleClaimClick}
        />
      ) : (
        <EmployeeTasksListView
          tasks={filteredTasks}
          isPool={activeTab === 'pool'}
          onTaskClick={handleTaskClick}
          onClaimClick={handleClaimClick}
        />
      )}

      <EmployeeTaskDetailModal
        task={selectedTask}
        isOpen={Boolean(selectedTask)}
        onClose={closeModal}
        onTaskUpdated={handleTaskUpdated}
      />
    </div>
  )
}
