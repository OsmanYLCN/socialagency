import { prisma } from '@/lib/prisma'
import { PLAN_TIER_META, type AgencyPlanTier } from '@/lib/platform-settings'
import { isR2Configured } from '@/lib/storage'
import {
  ensureDefaultBrandFolders,
  ensureStorageSchema,
  getAgencyUsedStorageBytes,
} from '@/lib/storage-db'
import type {
  StorageBrandDTO,
  StorageFileDTO,
  StorageFolderDTO,
  StorageQuotaDTO,
} from '@/lib/storage-shared'

export interface MediaVaultInitialData {
  role: 'agency_owner' | 'employee' | 'customer'
  currentUserId: string
  isR2Ready: boolean
  brands: StorageBrandDTO[]
  folders: StorageFolderDTO[]
  files: StorageFileDTO[]
  quota: StorageQuotaDTO
  customerUploadFolderId: string | null
}

// Ajans Sahibi, Çalışan ve Müşteri panelleri için Medya Kasası verilerini yetki sınırına göre yükler
export async function loadMediaVaultData(params: {
  role: 'agency_owner' | 'employee' | 'customer'
  userId: string
  agencyId: string
  brandId?: string | null
}): Promise<MediaVaultInitialData> {
  await ensureStorageSchema()

  const isCustomer = params.role === 'customer'

  const [agency, brandsRaw] = await Promise.all([
    prisma.agencies.findUnique({
      where: { id: params.agencyId },
      select: { plan_tier: true, max_storage_gb: true },
    }),
    prisma.brands.findMany({
      where: isCustomer
        ? { id: params.brandId ?? '00000000-0000-0000-0000-000000000000', agency_id: params.agencyId }
        : { agency_id: params.agencyId },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
  ])

  const brandIds = brandsRaw.map((b) => b.id)
  if (brandIds.length > 0) {
    await ensureDefaultBrandFolders(params.agencyId, brandIds)
  }

  const [foldersRaw, filesRaw, usedBytes] = await Promise.all([
    prisma.storage_folders.findMany({
      where: isCustomer
        ? { agency_id: params.agencyId, brand_id: params.brandId ?? '' }
        : { agency_id: params.agencyId },
      orderBy: [{ is_system: 'desc' }, { name: 'asc' }],
    }),
    prisma.storage_files.findMany({
      where: isCustomer
        ? {
            agency_id: params.agencyId,
            brand_id: params.brandId ?? '',
            status: 'ready',
            is_client_visible: true,
          }
        : {
            agency_id: params.agencyId,
            status: { in: ['ready', 'trashed'] },
          },
      include: {
        brands: { select: { name: true } },
        storage_folders: { select: { name: true } },
        uploader: { select: { first_name: true, last_name: true } },
      },
      orderBy: { created_at: 'desc' },
      take: 400,
    }),
    getAgencyUsedStorageBytes(params.agencyId),
  ])

  const planTier = (agency?.plan_tier as AgencyPlanTier) ?? 'trial'
  const planMeta = PLAN_TIER_META[planTier] ?? PLAN_TIER_META.trial

  const clientUploadFolder = isCustomer
    ? foldersRaw.find((f) => f.system_key === 'client_uploads') ?? null
    : null

  return {
    role: params.role,
    currentUserId: params.userId,
    isR2Ready: isR2Configured(),
    brands: brandsRaw.map((b) => ({ id: b.id, name: b.name })),
    folders: foldersRaw.map((f) => ({
      id: f.id,
      brandId: f.brand_id,
      parentId: f.parent_id,
      name: f.name,
      systemKey: f.system_key,
      isSystem: f.is_system,
    })),
    files: filesRaw.map((f) => ({
      id: f.id,
      brandId: f.brand_id,
      brandName: f.brands?.name ?? null,
      folderId: f.folder_id,
      folderName: f.storage_folders?.name ?? null,
      taskId: f.task_id,
      fileName: f.file_name,
      mimeType: f.mime_type,
      sizeBytes: Number(f.size_bytes),
      version: f.version,
      status: f.status === 'trashed' ? 'trashed' : 'ready',
      isClientVisible: f.is_client_visible,
      uploaderName: f.uploader
        ? [f.uploader.first_name, f.uploader.last_name].filter(Boolean).join(' ') || 'Kullanıcı'
        : 'Kullanıcı',
      uploadedById: f.uploaded_by_id,
      deletedAt: f.deleted_at ? f.deleted_at.toISOString() : null,
      createdAt: f.created_at.toISOString(),
    })),
    quota: {
      usedBytes,
      maxStorageGb: agency?.max_storage_gb ?? planMeta.defaultMaxStorageGb,
      maxFileSizeMb: planMeta.defaultMaxFileSizeMb,
      planTier,
    },
    customerUploadFolderId: clientUploadFolder?.id ?? null,
  }
}
