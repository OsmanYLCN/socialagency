'use client'

import { useMemo, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  Archive,
  Check,
  ChevronRight,
  CloudUpload,
  Download,
  Eye,
  EyeOff,
  File as FileIcon,
  FileArchive,
  FileImage,
  FileText,
  Film,
  Folder,
  FolderOpen,
  FolderPlus,
  HardDrive,
  LayoutGrid,
  List,
  Loader2,
  Palette,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import {
  createStorageFolderAction,
  emptyStorageTrashAction,
  getFileSignedUrlAction,
  permanentlyDeleteStorageFileAction,
  renameStorageFileAction,
  restoreStorageFileAction,
  toggleFileClientVisibilityAction,
  trashStorageFileAction,
} from '@/app/actions/storage'
import { uploadFileDirectlyToR2 } from '@/lib/storage-client'
import type { MediaVaultInitialData } from '@/lib/storage-loader'
import {
  formatBytes,
  getFileCategory,
  isPreviewableFile,
  type FileCategory,
  type StorageFileDTO,
} from '@/lib/storage-shared'
import { formatDateWithSettings } from '@/lib/settings'

type NavScope =
  | { type: 'all' }
  | { type: 'general' }
  | { type: 'brand'; brandId: string }
  | { type: 'folder'; brandId: string | null; folderId: string }
  | { type: 'trash' }

interface ActiveUploadItem {
  id: string
  fileName: string
  sizeBytes: number
  percent: number
  status: 'uploading' | 'done' | 'error' | 'aborted'
  error?: string
  controller: AbortController
}

function getCategoryIcon(category: FileCategory, cls = 'h-5 w-5') {
  switch (category) {
    case 'video':
      return <Film className={`${cls} text-rose-500`} />
    case 'image':
      return <FileImage className={`${cls} text-sky-500`} />
    case 'design':
      return <Palette className={`${cls} text-purple-500`} />
    case 'document':
      return <FileText className={`${cls} text-amber-500`} />
    case 'archive':
      return <FileArchive className={`${cls} text-emerald-500`} />
    default:
      return <FileIcon className={`${cls} text-slate-400`} />
  }
}

export function MediaVaultClient({ initialData }: { initialData: MediaVaultInitialData }) {
  const router = useRouter()
  const { role, currentUserId, isR2Ready, brands, folders, files, quota, customerUploadFolderId } =
    initialData

  const isOwner = role === 'agency_owner'
  const isCustomer = role === 'customer'

  const [scope, setScope] = useState<NavScope>(
    isCustomer && brands[0] ? { type: 'brand', brandId: brands[0].id } : { type: 'all' }
  )
  const [expandedBrands, setExpandedBrands] = useState<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {}
    if (brands[0]) map[brands[0].id] = true
    return map
  })
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<'all' | FileCategory>('all')
  const [isDragging, setIsDragging] = useState(false)
  const [uploads, setUploads] = useState<ActiveUploadItem[]>([])
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [isNewFolderOpen, setIsNewFolderOpen] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const [renameTarget, setRenameTarget] = useState<{ id: string; name: string } | null>(null)
  const [previewState, setPreviewState] = useState<{
    file: StorageFileDTO
    url: string | null
    loading: boolean
    error?: string
  } | null>(null)
  const [busyFileId, setBusyFileId] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const fileInputRef = useRef<HTMLInputElement>(null)

  const readyFiles = useMemo(() => files.filter((f) => f.status === 'ready'), [files])
  const trashedFiles = useMemo(() => files.filter((f) => f.status === 'trashed'), [files])

  const filteredFiles = useMemo(() => {
    const base = scope.type === 'trash' ? trashedFiles : readyFiles
    const q = search.trim().toLocaleLowerCase('tr-TR')

    return base.filter((f) => {
      if (scope.type === 'general' && f.brandId !== null) return false
      if (scope.type === 'brand' && f.brandId !== scope.brandId) return false
      if (scope.type === 'folder' && f.folderId !== scope.folderId) return false
      if (categoryFilter !== 'all' && getFileCategory(f.mimeType, f.fileName) !== categoryFilter) {
        return false
      }
      if (!q) return true
      return (
        f.fileName.toLocaleLowerCase('tr-TR').includes(q) ||
        (f.brandName ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
        (f.folderName ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
        f.uploaderName.toLocaleLowerCase('tr-TR').includes(q)
      )
    })
  }, [scope, readyFiles, trashedFiles, search, categoryFilter])

  const quotaPct = useMemo(() => {
    if (!quota.maxStorageGb) return 0
    const maxBytes = quota.maxStorageGb * 1024 * 1024 * 1024
    if (maxBytes <= 0) return 0
    return Math.min(100, Math.round((quota.usedBytes / maxBytes) * 100))
  }, [quota])

  const currentScopeLabel = useMemo(() => {
    if (scope.type === 'all') return 'Tüm Dosyalar'
    if (scope.type === 'general') return 'Ajans Geneli'
    if (scope.type === 'trash') return 'Çöp Kutusu'
    if (scope.type === 'brand') {
      return brands.find((b) => b.id === scope.brandId)?.name ?? 'Marka'
    }
    const folder = folders.find((f) => f.id === scope.folderId)
    const brand = scope.brandId ? brands.find((b) => b.id === scope.brandId) : null
    return brand && folder ? `${brand.name} / ${folder.name}` : folder?.name ?? 'Klasör'
  }, [scope, brands, folders])

  const uploadTarget = useMemo(() => {
    if (isCustomer) {
      return {
        brandId: brands[0]?.id ?? null,
        folderId: customerUploadFolderId,
        isClientVisible: true,
      }
    }
    if (scope.type === 'folder') {
      return { brandId: scope.brandId, folderId: scope.folderId, isClientVisible: false }
    }
    if (scope.type === 'brand') {
      return { brandId: scope.brandId, folderId: null, isClientVisible: false }
    }
    return { brandId: null, folderId: null, isClientVisible: false }
  }, [isCustomer, brands, customerUploadFolderId, scope])

  async function handleFilesSelected(fileList: FileList | File[]) {
    const picked = Array.from(fileList)
    if (picked.length === 0) return
    setFeedback(null)

    if (scope.type === 'trash') {
      setFeedback({ type: 'error', text: 'Çöp kutusuna doğrudan dosya yüklenemez. Önce bir klasör seçin.' })
      return
    }

    for (const file of picked) {
      const uploadItemId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      const controller = new AbortController()

      setUploads((prev) => [
        {
          id: uploadItemId,
          fileName: file.name,
          sizeBytes: file.size,
          percent: 0,
          status: 'uploading',
          controller,
        },
        ...prev,
      ])

      const res = await uploadFileDirectlyToR2({
        file,
        brandId: uploadTarget.brandId,
        folderId: uploadTarget.folderId,
        isClientVisible: uploadTarget.isClientVisible,
        signal: controller.signal,
        onProgress: (info) => {
          setUploads((prev) =>
            prev.map((u) => (u.id === uploadItemId ? { ...u, percent: info.percent } : u))
          )
        },
      })

      if (res.aborted) {
        setUploads((prev) =>
          prev.map((u) => (u.id === uploadItemId ? { ...u, status: 'aborted' } : u))
        )
      } else if (res.error) {
        setUploads((prev) =>
          prev.map((u) =>
            u.id === uploadItemId ? { ...u, status: 'error', error: res.error } : u
          )
        )
      } else {
        setUploads((prev) =>
          prev.map((u) => (u.id === uploadItemId ? { ...u, percent: 100, status: 'done' } : u))
        )
        router.refresh()
      }
    }
  }

  async function handleOpenPreview(file: StorageFileDTO) {
    setPreviewState({ file, url: null, loading: true })
    const res = await getFileSignedUrlAction(file.id, 'preview')
    if (res.error || !res.url) {
      setPreviewState({
        file,
        url: null,
        loading: false,
        error: res.error ?? 'Önizleme bağlantısı alınamadı.',
      })
    } else {
      setPreviewState({ file, url: res.url, loading: false })
    }
  }

  async function handleDownload(file: StorageFileDTO) {
    setBusyFileId(file.id)
    setFeedback(null)
    const res = await getFileSignedUrlAction(file.id, 'download')
    setBusyFileId(null)
    if (res.error || !res.url) {
      setFeedback({ type: 'error', text: res.error ?? 'İndirme bağlantısı üretilemedi.' })
      return
    }
    const a = document.createElement('a')
    a.href = res.url
    a.download = file.fileName
    a.rel = 'noopener noreferrer'
    a.click()
  }

  function handleCreateFolder(e: React.FormEvent) {
    e.preventDefault()
    if (!newFolderName.trim()) return
    const targetBrandId =
      scope.type === 'brand' ? scope.brandId : scope.type === 'folder' ? scope.brandId : null
    const targetParentId = scope.type === 'folder' ? scope.folderId : null

    startTransition(async () => {
      const res = await createStorageFolderAction({
        name: newFolderName.trim(),
        brandId: targetBrandId,
        parentId: targetParentId,
      })
      if (res.error) {
        setFeedback({ type: 'error', text: res.error })
      } else {
        setNewFolderName('')
        setIsNewFolderOpen(false)
        setFeedback({ type: 'success', text: 'Yeni klasör oluşturuldu.' })
        router.refresh()
      }
    })
  }

  function handleRenameSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!renameTarget || !renameTarget.name.trim()) return
    const { id, name } = renameTarget
    startTransition(async () => {
      const res = await renameStorageFileAction(id, name.trim())
      if (res.error) {
        setFeedback({ type: 'error', text: res.error })
      } else {
        setRenameTarget(null)
        setFeedback({ type: 'success', text: 'Dosya adı güncellendi.' })
        router.refresh()
      }
    })
  }

  function handleToggleClientVisible(file: StorageFileDTO) {
    setBusyFileId(file.id)
    startTransition(async () => {
      const res = await toggleFileClientVisibilityAction(file.id, !file.isClientVisible)
      setBusyFileId(null)
      if (res.error) setFeedback({ type: 'error', text: res.error })
      else router.refresh()
    })
  }

  function handleTrash(file: StorageFileDTO) {
    setBusyFileId(file.id)
    startTransition(async () => {
      const res = await trashStorageFileAction(file.id)
      setBusyFileId(null)
      if (res.error) setFeedback({ type: 'error', text: res.error })
      else {
        setFeedback({ type: 'success', text: `"${file.fileName}" çöp kutusuna taşındı.` })
        router.refresh()
      }
    })
  }

  function handleRestore(file: StorageFileDTO) {
    setBusyFileId(file.id)
    startTransition(async () => {
      const res = await restoreStorageFileAction(file.id)
      setBusyFileId(null)
      if (res.error) setFeedback({ type: 'error', text: res.error })
      else {
        setFeedback({ type: 'success', text: `"${file.fileName}" geri yüklendi.` })
        router.refresh()
      }
    })
  }

  function handlePermanentDelete(file: StorageFileDTO) {
    if (!window.confirm(`"${file.fileName}" dosyasını kalıcı olarak silmek istiyor musunuz?`)) {
      return
    }
    setBusyFileId(file.id)
    startTransition(async () => {
      const res = await permanentlyDeleteStorageFileAction(file.id)
      setBusyFileId(null)
      if (res.error) setFeedback({ type: 'error', text: res.error })
      else {
        setFeedback({ type: 'success', text: 'Dosya kalıcı olarak silindi.' })
        router.refresh()
      }
    })
  }

  function handleEmptyTrash() {
    if (
      !window.confirm(
        `Çöp kutusundaki ${trashedFiles.length} dosyayı kalıcı olarak silmek istediğinize emin misiniz?`
      )
    ) {
      return
    }
    startTransition(async () => {
      const res = await emptyStorageTrashAction()
      if (res.error) setFeedback({ type: 'error', text: res.error })
      else {
        setFeedback({ type: 'success', text: 'Çöp kutusu boşaltıldı.' })
        router.refresh()
      }
    })
  }

  return (
    <div className="space-y-5">
      {/* Üst Başlık ve Hızlı Aksiyonlar */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-300">
            <HardDrive className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
              Medya Kasası
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isCustomer && scope.type !== 'trash' && (
            <button
              type="button"
              onClick={() => setIsNewFolderOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-[#272b37] dark:bg-[#16181f] dark:text-slate-200 cursor-pointer"
            >
              <FolderPlus className="h-4 w-4 text-indigo-500" />
              <span>Yeni Klasör</span>
            </button>
          )}

          {scope.type === 'trash' && isOwner && trashedFiles.length > 0 && (
            <button
              type="button"
              disabled={isPending}
              onClick={handleEmptyTrash}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              <span>Çöp Kutusunu Boşalt</span>
            </button>
          )}

          {scope.type !== 'trash' && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) {
                    void handleFilesSelected(e.target.files)
                    e.target.value = ''
                  }
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-indigo-700 cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                <span>{isCustomer ? 'Ajansa Dosya Yükle' : 'Dosya Yükle'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* R2 Yapılandırma Bilgilendirmesi */}
      {!isR2Ready && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/25 dark:text-amber-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <p className="font-bold">Cloudflare R2 bağlantısı bekleniyor</p>
            <p className="mt-0.5 text-[11px] opacity-90">
              Medya Kasası arayüzü ve kota sistemi hazır. Dosya yükleme ve indirmeyi etkinleştirmek
              için ortam değişkenlerine <code className="font-mono">R2_ACCOUNT_ID</code>,{' '}
              <code className="font-mono">R2_ACCESS_KEY_ID</code>,{' '}
              <code className="font-mono">R2_SECRET_ACCESS_KEY</code> ve{' '}
              <code className="font-mono">R2_BUCKET_NAME</code> bilgilerini eklemeniz yeterli.
            </p>
          </div>
        </div>
      )}

      {/* Geri Bildirim */}
      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold ${
            feedback.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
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

      {/* Aktif Yükleme Kuyruğu */}
      {uploads.length > 0 && (
        <div className="rounded-2xl border border-indigo-200/80 bg-white p-4 shadow-xs space-y-2.5 dark:border-[#272b37] dark:bg-[#16181f]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
              Yükleme Durumu ({uploads.length})
            </p>
            {uploads.every((u) => u.status !== 'uploading') && (
              <button
                type="button"
                onClick={() => setUploads([])}
                className="text-[11px] font-semibold text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                Listeyi Temizle
              </button>
            )}
          </div>
          <div className="space-y-2">
            {uploads.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5 text-xs dark:border-[#272b37] dark:bg-[#1a1d25]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span data-no-translate="true" className="truncate font-semibold text-slate-800 dark:text-slate-200">
                    {item.fileName}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {formatBytes(item.sizeBytes)}
                    </span>
                    {item.status === 'uploading' && (
                      <>
                        <span className="font-bold text-indigo-600 tabular-nums dark:text-indigo-400">
                          %{item.percent}
                        </span>
                        <button
                          type="button"
                          onClick={() => item.controller.abort()}
                          title="Yüklemeyi İptal Et"
                          className="rounded p-0.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                    {item.status === 'done' && (
                      <span className="inline-flex items-center gap-1 font-bold text-emerald-600 dark:text-emerald-400">
                        <Check className="h-3.5 w-3.5" />
                        Tamamlandı
                      </span>
                    )}
                    {item.status === 'aborted' && (
                      <span className="font-semibold text-slate-400">İptal edildi</span>
                    )}
                    {item.status === 'error' && (
                      <span className="font-semibold text-rose-600 dark:text-rose-400">Hata</span>
                    )}
                  </div>
                </div>
                {item.status === 'uploading' && (
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#272b37]">
                    <div
                      className="h-full rounded-full bg-indigo-500 transition-all duration-150"
                      style={{ width: `${item.percent}%` }}
                    />
                  </div>
                )}
                {item.error && (
                  <p className="mt-1 text-[11px] font-medium text-rose-600 dark:text-rose-400">
                    {item.error}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Ana 2 Sütun Düzeni: Klasör Ağacı + Dosyalar */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Sol: Klasör Ağacı & Depolama Kotası */}
        <aside className="lg:col-span-3 space-y-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs space-y-1 dark:border-[#272b37] dark:bg-[#16181f]">
            {!isCustomer && (
              <>
                <button
                  type="button"
                  onClick={() => setScope({ type: 'all' })}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                    scope.type === 'all'
                      ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300'
                      : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-[#1e212b]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <FolderOpen className="h-4 w-4" />
                    <span>Tüm Dosyalar</span>
                  </span>
                  <span className="text-[11px] tabular-nums opacity-70">{readyFiles.length}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setScope({ type: 'general' })}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    scope.type === 'general'
                      ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300'
                      : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-[#1e212b]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <Archive className="h-4 w-4" />
                    <span>Ajans Geneli</span>
                  </span>
                </button>
              </>
            )}

            {/* Marka Klasörleri */}
            <div className="pt-2">
              <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {isCustomer ? 'Marka Klasörleri' : 'Markalar'}
              </p>
              <div className="space-y-0.5 max-h-96 overflow-y-auto">
                {brands.map((brand) => {
                  const brandFolders = folders.filter((f) => f.brandId === brand.id)
                  const isExpanded = isCustomer || Boolean(expandedBrands[brand.id])
                  const isBrandActive = scope.type === 'brand' && scope.brandId === brand.id
                  return (
                    <div key={brand.id}>
                      <div className="flex items-center gap-1">
                        {!isCustomer && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedBrands((prev) => ({
                                ...prev,
                                [brand.id]: !prev[brand.id],
                              }))
                            }
                            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1e212b] cursor-pointer"
                            aria-label="Klasörleri aç"
                          >
                            <ChevronRight
                              className={`h-3.5 w-3.5 transition-transform ${
                                isExpanded ? 'rotate-90' : ''
                              }`}
                            />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setScope({ type: 'brand', brandId: brand.id })
                            setExpandedBrands((prev) => ({ ...prev, [brand.id]: true }))
                          }}
                          className={`flex flex-1 items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs font-semibold transition-colors cursor-pointer ${
                            isBrandActive
                              ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300'
                              : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-[#1e212b]'
                          }`}
                        >
                          <Folder className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
                          <span data-no-translate="true" className="truncate">
                            {brand.name}
                          </span>
                        </button>
                      </div>

                      {isExpanded && brandFolders.length > 0 && (
                        <div className="ml-6 mt-0.5 space-y-0.5 border-l border-slate-100 pl-2 dark:border-[#272b37]">
                          {brandFolders.map((folder) => {
                            const isFolderActive =
                              scope.type === 'folder' && scope.folderId === folder.id
                            return (
                              <button
                                key={folder.id}
                                type="button"
                                onClick={() =>
                                  setScope({
                                    type: 'folder',
                                    brandId: brand.id,
                                    folderId: folder.id,
                                  })
                                }
                                className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11px] font-medium transition-colors cursor-pointer ${
                                  isFolderActive
                                    ? 'bg-indigo-50 font-bold text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300'
                                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-[#1e212b]'
                                }`}
                              >
                                <span className="truncate">{folder.name}</span>
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            {!isCustomer && (
              <div className="mt-2 border-t border-slate-100 pt-2 dark:border-[#272b37]">
                <button
                  type="button"
                  onClick={() => setScope({ type: 'trash' })}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    scope.type === 'trash'
                      ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                      : 'text-slate-500 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-[#1e212b]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <Trash2 className="h-4 w-4" />
                    <span>Çöp Kutusu</span>
                  </span>
                  {trashedFiles.length > 0 && (
                    <span className="rounded-md bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 tabular-nums dark:bg-rose-950/60 dark:text-rose-300">
                      {trashedFiles.length}
                    </span>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Depolama Kotası Kartı */}
          {!isCustomer && (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs space-y-2.5 dark:border-[#272b37] dark:bg-[#16181f]">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-slate-700 dark:text-slate-200">Depolama Kotası</span>
                <span className="tabular-nums text-indigo-600 dark:text-indigo-400">
                  {quota.maxStorageGb ? `%${quotaPct}` : 'Sınırsız'}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#202430]">
                <div
                  className={`h-full rounded-full transition-all ${
                    quotaPct >= 90
                      ? 'bg-rose-500'
                      : quotaPct >= 75
                        ? 'bg-amber-500'
                        : 'bg-indigo-500'
                  }`}
                  style={{ width: quota.maxStorageGb ? `${Math.max(3, quotaPct)}%` : '12%' }}
                />
              </div>
              <p className="text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                {formatBytes(quota.usedBytes)} /{' '}
                {quota.maxStorageGb ? `${quota.maxStorageGb} GB` : 'Sınırsız'}
              </p>
            </div>
          )}
        </aside>

        {/* Sağ: Dosya Alanı & Sürükle-Bırak */}
        <section
          className="lg:col-span-9 space-y-4"
          onDragOver={(e) => {
            e.preventDefault()
            if (scope.type !== 'trash') setIsDragging(true)
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setIsDragging(false)
            if (scope.type !== 'trash' && e.dataTransfer.files.length > 0) {
              void handleFilesSelected(e.dataTransfer.files)
            }
          }}
        >
          {/* Arama & Görünüm Çubuğu */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {currentScopeLabel}{' '}
                <span className="text-xs font-semibold text-slate-400">
                  ({filteredFiles.length})
                </span>
              </p>
              <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-[#272b37] dark:bg-[#1a1d25]">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  title="Izgara Görünümü"
                  className={`rounded-lg p-1.5 transition-colors cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-white text-indigo-600 shadow-2xs dark:bg-[#252936] dark:text-indigo-300'
                      : 'text-slate-400 hover:text-slate-600'
                  }`}
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  title="Liste Görünümü"
                  className={`rounded-lg p-1.5 transition-colors cursor-pointer ${
                    viewMode === 'list'
                      ? 'bg-white text-indigo-600 shadow-2xs dark:bg-[#252936] dark:text-indigo-300'
                      : 'text-slate-400 hover:text-slate-600'
                  }`}
                >
                  <List className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Dosya adı, marka veya yükleyen ara..."
                  className="h-9.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3 text-xs text-slate-800 outline-none focus:border-indigo-500 focus:bg-white dark:border-[#272b37] dark:bg-[#12141b] dark:text-slate-100"
                />
              </div>

              <div className="flex flex-wrap gap-1">
                {(
                  [
                    { id: 'all', label: 'Tümü' },
                    { id: 'video', label: 'Video' },
                    { id: 'image', label: 'Görsel' },
                    { id: 'design', label: 'Tasarım' },
                    { id: 'document', label: 'Belge' },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryFilter(cat.id)}
                    className={`rounded-xl px-3 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                      categoryFilter === cat.id
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-[#1e212b] dark:text-slate-300'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Sürükle-Bırak Alanı */}
          {isDragging && (
            <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-indigo-400 bg-indigo-50/70 py-10 text-center dark:bg-indigo-950/30">
              <CloudUpload className="h-9 w-9 text-indigo-500" />
              <p className="mt-2 text-sm font-bold text-indigo-700 dark:text-indigo-300">
                Dosyaları buraya bırakın
              </p>
              <p className="text-xs text-indigo-600/80 dark:text-indigo-300/80">
                Doğrudan Cloudflare R2 kasasına güvenle yüklenecek
              </p>
            </div>
          )}

          {/* Dosya İçeriği */}
          {filteredFiles.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-16 text-center dark:border-[#272b37] dark:bg-[#16181f]">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-500 dark:bg-indigo-950/40 dark:text-indigo-300">
                <CloudUpload className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-bold text-slate-800 dark:text-slate-200">
                {scope.type === 'trash'
                  ? 'Çöp kutusu boş'
                  : 'Bu klasörde henüz dosya bulunmuyor'}
              </p>
              {scope.type !== 'trash' && (
                <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                  Video, görsel, PSD/AI veya belgeleri buraya sürükleyip bırakabilir ya da yukarıdaki
                  butondan seçebilirsiniz.
                </p>
              )}
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredFiles.map((file) => {
                const cat = getFileCategory(file.mimeType, file.fileName)
                const canPreview = isPreviewableFile(file.mimeType, file.fileName)
                const isBusy = busyFileId === file.id
                const canTrash =
                  scope.type !== 'trash' && (!isCustomer || file.uploadedById === currentUserId)

                return (
                  <div
                    key={file.id}
                    className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition-all hover:border-indigo-200 dark:border-[#272b37] dark:bg-[#16181f] dark:hover:border-indigo-800/60"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-50 border border-slate-100 dark:border-[#272b37] dark:bg-[#1a1d25]">
                          {getCategoryIcon(cat)}
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-1">
                          {file.taskId && (
                            <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
                              v{file.version}
                            </span>
                          )}
                          {!isCustomer && file.status === 'ready' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleToggleClientVisible(file)}
                              title={
                                file.isClientVisible
                                  ? 'Müşteriye Açık (Gizlemek için tıkla)'
                                  : 'Sadece Ajans Görür (Müşteriye açmak için tıkla)'
                              }
                              className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
                                file.isClientVisible
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
                                  : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-400'
                              }`}
                            >
                              {file.isClientVisible ? (
                                <Eye className="h-3 w-3" />
                              ) : (
                                <EyeOff className="h-3 w-3" />
                              )}
                              <span>{file.isClientVisible ? 'Müşteri' : 'İç'}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <p
                        data-no-translate="true"
                        title={file.fileName}
                        className="mt-3 truncate text-xs font-bold text-slate-900 dark:text-slate-100"
                      >
                        {file.fileName}
                      </p>
                      <p className="mt-1 truncate text-[11px] text-slate-400">
                        <span data-no-translate="true">{file.brandName ?? 'Ajans Geneli'}</span>
                        {file.folderName ? ` • ${file.folderName}` : ''}
                      </p>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                        <span className="tabular-nums font-semibold">
                          {formatBytes(file.sizeBytes)}
                        </span>
                        <span suppressHydrationWarning>{formatDateWithSettings(file.createdAt)}</span>
                      </div>
                    </div>

                    <div className="mt-3.5 flex items-center justify-between gap-1.5 border-t border-slate-100 pt-3 dark:border-[#272b37]">
                      <div className="flex items-center gap-1">
                        {canPreview && (
                          <button
                            type="button"
                            onClick={() => void handleOpenPreview(file)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50 dark:border-[#272b37] dark:text-slate-200 dark:hover:bg-[#1e212b] cursor-pointer"
                          >
                            <Eye className="h-3 w-3" />
                            <span>Önizle</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDownload(file)}
                          className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50 dark:bg-indigo-950/50 dark:text-indigo-300 cursor-pointer"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Download className="h-3 w-3" />
                          )}
                          <span>İndir</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        {scope.type === 'trash' ? (
                          isOwner && (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleRestore(file)}
                                title="Geri Yükle"
                                className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 cursor-pointer"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handlePermanentDelete(file)}
                                title="Kalıcı Sil"
                                className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )
                        ) : (
                          <>
                            {!isCustomer && (
                              <button
                                type="button"
                                onClick={() => setRenameTarget({ id: file.id, name: file.fileName })}
                                title="Yeniden Adlandır"
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#1e212b] cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canTrash && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleTrash(file)}
                                title="Çöp Kutusuna Taşı"
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-[#272b37] dark:bg-[#16181f]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:border-[#272b37] dark:bg-[#14161d]">
                    <tr>
                      <th className="px-4 py-3">Dosya</th>
                      <th className="px-4 py-3">Konum</th>
                      <th className="px-4 py-3">Boyut</th>
                      <th className="px-4 py-3">Tarih</th>
                      <th className="px-4 py-3 text-right">İşlem</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#272b37]">
                    {filteredFiles.map((file) => {
                      const cat = getFileCategory(file.mimeType, file.fileName)
                      const canPreview = isPreviewableFile(file.mimeType, file.fileName)
                      const isBusy = busyFileId === file.id
                      const canTrash =
                        scope.type !== 'trash' && (!isCustomer || file.uploadedById === currentUserId)
                      return (
                        <tr key={file.id} className="hover:bg-slate-50/60 dark:hover:bg-[#1a1d25]">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              {getCategoryIcon(cat, 'h-4 w-4 shrink-0')}
                              <span
                                data-no-translate="true"
                                className="max-w-xs truncate font-bold text-slate-900 dark:text-slate-100"
                              >
                                {file.fileName}
                              </span>
                              {file.taskId && (
                                <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
                                  v{file.version}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-slate-500 dark:text-slate-400">
                            <span data-no-translate="true">{file.brandName ?? 'Ajans Geneli'}</span>
                            {file.folderName ? ` / ${file.folderName}` : ''}
                          </td>
                          <td className="px-4 py-3 tabular-nums font-medium text-slate-600 dark:text-slate-300">
                            {formatBytes(file.sizeBytes)}
                          </td>
                          <td className="px-4 py-3 text-slate-500" suppressHydrationWarning>
                            {formatDateWithSettings(file.createdAt)}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              {canPreview && (
                                <button
                                  type="button"
                                  onClick={() => void handleOpenPreview(file)}
                                  className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50 dark:border-[#272b37] dark:text-slate-200 cursor-pointer"
                                >
                                  Önizle
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleDownload(file)}
                                className="rounded-lg bg-indigo-50 px-2 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:text-indigo-300 cursor-pointer"
                              >
                                İndir
                              </button>
                              {scope.type === 'trash' && isOwner && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleRestore(file)}
                                    className="rounded-lg p-1 text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                                    title="Geri Yükle"
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handlePermanentDelete(file)}
                                    className="rounded-lg p-1 text-rose-600 hover:bg-rose-50 cursor-pointer"
                                    title="Kalıcı Sil"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              )}
                              {canTrash && (
                                <button
                                  type="button"
                                  onClick={() => handleTrash(file)}
                                  className="rounded-lg p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                                  title="Çöp Kutusuna Taşı"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Yeni Klasör Modalı */}
      {isNewFolderOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsNewFolderOpen(false)
          }}
        >
          <form
            onSubmit={handleCreateFolder}
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4 dark:border-[#272b37] dark:bg-[#16181f]"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Yeni Klasör Oluştur
            </h3>
            <input
              type="text"
              required
              maxLength={100}
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Örn: Ocak Kampanya Çekimleri"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsNewFolderOpen(false)}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 dark:border-[#272b37] dark:text-slate-300 cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                Oluştur
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Yeniden Adlandır Modalı */}
      {renameTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRenameTarget(null)
          }}
        >
          <form
            onSubmit={handleRenameSubmit}
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4 dark:border-[#272b37] dark:bg-[#16181f]"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Dosya Adını Değiştir
            </h3>
            <input
              type="text"
              required
              maxLength={240}
              value={renameTarget.name}
              onChange={(e) =>
                setRenameTarget((prev) => (prev ? { ...prev, name: e.target.value } : null))
              }
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-[#272b37] dark:bg-[#1a1d25] dark:text-slate-100"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 dark:border-[#272b37] dark:text-slate-300 cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                Kaydet
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Uygulama İçi Dosya Önizleme Modalı */}
      {previewState && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewState(null)
          }}
        >
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-[#272b37] dark:bg-[#16181f]">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 dark:border-[#272b37]">
              <div className="min-w-0">
                <p
                  data-no-translate="true"
                  className="truncate text-sm font-bold text-slate-900 dark:text-slate-100"
                >
                  {previewState.file.fileName}
                </p>
                <p className="text-[11px] text-slate-400">
                  {formatBytes(previewState.file.sizeBytes)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownload(previewState.file)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Orijinal İndir</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewState(null)}
                  className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1e212b] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex flex-1 items-center justify-center overflow-auto bg-slate-950/90 p-4 min-h-80">
              {previewState.loading ? (
                <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
              ) : previewState.error || !previewState.url ? (
                <p className="text-xs font-semibold text-rose-300">
                  {previewState.error ?? 'Dosya önizlenemedi.'}
                </p>
              ) : getFileCategory(previewState.file.mimeType, previewState.file.fileName) ===
                'video' ? (
                <video
                  src={previewState.url}
                  controls
                  playsInline
                  className="max-h-[72vh] max-w-full rounded-xl"
                />
              ) : getFileCategory(previewState.file.mimeType, previewState.file.fileName) ===
                'image' ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewState.url}
                  alt={previewState.file.fileName}
                  className="max-h-[72vh] max-w-full rounded-xl object-contain"
                />
              ) : (
                <iframe
                  src={previewState.url}
                  title={previewState.file.fileName}
                  className="h-[72vh] w-full rounded-xl bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
