'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { type CustomerMetrics, CustomersMetricsRow } from './CustomersMetricsRow'
import { CustomersHeader } from './CustomersHeader'
import { CustomersList } from './CustomersList'
import { EditCustomerModal } from './EditCustomerModal'
import { DeleteCustomerModal } from './DeleteCustomerModal'
import { CustomerDetailDrawer } from './CustomerDetailDrawer'
import type { CurrencyCode } from '@/lib/currency'

export interface BrandRecentTask {
  id: string
  platform: string
  content: string
  status: string
  dueDate: string
  assignmentNote: string | null
}

export interface BrandMetadata {
  phone: string | null
  sector: string | null
  website: string | null
  instagram: string | null
  city: string | null
  billingTitle: string | null
  taxId: string | null
  taxOffice: string | null
  notes: string | null
}

export interface BrandItem {
  id: string
  name: string
  monthlyFee: number
  createdAt: string | null
  customer: {
    id: string
    firstName: string | null
    lastName: string | null
    email: string | null
    isActive: boolean
  } | null
  metadata: BrandMetadata
  activeTaskCount: number
  completedTaskCount: number
  weeklyTemplateQuota: number
  recentTasks: BrandRecentTask[]
}

interface CustomersClientViewProps {
  agencyName: string
  currency: CurrencyCode
  brands: BrandItem[]
  metrics: CustomerMetrics
}

// Müşteriler sayfasının interaktif istemci kabuğunu gösterir
export function CustomersClientView({ currency, brands, metrics }: CustomersClientViewProps) {
  const router = useRouter()
  const [selectedBrandId, setSelectedBrandId] = useState<string | null>(null)
  const [editTargetId, setEditTargetId] = useState<string | null>(null)
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null)

  const selectedBrand = useMemo(
    () => brands.find((b) => b.id === selectedBrandId) ?? null,
    [brands, selectedBrandId]
  )
  const editTarget = useMemo(
    () => brands.find((b) => b.id === editTargetId) ?? null,
    [brands, editTargetId]
  )
  const deleteTarget = useMemo(
    () => brands.find((b) => b.id === deleteTargetId) ?? null,
    [brands, deleteTargetId]
  )

  const handleNavigateNew = () => {
    router.push('/agency/customers/new')
  }

  return (
    <>
      <CustomersHeader onAddClick={handleNavigateNew} />

      <CustomersMetricsRow {...metrics} currency={currency} />

      <CustomersList
        brands={brands}
        currency={currency}
        onAdd={handleNavigateNew}
        onSelect={(brand) => setSelectedBrandId(brand.id)}
        onEdit={(brand) => setEditTargetId(brand.id)}
        onDelete={(brand) => setDeleteTargetId(brand.id)}
      />

      <CustomerDetailDrawer
        isOpen={!!selectedBrand}
        brand={selectedBrand}
        currency={currency}
        onClose={() => setSelectedBrandId(null)}
        onEdit={(brand) => setEditTargetId(brand.id)}
        onDelete={(brand) => setDeleteTargetId(brand.id)}
      />

      <EditCustomerModal
        isOpen={!!editTarget}
        brand={editTarget}
        currency={currency}
        onClose={() => setEditTargetId(null)}
      />

      <DeleteCustomerModal
        isOpen={!!deleteTarget}
        brand={deleteTarget}
        onClose={() => setDeleteTargetId(null)}
      />
    </>
  )
}
