// Hem istemci hem sunucu tarafında güvenli Medya Kasası sabitleri ve yardımcıları

export const MULTIPART_THRESHOLD_BYTES = 80 * 1024 * 1024 // 80 MB üzeri dosyalar parçalı yüklenir
export const MULTIPART_CHUNK_BYTES = 16 * 1024 * 1024 // 16 MB parça boyutu (R2 min 5 MB)
export const MAX_HARD_FILE_SIZE_BYTES = 5 * 1024 * 1024 * 1024 // 5 GB mutlak üst sınır

const BLOCKED_EXTENSIONS = new Set([
  'exe',
  'msi',
  'bat',
  'cmd',
  'sh',
  'ps1',
  'vbs',
  'js',
  'mjs',
  'cjs',
  'html',
  'htm',
  'xhtml',
  'svg',
  'php',
  'phtml',
  'jar',
  'scr',
  'com',
  'dll',
  'hta',
])

const BLOCKED_MIME_PREFIXES = ['text/html', 'application/javascript', 'text/javascript', 'image/svg+xml']

export type FileCategory = 'video' | 'image' | 'design' | 'document' | 'archive' | 'other'

export function getFileExtension(fileName: string): string {
  const clean = fileName.trim().toLowerCase()
  const idx = clean.lastIndexOf('.')
  if (idx <= 0 || idx === clean.length - 1) return ''
  return clean.slice(idx + 1)
}

export function isBlockedFile(fileName: string, mimeType: string): boolean {
  const ext = getFileExtension(fileName)
  if (ext && BLOCKED_EXTENSIONS.has(ext)) return true
  const lowerMime = (mimeType || '').toLowerCase()
  return BLOCKED_MIME_PREFIXES.some((prefix) => lowerMime.startsWith(prefix))
}

export function getFileCategory(mimeType: string, fileName: string): FileCategory {
  const mime = (mimeType || '').toLowerCase()
  const ext = getFileExtension(fileName)

  if (mime.startsWith('video/') || ['mp4', 'mov', 'webm', 'mkv', 'avi', 'm4v'].includes(ext)) {
    return 'video'
  }
  if (mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'heic', 'bmp'].includes(ext)) {
    return 'image'
  }
  if (['psd', 'ai', 'eps', 'fig', 'sketch', 'xd', 'aep', 'prproj', 'indd', 'cdr'].includes(ext)) {
    return 'design'
  }
  if (
    mime === 'application/pdf' ||
    mime.includes('word') ||
    mime.includes('spreadsheet') ||
    mime.includes('presentation') ||
    ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'csv'].includes(ext)
  ) {
    return 'document'
  }
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) {
    return 'archive'
  }
  return 'other'
}

export function isPreviewableFile(mimeType: string, fileName: string): boolean {
  const mime = (mimeType || '').toLowerCase()
  const ext = getFileExtension(fileName)
  if (['mp4', 'webm', 'mov', 'm4v'].includes(ext) || mime === 'video/mp4' || mime === 'video/webm' || mime === 'video/quicktime') {
    return true
  }
  if (['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext) || ['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(mime)) {
    return true
  }
  if (ext === 'pdf' || mime === 'application/pdf') {
    return true
  }
  return false
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let val = bytes
  let idx = 0
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024
    idx += 1
  }
  return `${val >= 100 || idx === 0 ? Math.round(val) : val.toFixed(val >= 10 ? 1 : 2)} ${units[idx]}`
}

export interface StorageBrandDTO {
  id: string
  name: string
}

export interface StorageFolderDTO {
  id: string
  brandId: string | null
  parentId: string | null
  name: string
  systemKey: string | null
  isSystem: boolean
}

export interface StorageFileDTO {
  id: string
  brandId: string | null
  brandName: string | null
  folderId: string | null
  folderName: string | null
  taskId: string | null
  fileName: string
  mimeType: string
  sizeBytes: number
  version: number
  status: 'ready' | 'trashed'
  isClientVisible: boolean
  uploaderName: string
  uploadedById: string | null
  deletedAt: string | null
  createdAt: string
}

export interface StorageQuotaDTO {
  usedBytes: number
  maxStorageGb: number | null
  maxFileSizeMb: number
  planTier: string
}
