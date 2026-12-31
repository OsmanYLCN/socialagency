'use client'

import {
  abortFileUploadAction,
  completeFileUploadAction,
  requestFileUploadAction,
} from '@/app/actions/storage'
import type { StorageFileDTO } from '@/lib/storage-shared'

export interface UploadProgressInfo {
  percent: number
  loadedBytes: number
  totalBytes: number
}

function xhrPutBlob(
  url: string,
  body: Blob,
  contentType: string | null,
  onProgress: (loaded: number) => void,
  signal?: AbortSignal
): Promise<{ eTag: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', url, true)
    if (contentType) {
      xhr.setRequestHeader('Content-Type', contentType)
    }

    const onAbort = () => {
      xhr.abort()
      reject(new Error('UPLOAD_ABORTED'))
    }
    if (signal) {
      if (signal.aborted) {
        reject(new Error('UPLOAD_ABORTED'))
        return
      }
      signal.addEventListener('abort', onAbort, { once: true })
    }

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) {
        onProgress(ev.loaded)
      }
    }

    xhr.onload = () => {
      if (signal) signal.removeEventListener('abort', onAbort)
      if (xhr.status >= 200 && xhr.status < 300) {
        const rawTag = xhr.getResponseHeader('ETag') || xhr.getResponseHeader('etag') || ''
        resolve({ eTag: rawTag })
      } else {
        reject(new Error(`Yükleme reddedildi (HTTP ${xhr.status}). CORS veya anahtar ayarlarını kontrol edin.`))
      }
    }

    xhr.onerror = () => {
      if (signal) signal.removeEventListener('abort', onAbort)
      reject(new Error('Ağ veya CORS hatası nedeniyle dosya yüklenemedi.'))
    }

    xhr.send(body)
  })
}

// Tarayıcıdan doğrudan Cloudflare R2'ye tekil veya parçalı (multipart) yükleme yapar
export async function uploadFileDirectlyToR2(params: {
  file: File
  brandId?: string | null
  folderId?: string | null
  taskId?: string | null
  isClientVisible?: boolean
  onProgress?: (info: UploadProgressInfo) => void
  signal?: AbortSignal
}): Promise<{ file?: StorageFileDTO; error?: string; aborted?: boolean }> {
  const { file, onProgress, signal } = params

  const init = await requestFileUploadAction({
    fileName: file.name,
    mimeType: file.type || 'application/octet-stream',
    sizeBytes: file.size,
    brandId: params.brandId ?? null,
    folderId: params.folderId ?? null,
    taskId: params.taskId ?? null,
    isClientVisible: params.isClientVisible,
  })

  if (init.error || !init.fileId) {
    return { error: init.error ?? 'Yükleme başlatılamadı.' }
  }

  try {
    if (init.mode === 'multipart' && init.uploadId && init.partUrls && init.chunkSize) {
      const completedParts: Array<{ partNumber: number; eTag: string }> = []
      let uploadedBase = 0

      for (const part of init.partUrls) {
        const start = (part.partNumber - 1) * init.chunkSize
        const end = Math.min(file.size, start + init.chunkSize)
        const slice = file.slice(start, end)

        const { eTag } = await xhrPutBlob(
          part.url,
          slice,
          null,
          (partLoaded) => {
            const totalLoaded = Math.min(file.size, uploadedBase + partLoaded)
            onProgress?.({
              loadedBytes: totalLoaded,
              totalBytes: file.size,
              percent: Math.round((totalLoaded / file.size) * 100),
            })
          },
          signal
        )

        uploadedBase = end
        onProgress?.({
          loadedBytes: uploadedBase,
          totalBytes: file.size,
          percent: Math.round((uploadedBase / file.size) * 100),
        })

        if (!eTag) {
          throw new Error(
            'R2 CORS ayarında ExposeHeaders: ["ETag"] eksik olduğu için büyük dosya parçası doğrulanamadı.'
          )
        }
        completedParts.push({ partNumber: part.partNumber, eTag })
      }

      const done = await completeFileUploadAction({
        fileId: init.fileId,
        uploadId: init.uploadId,
        parts: completedParts,
      })
      if (done.error) return { error: done.error }
      return { file: done.file }
    }

    if (!init.putUrl) {
      return { error: 'Yükleme adresi üretilemedi.' }
    }

    await xhrPutBlob(
      init.putUrl,
      file,
      file.type || 'application/octet-stream',
      (loaded) => {
        onProgress?.({
          loadedBytes: loaded,
          totalBytes: file.size,
          percent: Math.round((loaded / file.size) * 100),
        })
      },
      signal
    )

    const done = await completeFileUploadAction({ fileId: init.fileId })
    if (done.error) return { error: done.error }
    return { file: done.file }
  } catch (err) {
    await abortFileUploadAction({
      fileId: init.fileId,
      uploadId: init.uploadId,
    }).catch(() => {})

    if (err instanceof Error && err.message === 'UPLOAD_ABORTED') {
      return { aborted: true }
    }
    return { error: err instanceof Error ? err.message : 'Dosya yüklenirken hata oluştu.' }
  }
}
