'use server'

import crypto from 'crypto'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requireAuthenticatedUser, isAgencyApproved } from '@/lib/auth'
import { PLAN_TIER_META, type AgencyPlanTier } from '@/lib/platform-settings'
import {
  ensureDefaultBrandFolders,
  ensureStorageSchema,
  getAgencyUsedStorageBytes,
} from '@/lib/storage-db'
import {
  abortMultipartUploadSession,
  buildStorageKey,
  completeMultipartUploadSession,
  createMultipartUploadSession,
  createPresignedGetUrl,
  createPresignedPutUrl,
  deleteStorageObject,
  headStorageObject,
  isR2Configured,
} from '@/lib/storage'
import {
  isBlockedFile,
  MAX_HARD_FILE_SIZE_BYTES,
  MULTIPART_CHUNK_BYTES,
  MULTIPART_THRESHOLD_BYTES,
  type StorageFileDTO,
} from '@/lib/storage-shared'
import { isValidUuid } from '@/lib/validation'
import { checkRateLimit, formatRateLimitMessage } from '@/lib/rate-limit'
import { reportServerError } from '@/lib/monitoring'

function revalidateStoragePaths() {
  revalidatePath('/agency/files')
  revalidatePath('/employee/files')
  revalidatePath('/customer/files')
  revalidatePath('/agency/tasks')
  revalidatePath('/employee/tasks')
  revalidatePath('/customer')
  revalidatePath('/admin/agencies', 'layout')
  revalidatePath('/admin/platform')
}

async function getStorageActor() {
  const user = await requireAuthenticatedUser()
  if (!user.agencyId) {
    return { error: 'Bu işlem için bir ajans hesabı gereklidir.' as const }
  }
  if (user.role === 'agency_owner' && !isAgencyApproved(user)) {
    return { error: 'Ajans onayınız tamamlanmadan Medya Kasası kullanılamaz.' as const }
  }
  return { user, agencyId: user.agencyId }
}

export interface RequestUploadResult {
  error?: string
  fileId?: string
  storageKey?: string
  mode?: 'single' | 'multipart'
  putUrl?: string
  uploadId?: string
  chunkSize?: number
  partUrls?: Array<{ partNumber: number; url: string }>
}

