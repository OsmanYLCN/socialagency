'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { type EmployeeMetrics, EmployeesMetricsRow } from './EmployeesMetricsRow'
import { EmployeesHeader } from './EmployeesHeader'
import { EmployeesList } from './EmployeesList'
import { EditEmployeeModal } from './EditEmployeeModal'
import { DeleteEmployeeModal } from './DeleteEmployeeModal'
import { ResetPasswordModal } from './ResetPasswordModal'
import { EmployeeDetailDrawer } from './EmployeeDetailDrawer'
import type { CurrencyCode } from '@/lib/currency'

export interface EmployeeRecentTask {
  id: string
  brandName: string
  platform: string
  content: string
  status: string
  dueDate: string
  assignmentNote: string | null
}

export interface EmployeeMetadata {
  phone: string | null
  department: string | null
  title: string | null
  workType: string | null
  startDate: string | null
  city: string | null
  iban: string | null
  emergencyContact: string | null
  notes: string | null
}

export interface EmployeeItem {
  id: string
  firstName: string | null
  lastName: string | null
  email: string
  salary: number
  isActive: boolean
  createdAt: string | null
  metadata: EmployeeMetadata
  activeTaskCount: number
  completedTaskCount: number
  recentTasks: EmployeeRecentTask[]
}

interface EmployeesClientViewProps {
  agencyName: string
  currency: CurrencyCode
  employees: EmployeeItem[]
  metrics: EmployeeMetrics
}

// Çalışanlar sayfasının interaktif istemci kabuğunu gösterir
export function EmployeesClientView({ currency, employees, metrics }: EmployeesClientViewProps) {
  const router = useRouter()
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null)
  const [editTargetId, setEditTargetId] = useState<string | null>(null)
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null)
  const [resetTargetId, setResetTargetId] = useState<string | null>(null)

  const selectedEmployee = useMemo(
    () => employees.find((e) => e.id === selectedEmployeeId) ?? null,
    [employees, selectedEmployeeId]
  )
  const editTarget = useMemo(
    () => employees.find((e) => e.id === editTargetId) ?? null,
    [employees, editTargetId]
  )
  const deleteTarget = useMemo(
    () => employees.find((e) => e.id === deleteTargetId) ?? null,
    [employees, deleteTargetId]
  )
  const resetTarget = useMemo(
    () => employees.find((e) => e.id === resetTargetId) ?? null,
    [employees, resetTargetId]
  )

  const handleNavigateNew = () => {
    router.push('/agency/employees/new')
  }

  return (
    <>
      <EmployeesHeader onAddClick={handleNavigateNew} />

      <EmployeesMetricsRow {...metrics} currency={currency} />

      <EmployeesList
        employees={employees}
        currency={currency}
        onAdd={handleNavigateNew}
        onSelect={(emp) => setSelectedEmployeeId(emp.id)}
        onEdit={(emp) => setEditTargetId(emp.id)}
        onDelete={(emp) => setDeleteTargetId(emp.id)}
        onResetPassword={(emp) => setResetTargetId(emp.id)}
      />

      <EmployeeDetailDrawer
        isOpen={!!selectedEmployee}
        employee={selectedEmployee}
        currency={currency}
        onClose={() => setSelectedEmployeeId(null)}
        onEdit={(emp) => setEditTargetId(emp.id)}
        onDelete={(emp) => setDeleteTargetId(emp.id)}
        onResetPassword={(emp) => setResetTargetId(emp.id)}
      />

      <EditEmployeeModal
        isOpen={!!editTarget}
        employee={editTarget}
        currency={currency}
        onClose={() => setEditTargetId(null)}
      />

      <DeleteEmployeeModal
        isOpen={!!deleteTarget}
        employee={deleteTarget}
        onClose={() => setDeleteTargetId(null)}
      />

      <ResetPasswordModal
        isOpen={!!resetTarget}
        employee={resetTarget}
        onClose={() => setResetTargetId(null)}
      />
    </>
  )
}
