'use client'

import { useState, useMemo, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { TasksHeader } from './TasksHeader'
import { TasksMetricsRow } from './TasksMetricsRow'
import { TasksFilterBar, TaskFilterState } from './TasksFilterBar'
import { TasksKanbanView } from './TasksKanbanView'
import { TasksListView } from './TasksListView'
import { CreateTaskModal } from './CreateTaskModal'
import { TaskDetailModal } from './TaskDetailModal'
import { EditTaskModal } from './EditTaskModal'
import { DeleteTaskModal } from './DeleteTaskModal'
import { getLocalDateString } from '@/lib/utils'
import { getSavedSettings } from '@/lib/settings'

export interface TaskCommentItem {
  id: string
  profileId: string
  authorName: string
  authorRole: string
  commentText: string
  createdAt: string
}

export interface TaskRevisionItem {
  id: string
  previousUrl: string
  customerNote: string
  createdAt: string
}

export interface TaskItem {
  id: string
  brandId: string
  brandName: string
  assigneeId: string | null
  assigneeName: string | null
  assigneeEmail: string | null
  platform: 'instagram' | 'tiktok' | 'linkedin' | 'x' | 'youtube'
  content: 'reels' | 'post' | 'story' | 'shorts' | 'tweet' | 'carousel'
  dueDate: string
  status: 'unassigned' | 'assigned' | 'pending_approval' | 'revision_requested' | 'completed'
  contentUrl: string | null
  assignmentNote: string | null
  createdAt: string | null
  commentsCount: number
  revisionsCount: number
  comments: TaskCommentItem[]
  revisions: TaskRevisionItem[]
}

export interface BrandOption {
  id: string
  name: string
}

export interface EmployeeOption {
  id: string
  name: string
  email: string
}

export interface TasksMetrics {
  totalTasks: number
  inProgressTasks: number
  revisionAndPendingTasks: number
  overdueTasks: number
  unassignedTasks: number
  completedTasks: number
}

export interface TasksClientViewProps {
  agencyName: string
  tasks: TaskItem[]
  brands: BrandOption[]
  employees: EmployeeOption[]
  metrics: TasksMetrics
  initialTaskId?: string
  initialBrandId?: string
}

const INITIAL_FILTERS: TaskFilterState = {
  search: '',
  brandId: '',
  assigneeId: '',
  status: '',
  platform: '',
  content: '',
  timeFilter: '',
}

export function TasksClientView({
  tasks,
  brands,
  employees,
  metrics,
  initialTaskId,
  initialBrandId,
}: TasksClientViewProps) {
  const router = useRouter()

  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban')
  const [filters, setFilters] = useState<TaskFilterState>(() => ({
    ...INITIAL_FILTERS,
    brandId: initialBrandId || '',
  }))

  // Kullanıcının Ayarlar -> Çalışma Alanı sekmesinde seçtiği varsayılan görünümü uygula
  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (!active) return
      const saved = getSavedSettings()
      if (saved.defaultTaskView === 'kanban' || saved.defaultTaskView === 'list') {
        setViewMode(saved.defaultTaskView)
      }
    })
    return () => {
      active = false
    }
  }, [])

  // Modal durumları (kimlik üzerinden türetilir -> revalidation sonrası her zaman güncel)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [manualDetailTaskId, setManualDetailTaskId] = useState<string | null>(null)
  const [dismissedTaskId, setDismissedTaskId] = useState<string | null>(null)
  const [editTaskId, setEditTaskId] = useState<string | null>(null)
  const [deleteTaskId, setDeleteTaskId] = useState<string | null>(null)

  const activeDetailTaskId =
    manualDetailTaskId ?? (initialTaskId && initialTaskId !== dismissedTaskId ? initialTaskId : null)

  const detailTask = useMemo(
    () => (activeDetailTaskId ? tasks.find((t) => t.id === activeDetailTaskId) ?? null : null),
    [tasks, activeDetailTaskId]
  )
  const editTask = useMemo(
    () => (editTaskId ? tasks.find((t) => t.id === editTaskId) ?? null : null),
    [tasks, editTaskId]
  )
  const deleteTask = useMemo(
    () => (deleteTaskId ? tasks.find((t) => t.id === deleteTaskId) ?? null : null),
    [tasks, deleteTaskId]
  )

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

  const closeDetailModal = useCallback(() => {
    setManualDetailTaskId(null)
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

  useEffect(() => {
    if (!initialBrandId) return
    let active = true
    Promise.resolve().then(() => {
      if (active) {
        setFilters((prev) => (prev.brandId === initialBrandId ? prev : { ...prev, brandId: initialBrandId }))
      }
    })
    return () => {
      active = false
    }
  }, [initialBrandId])

  // Filtrelenmiş görevleri hesapla (Türkçe locale duyarlı)
  const filteredTasks = useMemo(() => {
    const query = filters.search.trim().toLocaleLowerCase('tr-TR')
    const todayStr = getLocalDateString()
    const now = new Date()
    const endOfWeek = new Date(now)
    endOfWeek.setDate(now.getDate() + 7)
    const endOfWeekStr = getLocalDateString(endOfWeek)

    return tasks.filter((t) => {
      if (query) {
        const brandMatch = t.brandName.toLocaleLowerCase('tr-TR').includes(query)
        const assigneeMatch = (t.assigneeName ?? '').toLocaleLowerCase('tr-TR').includes(query)
        const platformMatch = t.platform.toLocaleLowerCase('tr-TR').includes(query)
        const contentMatch = t.content.toLocaleLowerCase('tr-TR').includes(query)
        const noteMatch = (t.assignmentNote ?? '').toLocaleLowerCase('tr-TR').includes(query)
        if (!brandMatch && !assigneeMatch && !platformMatch && !contentMatch && !noteMatch) {
          return false
        }
      }

      if (filters.brandId && t.brandId !== filters.brandId) {
        return false
      }

      if (filters.status && t.status !== filters.status) {
        return false
      }

      if (filters.assigneeId) {
        if (filters.assigneeId === 'unassigned') {
          if (t.assigneeId !== null) return false
        } else if (t.assigneeId !== filters.assigneeId) {
          return false
        }
      }

      if (filters.platform && t.platform !== filters.platform) {
        return false
      }

      if (filters.content && t.content !== filters.content) {
        return false
      }

      if (filters.timeFilter) {
        if (!t.dueDate) return false
        const dueStr = t.dueDate.slice(0, 10)
        if (filters.timeFilter === 'overdue') {
          if (t.status === 'completed' || dueStr >= todayStr) return false
        } else if (filters.timeFilter === 'today') {
          if (dueStr !== todayStr) return false
        } else if (filters.timeFilter === 'this_week') {
          if (dueStr < todayStr || dueStr > endOfWeekStr) return false
        }
      }

      return true
    })
  }, [tasks, filters])

  return (
    <div className="space-y-6">
      <TasksHeader
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onNewTaskClick={() => setIsCreateOpen(true)}
      />

      <TasksMetricsRow {...metrics} />

      <TasksFilterBar
        filters={filters}
        onFilterChange={setFilters}
        onResetFilters={() => setFilters(INITIAL_FILTERS)}
        brands={brands}
        employees={employees}
        totalCount={tasks.length}
        filteredCount={filteredTasks.length}
      />

      {viewMode === 'kanban' ? (
        <TasksKanbanView
          tasks={filteredTasks}
          employees={employees}
          onTaskClick={(task) => setManualDetailTaskId(task.id)}
          onEditClick={(task) => setEditTaskId(task.id)}
          onDeleteClick={(task) => setDeleteTaskId(task.id)}
        />
      ) : (
        <TasksListView
          tasks={filteredTasks}
          employees={employees}
          onTaskClick={(task) => setManualDetailTaskId(task.id)}
          onEditClick={(task) => setEditTaskId(task.id)}
          onDeleteClick={(task) => setDeleteTaskId(task.id)}
        />
      )}

      <CreateTaskModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        brands={brands}
        employees={employees}
      />

      <TaskDetailModal
        isOpen={!!detailTask}
        task={detailTask}
        onClose={closeDetailModal}
        employees={employees}
        onEditClick={(task) => {
          closeDetailModal()
          setEditTaskId(task.id)
        }}
        onDeleteClick={(task) => {
          closeDetailModal()
          setDeleteTaskId(task.id)
        }}
      />

      <EditTaskModal
        isOpen={!!editTask}
        task={editTask}
        onClose={() => setEditTaskId(null)}
        brands={brands}
        employees={employees}
      />

      <DeleteTaskModal
        isOpen={!!deleteTask}
        task={deleteTask}
        onClose={() => setDeleteTaskId(null)}
      />
    </div>
  )
}