export async function requestFileUploadAction(input: {
  fileName: string
  mimeType: string
  sizeBytes: number
  brandId?: string | null
  folderId?: string | null
  taskId?: string | null
  isClientVisible?: boolean
}): Promise<RequestUploadResult> {
  if (!isR2Configured()) {
    return {
      error:
        'Cloudflare R2 depolama anahtarları henüz yapılandırılmamış. Yönetici .env ayarlarını tamamladığında dosya yükleme otomatik aktif olacaktır.',
    }
  }

  const actor = await getStorageActor()
  if ('error' in actor) return { error: actor.error }
  const { user, agencyId } = actor

  const rl = await checkRateLimit({
    key: `storage:upload:${user.id}`,
    limit: 60,
    windowSeconds: 300,
  })
  if (!rl.allowed) {
    return { error: formatRateLimitMessage(rl.retryAfterSeconds) }
  }

  const cleanFileName = (input.fileName || '').trim().slice(0, 240)
  const cleanMimeType = (input.mimeType || 'application/octet-stream').trim().slice(0, 140)
  const sizeBytes = Math.floor(Number(input.sizeBytes || 0))

  if (!cleanFileName) return { error: 'Dosya adı geçersiz.' }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { error: 'Boş dosya yüklenemez.' }
  }
  if (isBlockedFile(cleanFileName, cleanMimeType)) {
    return { error: 'Güvenlik nedeniyle bu dosya türü (.exe, .sh, .html, .svg vb.) yüklenemez.' }
  }
  if (sizeBytes > MAX_HARD_FILE_SIZE_BYTES) {
    return { error: 'Tek dosya boyutu en fazla 5 GB olabilir.' }
  }

  await ensureStorageSchema()

  // Ajans paket & depolama kotası kontrolü
  const agency = await prisma.agencies.findUnique({
    where: { id: agencyId },
    select: { plan_tier: true, max_storage_gb: true },
  })
  if (!agency) return { error: 'Ajans kaydı bulunamadı.' }

  const planMeta =
    PLAN_TIER_META[(agency.plan_tier as AgencyPlanTier) ?? 'trial'] ?? PLAN_TIER_META.trial
  const maxFileBytes = planMeta.defaultMaxFileSizeMb * 1024 * 1024
  if (sizeBytes > maxFileBytes) {
    return {
      error: `Mevcut paketinizde tek dosya sınırı ${planMeta.defaultMaxFileSizeMb >= 1024 ? `${Math.round(planMeta.defaultMaxFileSizeMb / 1024)} GB` : `${planMeta.defaultMaxFileSizeMb} MB`}.`,
    }
  }

  if (agency.max_storage_gb !== null && agency.max_storage_gb !== undefined) {
    const usedBytes = await getAgencyUsedStorageBytes(agencyId)
    const maxBytes = agency.max_storage_gb * 1024 * 1024 * 1024
    if (usedBytes + sizeBytes > maxBytes) {
      return {
        error: `Ajans depolama kotanız (${agency.max_storage_gb} GB) doldu. Eski dosyaları çöp kutusundan temizleyebilir veya paket yükseltmesi talep edebilirsiniz.`,
      }
    }
  }

  let resolvedBrandId: string | null = null
  let resolvedFolderId: string | null = null
  let resolvedTaskId: string | null = null
  let isClientVisible = Boolean(input.isClientVisible)

  // Rol bazlı hedef doğrulama
  if (user.role === 'customer') {
    if (!user.brandId) {
      return { error: 'Müşteri hesabınıza bağlı marka bulunamadı.' }
    }
    resolvedBrandId = user.brandId
    await ensureDefaultBrandFolders(agencyId, [user.brandId])
    const clientFolder = await prisma.storage_folders.findFirst({
      where: {
        agency_id: agencyId,
        brand_id: user.brandId,
        system_key: 'client_uploads',
      },
      select: { id: true },
    })
    resolvedFolderId = clientFolder?.id ?? null
    isClientVisible = true
  } else {
    // Ajans sahibi veya çalışan
    if (input.taskId) {
      if (!isValidUuid(input.taskId)) return { error: 'Geçersiz görev kimliği.' }
      const task = await prisma.tasks.findFirst({
        where: { id: input.taskId, agency_id: agencyId },
        select: { id: true, brand_id: true },
      })
      if (!task) return { error: 'Görev bulunamadı.' }
      resolvedTaskId = task.id
      resolvedBrandId = task.brand_id

      await ensureDefaultBrandFolders(agencyId, [task.brand_id])
      const designFolder = await prisma.storage_folders.findFirst({
        where: {
          agency_id: agencyId,
          brand_id: task.brand_id,
          system_key: 'design_edit',
        },
        select: { id: true },
      })
      resolvedFolderId = designFolder?.id ?? null
    } else {
      if (input.brandId) {
        if (!isValidUuid(input.brandId)) return { error: 'Geçersiz marka kimliği.' }
        const brand = await prisma.brands.findFirst({
          where: { id: input.brandId, agency_id: agencyId },
          select: { id: true },
        })
        if (!brand) return { error: 'Marka bulunamadı.' }
        resolvedBrandId = brand.id
      }

      if (input.folderId) {
        if (!isValidUuid(input.folderId)) return { error: 'Geçersiz klasör kimliği.' }
        const folder = await prisma.storage_folders.findFirst({
          where: { id: input.folderId, agency_id: agencyId },
          select: { id: true, brand_id: true, system_key: true },
        })
        if (!folder) return { error: 'Hedef klasör bulunamadı.' }
        resolvedFolderId = folder.id
        resolvedBrandId = folder.brand_id ?? resolvedBrandId
        // Onaylananlar veya Müşteri Yüklemeleri klasörüne atılan dosyalar varsayılan olarak müşteriye açık olur
        if (folder.system_key === 'approved' || folder.system_key === 'client_uploads') {
          isClientVisible = true
        }
      }
    }
  }

  const fileId = crypto.randomUUID()
  const storageKey = buildStorageKey({
    agencyId,
    brandId: resolvedBrandId,
    fileId,
    fileName: cleanFileName,
  })

  try {
    await prisma.storage_files.create({
      data: {
        id: fileId,
        agency_id: agencyId,
        brand_id: resolvedBrandId,
        folder_id: resolvedFolderId,
        task_id: resolvedTaskId,
        uploaded_by_id: user.id,
        file_name: cleanFileName,
        storage_key: storageKey,
        mime_type: cleanMimeType,
        size_bytes: BigInt(sizeBytes),
        version: 1,
        status: 'pending',
        is_client_visible: isClientVisible,
      },
    })

    if (sizeBytes > MULTIPART_THRESHOLD_BYTES) {
      const partCount = Math.ceil(sizeBytes / MULTIPART_CHUNK_BYTES)
      const session = await createMultipartUploadSession({
        storageKey,
        contentType: cleanMimeType,
        partCount,
      })
      return {
        fileId,
        storageKey,
        mode: 'multipart',
        uploadId: session.uploadId,
        chunkSize: MULTIPART_CHUNK_BYTES,
        partUrls: session.partUrls,
      }
    }

    const putUrl = await createPresignedPutUrl({
      storageKey,
      contentType: cleanMimeType,
    })

    return {
      fileId,
      storageKey,
      mode: 'single',
      putUrl,
    }
  } catch (err) {
    await prisma.storage_files.delete({ where: { id: fileId } }).catch(() => {})
    const msg = err instanceof Error ? err.message : ''
    if (msg === 'R2_NOT_CONFIGURED') {
      return { error: 'Cloudflare R2 bağlantısı yapılandırılmamış.' }
    }
    await reportServerError(err, {
      source: 'storage:requestFileUploadAction',
      userId: user.id,
      extra: { agencyId, sizeBytes },
    })
    return { error: 'Yükleme oturumu başlatılırken bir hata oluştu.' }
  }
}

