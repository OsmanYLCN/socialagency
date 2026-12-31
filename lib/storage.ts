import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  UploadPartCommand,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

interface R2Config {
  accountId: string
  accessKeyId: string
  secretAccessKey: string
  bucketName: string
  endpoint: string
}

function getR2Config(): R2Config | null {
  const accountId = (process.env.R2_ACCOUNT_ID || '').trim()
  const accessKeyId = (process.env.R2_ACCESS_KEY_ID || '').trim()
  const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || '').trim()
  const bucketName = (process.env.R2_BUCKET_NAME || '').trim()
  const rawEndpoint = (process.env.R2_ENDPOINT || '').trim()
  const endpoint = rawEndpoint || (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : '')

  if (!accessKeyId || !secretAccessKey || !bucketName || !endpoint) {
    return null
  }

  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName,
    endpoint,
  }
}

export function isR2Configured(): boolean {
  return getR2Config() !== null
}

let cachedClient: S3Client | null = null
let cachedSignature = ''

function getS3Client(): { client: S3Client; bucket: string } {
  const cfg = getR2Config()
  if (!cfg) {
    throw new Error('R2_NOT_CONFIGURED')
  }

  const sig = `${cfg.endpoint}|${cfg.accessKeyId}|${cfg.bucketName}`
  if (!cachedClient || cachedSignature !== sig) {
    cachedClient = new S3Client({
      region: 'auto',
      endpoint: cfg.endpoint,
      credentials: {
        accessKeyId: cfg.accessKeyId,
        secretAccessKey: cfg.secretAccessKey,
      },
      // R2 presigned PUT URL'lerinin tarayıcıdan ek checksum başlığı gerektirmemesi için
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    })
    cachedSignature = sig
  }

  return { client: cachedClient, bucket: cfg.bucketName }
}

// Dosya adını güvenli URL/anahtar karakterlerine çevirir
export function sanitizeStorageFileName(rawName: string): string {
  const base = rawName.replace(/[\\/]+/g, '_').trim()
  const ascii = base
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
  return (ascii || 'dosya').slice(0, 120)
}

export function buildStorageKey(params: {
  agencyId: string
  brandId: string | null
  fileId: string
  fileName: string
}): string {
  const safeName = sanitizeStorageFileName(params.fileName)
  const scope = params.brandId ? `brands/${params.brandId}` : 'general'
  return `agencies/${params.agencyId}/${scope}/${params.fileId}-${safeName}`
}

export async function createPresignedPutUrl(params: {
  storageKey: string
  contentType: string
  expiresInSeconds?: number
}): Promise<string> {
  const { client, bucket } = getS3Client()
  const cmd = new PutObjectCommand({
    Bucket: bucket,
    Key: params.storageKey,
    ContentType: params.contentType || 'application/octet-stream',
  })
  return getSignedUrl(client, cmd, { expiresIn: params.expiresInSeconds ?? 300 })
}

export async function createMultipartUploadSession(params: {
  storageKey: string
  contentType: string
  partCount: number
}): Promise<{ uploadId: string; partUrls: Array<{ partNumber: number; url: string }> }> {
  const { client, bucket } = getS3Client()
  const createCmd = new CreateMultipartUploadCommand({
    Bucket: bucket,
    Key: params.storageKey,
    ContentType: params.contentType || 'application/octet-stream',
  })
  const created = await client.send(createCmd)
  if (!created.UploadId) {
    throw new Error('Multipart yükleme başlatılamadı.')
  }

  const partUrls: Array<{ partNumber: number; url: string }> = []
  for (let partNumber = 1; partNumber <= params.partCount; partNumber += 1) {
    const partCmd = new UploadPartCommand({
      Bucket: bucket,
      Key: params.storageKey,
      UploadId: created.UploadId,
      PartNumber: partNumber,
    })
    const url = await getSignedUrl(client, partCmd, { expiresIn: 1800 })
    partUrls.push({ partNumber, url })
  }

  return { uploadId: created.UploadId, partUrls }
}

export async function completeMultipartUploadSession(params: {
  storageKey: string
  uploadId: string
  parts: Array<{ partNumber: number; eTag: string }>
}): Promise<void> {
  const { client, bucket } = getS3Client()
  const cmd = new CompleteMultipartUploadCommand({
    Bucket: bucket,
    Key: params.storageKey,
    UploadId: params.uploadId,
    MultipartUpload: {
      Parts: params.parts
        .slice()
        .sort((a, b) => a.partNumber - b.partNumber)
        .map((p) => ({
          PartNumber: p.partNumber,
          ETag: p.eTag,
        })),
    },
  })
  await client.send(cmd)
}

export async function abortMultipartUploadSession(params: {
  storageKey: string
  uploadId: string
}): Promise<void> {
  const { client, bucket } = getS3Client()
  const cmd = new AbortMultipartUploadCommand({
    Bucket: bucket,
    Key: params.storageKey,
    UploadId: params.uploadId,
  })
  await client.send(cmd)
}

export async function headStorageObject(
  storageKey: string
): Promise<{ exists: boolean; sizeBytes: number | null }> {
  try {
    const { client, bucket } = getS3Client()
    const res = await client.send(
      new HeadObjectCommand({
        Bucket: bucket,
        Key: storageKey,
      })
    )
    return {
      exists: true,
      sizeBytes: typeof res.ContentLength === 'number' ? res.ContentLength : null,
    }
  } catch {
    return { exists: false, sizeBytes: null }
  }
}

export async function createPresignedGetUrl(params: {
  storageKey: string
  fileName: string
  mode: 'preview' | 'download'
  expiresInSeconds?: number
}): Promise<string> {
  const { client, bucket } = getS3Client()
  const encodedFileName = encodeURIComponent(params.fileName)
  const fallbackName = sanitizeStorageFileName(params.fileName)
  const disposition =
    params.mode === 'download'
      ? `attachment; filename="${fallbackName}"; filename*=UTF-8''${encodedFileName}`
      : `inline; filename="${fallbackName}"; filename*=UTF-8''${encodedFileName}`

  const cmd = new GetObjectCommand({
    Bucket: bucket,
    Key: params.storageKey,
    ResponseContentDisposition: disposition,
  })
  return getSignedUrl(client, cmd, { expiresIn: params.expiresInSeconds ?? 900 })
}

export async function deleteStorageObject(storageKey: string): Promise<void> {
  const { client, bucket } = getS3Client()
  await client.send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: storageKey,
    })
  )
}
