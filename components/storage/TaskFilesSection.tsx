'use client'

import { useEffect, useRef, useState } from 'react'
import {
  CloudUpload,
  Download,
  Eye,
  File as FileIcon,
  FileImage,
  FileText,
  Film,
  Loader2,
  Palette,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import {
  getFileSignedUrlAction,
  getTaskFilesAction,
  trashStorageFileAction,
} from '@/app/actions/storage'
import { uploadFileDirectlyToR2 } from '@/lib/storage-client'
import {
  formatBytes,
  getFileCategory,
  isPreviewableFile,
  type StorageFileDTO,
} from '@/lib/storage-shared'

interface TaskFilesSectionProps {
  taskId: string
  canUpload?: boolean
  onUploaded?: () => void
}

export function TaskFilesSection({
  taskId,
  canUpload = true,
  onUploaded,
}: TaskFilesSectionProps) {
  const [files, setFiles] = useState<StorageFileDTO[]>([])
  const [isR2Ready, setIsR2Ready] = useState(true)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState<{ name: string; percent: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [preview, setPreview] = useState<{ file: StorageFileDTO; url: string } | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const onUploadedRef = useRef(onUploaded)

  useEffect(() => {
    onUploadedRef.current = onUploaded
  }, [onUploaded])

  useEffect(() => {
    let active = true
    getTaskFilesAction(taskId).then((res) => {
      if (!active) return
      setFiles(res.files)
      setIsR2Ready(res.isR2Ready)
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [taskId])

  async function handleUpload(picked: FileList | null) {
    if (!picked || picked.length === 0) return
    setError(null)
    for (const file of Array.from(picked)) {
      setUploading({ name: file.name, percent: 0 })
      const res = await uploadFileDirectlyToR2({
        file,
        taskId,
        onProgress: (info) => setUploading({ name: file.name, percent: info.percent }),
      })
      if (res.error) {
        setError(res.error)
      } else if (res.file) {
        setFiles((prev) => [res.file!, ...prev])
        onUploadedRef.current?.()
      }
    }
    setUploading(null)
  }

  async function handleAction(file: StorageFileDTO, mode: 'preview' | 'download') {
    setError(null)
    const res = await getFileSignedUrlAction(file.id, mode)
    if (res.error || !res.url) {
      setError(res.error ?? 'Bağlantı oluşturulamadı.')
      return
    }
    if (mode === 'preview') {
      setPreview({ file, url: res.url })
    } else {
      const a = document.createElement('a')
      a.href = res.url
      a.download = file.fileName
      a.click()
    }
  }

  async function handleRemove(fileId: string) {
    setError(null)
    const res = await trashStorageFileAction(fileId)
    if (res.error) {
      setError(res.error)
    } else {
      setFiles((prev) => prev.filter((f) => f.id !== fileId))
    }
  }

  function renderIcon(file: StorageFileDTO) {
    const cat = getFileCategory(file.mimeType, file.fileName)
    if (cat === 'video') return <Film className="h-4 w-4 shrink-0 text-rose-500" />
    if (cat === 'image') return <FileImage className="h-4 w-4 shrink-0 text-sky-500" />
    if (cat === 'design') return <Palette className="h-4 w-4 shrink-0 text-purple-500" />
    if (cat === 'document') return <FileText className="h-4 w-4 shrink-0 text-amber-500" />
    return <FileIcon className="h-4 w-4 shrink-0 text-slate-400" />
  }

  return (
    <div className="rounded-2xl border border-indigo-100 bg-indigo-50/35 p-4 space-y-3 dark:border-[#272b37] dark:bg-[#1a1d25]/70">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CloudUpload className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
            Medya Kasası Teslimleri ({files.length})
          </h4>
        </div>

        {canUpload && (
          <>
            <input
              ref={inputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                void handleUpload(e.target.files)
                e.target.value = ''
              }}
            />
            <button
              type="button"
              disabled={Boolean(uploading)}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Dosya Yükle</span>
            </button>
          </>
        )}
      </div>

      {!isR2Ready && (
        <p className="text-[11px] text-amber-700 dark:text-amber-300">
          Cloudflare R2 anahtarları eklendiğinde doğrudan dosya yükleme aktif olacaktır.
        </p>
      )}

      {uploading && (
        <div className="rounded-xl border border-indigo-200/70 bg-white p-2.5 text-xs dark:border-[#272b37] dark:bg-[#16181f]">
          <div className="flex items-center justify-between gap-2">
            <span data-no-translate="true" className="truncate font-semibold text-slate-700 dark:text-slate-200">
              {uploading.name}
            </span>
            <span className="font-bold text-indigo-600 tabular-nums">%{uploading.percent}</span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#272b37]">
            <div
              className="h-full rounded-full bg-indigo-500 transition-all"
              style={{ width: `${uploading.percent}%` }}
            />
          </div>
        </div>
      )}

      {error && (
        <p className="rounded-lg bg-rose-50 px-3 py-1.5 text-[11px] font-semibold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </p>
      )}

      {loading ? (
        <div className="flex items-center gap-2 py-2 text-xs text-slate-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>Dosyalar yükleniyor...</span>
        </div>
      ) : files.length === 0 ? (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Henüz bu göreve doğrudan dosya yüklenmemiş. Drive linki yerine video veya görseli buradan
          yükleyebilirsiniz.
        </p>
      ) : (
        <div className="space-y-1.5">
          {files.map((file) => (
            <div
              key={file.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/70 bg-white px-3 py-2 text-xs dark:border-[#272b37] dark:bg-[#16181f]"
            >
              <div className="flex min-w-0 items-center gap-2">
                {renderIcon(file)}
                <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
                  v{file.version}
                </span>
                <span
                  data-no-translate="true"
                  className="truncate font-semibold text-slate-800 dark:text-slate-200"
                >
                  {file.fileName}
                </span>
                <span className="shrink-0 text-[10px] text-slate-400 tabular-nums">
                  {formatBytes(file.sizeBytes)}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {isPreviewableFile(file.mimeType, file.fileName) && (
                  <button
                    type="button"
                    onClick={() => void handleAction(file, 'preview')}
                    title="Önizle"
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-[#1e212b] cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleAction(file, 'download')}
                  title="İndir"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-[#1e212b] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
                {canUpload && (
                  <button
                    type="button"
                    onClick={() => void handleRemove(file.id)}
                    title="Kaldır"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {preview && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreview(null)
          }}
        >
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-[#272b37] dark:bg-[#16181f]">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-[#272b37]">
              <span data-no-translate="true" className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                {preview.file.fileName}
              </span>
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex flex-1 items-center justify-center bg-slate-950 p-4">
              {getFileCategory(preview.file.mimeType, preview.file.fileName) === 'video' ? (
                <video src={preview.url} controls playsInline className="max-h-[70vh] max-w-full rounded-lg" />
              ) : getFileCategory(preview.file.mimeType, preview.file.fileName) === 'image' ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={preview.url}
                  alt={preview.file.fileName}
                  className="max-h-[70vh] max-w-full rounded-lg object-contain"
                />
              ) : (
                <iframe src={preview.url} title={preview.file.fileName} className="h-[70vh] w-full rounded-lg bg-white" />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