export async function completeFileUploadAction(input: {
  fileId: string
  uploadId?: string
  parts?: Array<{ partNumber: number; eTag: string }>
}): Promise<{ success?: boolean; error?: string; file?: StorageFileDTO }> {
  if (!isValidUuid(input.fileId)) return { error: 'Geçersiz dosya kimliği.' }
  const actor = await getStorageActor()
  if ('error' in actor) return { error: actor.error }
  const { user, agencyId } = actor

  await ensureStorageSchema()

  const record = await prisma.storage_files.findFirst({
    where: {
      id: input.fileId,
      agency_id: agencyId,
      uploaded_by_id: user.id,
      status: 'pending',
    },
    include: {
      brands: { select: { name: true } },
      storage_folders: { select: { name: true } },
    },
  })
  if (!record) return { error: 'Tamamlanacak yükleme kaydı bulunamadı.' }

  try {
    if (input.uploadId && input.parts && input.parts.length > 0) {
      await completeMultipartUploadSession({
        storageKey: record.storage_key,
        uploadId: input.uploadId,
        parts: input.parts,
      })
    }

    // Nesnenin R2'ye ulaştığını ve gerçek boyutunu doğrula
    const head = await headStorageObject(record.storage_key)
    if (!head.exists) {
      await prisma.storage_files.delete({ where: { id: record.id } }).catch(() => {})
      return { error: 'Dosya bulut depolamaya ulaşmadı. Lütfen tekrar deneyin.' }
    }

    const verifiedSize = head.sizeBytes ?? Number(record.size_bytes)

    // Göreve bağlıysa otomatik sürüm numarası (v1, v2, v3...) hesapla
    let nextVersion = 1
    if (record.task_id) {
      const prevMax = await prisma.storage_files.aggregate({
        where: {
          task_id: record.task_id,
          status: 'ready',
        },
        _max: { version: true },
      })
      nextVersion = (prevMax._max.version ?? 0) + 1
    }

    const updated = await prisma.storage_files.update({
      where: { id: record.id },
      data: {
        status: 'ready',
        size_bytes: BigInt(verifiedSize),
        version: nextVersion,
        updated_at: new Date(),
      },
    })

    // Müşteri dosya yüklediyse ajans sahibine bildirim gönder
    if (user.role === 'customer') {
      const owners = await prisma.profiles.findMany({
        where: { agency_id: agencyId, role: 'agency_owner', is_active: { not: false } },
        select: { id: true },
      })
      if (owners.length > 0) {
        const brandLabel = record.brands?.name ?? 'Müşteri'
        await prisma.notifications.createMany({
          data: owners.map((o) => ({
            profile_id: o.id,
            type: 'approval' as const,
            message: `${brandLabel} Medya Kasasına yeni dosya yükledi: ${record.file_name}`,
          })),
        })
      }
    }

    const uploaderName = [user.firstName, user.lastName].filter(Boolean).join(' ') || 'Kullanıcı'
    revalidateStoragePaths()

    return {
      success: true,
      file: {
        id: updated.id,
        brandId: updated.brand_id,
        brandName: record.brands?.name ?? null,
        folderId: updated.folder_id,
        folderName: record.storage_folders?.name ?? null,
        taskId: updated.task_id,
        fileName: updated.file_name,
        mimeType: updated.mime_type,
        sizeBytes: Number(updated.size_bytes),
        version: updated.version,
        status: 'ready',
        isClientVisible: updated.is_client_visible,
        uploaderName,
        uploadedById: updated.uploaded_by_id,
        deletedAt: null,
        createdAt: updated.created_at.toISOString(),
      },
    }
  } catch {
    return { error: 'Dosya yüklemesi tamamlanırken bir hata oluştu.' }
  }
}

export async function abortFileUploadAction(input: {
  fileId: string
  uploadId?: string
}): Promise<{ success?: boolean }> {
  if (!isValidUuid(input.fileId)) return { success: true }
  const actor = await getStorageActor()
  if ('error' in actor) return { success: true }

  const record = await prisma.storage_files.findFirst({
    where: {
      id: input.fileId,
      agency_id: actor.agencyId,
      uploaded_by_id: actor.user.id,
      status: 'pending',
    },
    select: { id: true, storage_key: true },
  })
  if (!record) return { success: true }

  if (input.uploadId) {
    await abortMultipartUploadSession({
      storageKey: record.storage_key,
      uploadId: input.uploadId,
    }).catch(() => {})
  }
  await prisma.storage_files.delete({ where: { id: record.id } }).catch(() => {})
  return { success: true }
}

export async function getFileSignedUrlAction(
  fileId: string,
  mode: 'preview' | 'download' = 'preview'
): Promise<{ url?: string; error?: string }> {
  if (!isValidUuid(fileId)) return { error: 'Geçersiz dosya kimliği.' }
  if (!isR2Configured()) {
    return { error: 'Cloudflare R2 depolama anahtarları henüz yapılandırılmamış.' }
  }

  const actor = await getStorageActor()
  if ('error' in actor) return { error: actor.error }
  const { user, agencyId } = actor

  await ensureStorageSchema()

  const file = await prisma.storage_files.findFirst({
    where: {
      id: fileId,
      agency_id: agencyId,
      status: { in: ['ready', 'trashed'] },
    },
    select: {
      id: true,
      brand_id: true,
      storage_key: true,
      file_name: true,
      is_client_visible: true,
      status: true,
    },
  })
  if (!file) return { error: 'Dosya bulunamadı veya erişim yetkiniz yok.' }

  if (user.role === 'customer') {
    if (file.status !== 'ready' || !file.is_client_visible || file.brand_id !== user.brandId) {
      return { error: 'Bu dosyaya erişim yetkiniz bulunmuyor.' }
    }
  }

  try {
    const url = await createPresignedGetUrl({
      storageKey: file.storage_key,
      fileName: file.file_name,
      mode,
    })
    return { url }
  } catch {
    return { error: 'Güvenli dosya bağlantısı üretilirken bir hata oluştu.' }
  }
}

export async function createStorageFolderAction(input: {
  name: string
  brandId?: string | null
  parentId?: string | null
}): Promise<{ success?: boolean; error?: string }> {
  const actor = await getStorageActor()
  if ('error' in actor) return { error: actor.error }
  const { user, agencyId } = actor

  if (user.role === 'customer') {
    return { error: 'Klasör oluşturma yetkiniz bulunmuyor.' }
  }

  const name = (input.name || '').trim()
  if (!name || name.length > 100) {
    return { error: 'Klasör adı 1 ile 100 karakter arasında olmalıdır.' }
  }

  await ensureStorageSchema()

  let resolvedBrandId: string | null = null
  if (input.brandId) {
    if (!isValidUuid(input.brandId)) return { error: 'Geçersiz marka kimliği.' }
    const brand = await prisma.brands.findFirst({
      where: { id: input.brandId, agency_id: agencyId },
      select: { id: true },
    })
    if (!brand) return { error: 'Marka bulunamadı.' }
    resolvedBrandId = brand.id
  }

  let resolvedParentId: string | null = null
  if (input.parentId) {
    if (!isValidUuid(input.parentId)) return { error: 'Geçersiz üst klasör kimliği.' }
    const parent = await prisma.storage_folders.findFirst({
      where: { id: input.parentId, agency_id: agencyId },
      select: { id: true, brand_id: true },
    })
    if (!parent) return { error: 'Üst klasör bulunamadı.' }
    resolvedParentId = parent.id
    resolvedBrandId = parent.brand_id ?? resolvedBrandId
  }

  await prisma.storage_folders.create({
    data: {
      agency_id: agencyId,
      brand_id: resolvedBrandId,
      parent_id: resolvedParentId,
      name,
      is_system: false,
      created_by_id: user.id,
    },
  })

  revalidateStoragePaths()
  return { success: true }
}

export async function renameStorageFileAction(
  fileId: string,
  newName: string
): Promise<{ success?: boolean; error?: string }> {
  if (!isValidUuid(fileId)) return { error: 'Geçersiz dosya kimliği.' }
  const actor = await getStorageActor()
  if ('error' in actor) return { error: actor.error }
  const { user, agencyId } = actor

  if (user.role === 'customer') {
    return { error: 'Dosya adını değiştirme yetkiniz bulunmuyor.' }
  }

  const clean = newName.trim().slice(0, 240)
  if (!clean) return { error: 'Dosya adı boş olamaz.' }
  if (isBlockedFile(clean, '')) {
    return { error: 'Güvenlik nedeniyle bu dosya uzantısına izin verilmez.' }
  }

  await ensureStorageSchema()

  const updated = await prisma.storage_files.updateMany({
    where: { id: fileId, agency_id: agencyId },
    data: { file_name: clean, updated_at: new Date() },
  })
  if (updated.count === 0) return { error: 'Dosya bulunamadı.' }

  revalidateStoragePaths()
  return { success: true }
}

export async function toggleFileClientVisibilityAction(
  fileId: string,
  isVisible: boolean
): Promise<{ success?: boolean; error?: string }> {
  if (!isValidUuid(fileId)) return { error: 'Geçersiz dosya kimliği.' }
  const actor = await getStorageActor()
  if ('error' in actor) return { error: actor.error }
  const { user, agencyId } = actor

  if (user.role === 'customer') {
    return { error: 'Bu işlem için yetkiniz yok.' }
  }

  await ensureStorageSchema()

  const updated = await prisma.storage_files.updateMany({
    where: { id: fileId, agency_id: agencyId, status: 'ready' },
    data: { is_client_visible: isVisible, updated_at: new Date() },
  })
  if (updated.count === 0) return { error: 'Dosya bulunamadı.' }

  revalidateStoragePaths()
  return { success: true }
}

export async function trashStorageFileAction(
  fileId: string
): Promise<{ success?: boolean; error?: string }> {
  if (!isValidUuid(fileId)) return { error: 'Geçersiz dosya kimliği.' }
  const actor = await getStorageActor()
  if ('error' in actor) return { error: actor.error }
  const { user, agencyId } = actor

  await ensureStorageSchema()

  const file = await prisma.storage_files.findFirst({
    where: { id: fileId, agency_id: agencyId, status: 'ready' },
    select: { id: true, uploaded_by_id: true },
  })
  if (!file) return { error: 'Dosya bulunamadı.' }

  if (user.role === 'customer' && file.uploaded_by_id !== user.id) {
    return { error: 'Yalnızca kendi yüklediğiniz dosyaları kaldırabilirsiniz.' }
  }

  await prisma.storage_files.update({
    where: { id: file.id },
    data: {
      status: 'trashed',
      deleted_at: new Date(),
      updated_at: new Date(),
    },
  })

  revalidateStoragePaths()
  return { success: true }
}

export async function restoreStorageFileAction(
  fileId: string
): Promise<{ success?: boolean; error?: string }> {
  if (!isValidUuid(fileId)) return { error: 'Geçersiz dosya kimliği.' }
  const actor = await getStorageActor()
  if ('error' in actor) return { error: actor.error }
  const { user, agencyId } = actor

  if (user.role !== 'agency_owner') {
    return { error: 'Çöp kutusundan geri yükleme yalnızca Ajans Sahibi tarafından yapılabilir.' }
  }

  await ensureStorageSchema()

  const updated = await prisma.storage_files.updateMany({
    where: { id: fileId, agency_id: agencyId, status: 'trashed' },
    data: { status: 'ready', deleted_at: null, updated_at: new Date() },
  })
  if (updated.count === 0) return { error: 'Dosya bulunamadı.' }

  revalidateStoragePaths()
  return { success: true }
}

export async function permanentlyDeleteStorageFileAction(
  fileId: string
): Promise<{ success?: boolean; error?: string }> {
  if (!isValidUuid(fileId)) return { error: 'Geçersiz dosya kimliği.' }
  const actor = await getStorageActor()
  if ('error' in actor) return { error: actor.error }
  const { user, agencyId } = actor

  if (user.role !== 'agency_owner') {
    return { error: 'Kalıcı silme işlemi yalnızca Ajans Sahibi tarafından yapılabilir.' }
  }

  await ensureStorageSchema()

  const file = await prisma.storage_files.findFirst({
    where: { id: fileId, agency_id: agencyId },
    select: { id: true, storage_key: true },
  })
  if (!file) return { error: 'Dosya bulunamadı.' }

  if (isR2Configured()) {
    await deleteStorageObject(file.storage_key).catch((err) => {
      console.error('R2 deleteStorageObject warning:', file.storage_key, err)
    })
  }

  await prisma.storage_files.delete({ where: { id: file.id } })
  revalidateStoragePaths()
  return { success: true }
}

export async function emptyStorageTrashAction(): Promise<{
  success?: boolean
  deletedCount?: number
  error?: string
}> {
  const actor = await getStorageActor()
  if ('error' in actor) return { error: actor.error }
  const { user, agencyId } = actor

  if (user.role !== 'agency_owner') {
    return { error: 'Çöp kutusunu boşaltma yetkisi yalnızca Ajans Sahibindedir.' }
  }

  await ensureStorageSchema()

  const trashed = await prisma.storage_files.findMany({
    where: { agency_id: agencyId, status: 'trashed' },
    select: { id: true, storage_key: true },
  })

  if (isR2Configured()) {
    for (const f of trashed) {
      await deleteStorageObject(f.storage_key).catch(() => {})
    }
  }

  await prisma.storage_files.deleteMany({
    where: { agency_id: agencyId, status: 'trashed' },
  })

  revalidateStoragePaths()
  return { success: true, deletedCount: trashed.length }
}

export async function getTaskFilesAction(
  taskId: string
): Promise<{ files: StorageFileDTO[]; isR2Ready: boolean; error?: string }> {
  if (!isValidUuid(taskId)) return { files: [], isR2Ready: isR2Configured(), error: 'Geçersiz görev.' }
  const actor = await getStorageActor()
  if ('error' in actor) return { files: [], isR2Ready: isR2Configured(), error: actor.error }
  const { user, agencyId } = actor

  await ensureStorageSchema()

  const rows = await prisma.storage_files.findMany({
    where: {
      agency_id: agencyId,
      task_id: taskId,
      status: 'ready',
      ...(user.role === 'customer' ? { is_client_visible: true, brand_id: user.brandId ?? '' } : {}),
    },
    include: {
      brands: { select: { name: true } },
      storage_folders: { select: { name: true } },
      uploader: { select: { first_name: true, last_name: true } },
    },
    orderBy: [{ version: 'desc' }, { created_at: 'desc' }],
  })

  return {
    isR2Ready: isR2Configured(),
    files: rows.map((f) => ({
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
      status: 'ready',
      isClientVisible: f.is_client_visible,
      uploaderName: f.uploader
        ? [f.uploader.first_name, f.uploader.last_name].filter(Boolean).join(' ') || 'Kullanıcı'
        : 'Kullanıcı',
      uploadedById: f.uploaded_by_id,
      deletedAt: null,
      createdAt: f.created_at.toISOString(),
    })),
  }
}
