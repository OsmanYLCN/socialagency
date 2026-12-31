import { prisma } from '@/lib/prisma'

export const SYSTEM_BRAND_FOLDERS = [
  { key: 'brand_kit', name: 'Marka Kiti' },
  { key: 'raw_footage', name: 'Ham Çekimler' },
  { key: 'design_edit', name: 'Tasarım & Kurgu' },
  { key: 'approved', name: 'Onaylananlar' },
  { key: 'client_uploads', name: 'Müşteri Yüklemeleri' },
] as const

export type SystemBrandFolderKey = (typeof SYSTEM_BRAND_FOLDERS)[number]['key']

let schemaEnsuredPromise: Promise<void> | null = null

// İlk çalıştırmada Medya Kasası tablolarının ve agencies.max_storage_gb sütununun varlığını doğrular
export async function ensureStorageSchema(): Promise<void> {
  if (!schemaEnsuredPromise) {
    schemaEnsuredPromise = (async () => {
      try {
        await prisma.$executeRawUnsafe(`
          ALTER TABLE public.agencies
            ADD COLUMN IF NOT EXISTS max_storage_gb INTEGER DEFAULT 5;
        `)

        await prisma.$executeRawUnsafe(`
          CREATE TABLE IF NOT EXISTS public.storage_folders (
            id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
            agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
            brand_id UUID REFERENCES public.brands(id) ON DELETE CASCADE,
            parent_id UUID REFERENCES public.storage_folders(id) ON DELETE CASCADE,
            name VARCHAR(150) NOT NULL,
            system_key VARCHAR(64),
            is_system BOOLEAN NOT NULL DEFAULT false,
            created_by_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
        `)

        await prisma.$executeRawUnsafe(`
          CREATE INDEX IF NOT EXISTS storage_folders_agency_idx ON public.storage_folders(agency_id);
        `)
        await prisma.$executeRawUnsafe(`
          CREATE INDEX IF NOT EXISTS storage_folders_brand_idx ON public.storage_folders(brand_id);
        `)
        await prisma.$executeRawUnsafe(`
          CREATE INDEX IF NOT EXISTS storage_folders_parent_idx ON public.storage_folders(parent_id);
        `)

        await prisma.$executeRawUnsafe(`
          CREATE TABLE IF NOT EXISTS public.storage_files (
            id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
            agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
            brand_id UUID REFERENCES public.brands(id) ON DELETE SET NULL,
            folder_id UUID REFERENCES public.storage_folders(id) ON DELETE SET NULL,
            task_id UUID REFERENCES public.tasks(id) ON DELETE SET NULL,
            uploaded_by_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
            file_name VARCHAR(255) NOT NULL,
            storage_key VARCHAR(512) NOT NULL UNIQUE,
            mime_type VARCHAR(150) NOT NULL,
            size_bytes BIGINT NOT NULL DEFAULT 0,
            version INTEGER NOT NULL DEFAULT 1,
            status VARCHAR(24) NOT NULL DEFAULT 'pending',
            is_client_visible BOOLEAN NOT NULL DEFAULT false,
            deleted_at TIMESTAMPTZ,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
        `)

        await prisma.$executeRawUnsafe(`
          CREATE INDEX IF NOT EXISTS storage_files_agency_status_idx ON public.storage_files(agency_id, status);
        `)
        await prisma.$executeRawUnsafe(`
          CREATE INDEX IF NOT EXISTS storage_files_brand_idx ON public.storage_files(brand_id);
        `)
        await prisma.$executeRawUnsafe(`
          CREATE INDEX IF NOT EXISTS storage_files_folder_idx ON public.storage_files(folder_id);
        `)
        await prisma.$executeRawUnsafe(`
          CREATE INDEX IF NOT EXISTS storage_files_task_idx ON public.storage_files(task_id);
        `)
        await prisma.$executeRawUnsafe(`
          CREATE INDEX IF NOT EXISTS storage_files_created_idx ON public.storage_files(created_at DESC);
        `)
      } catch (err) {
        schemaEnsuredPromise = null
        console.error('ensureStorageSchema failed:', err)
      }
    })()
  }
  return schemaEnsuredPromise
}

// Verilen marka(lar) için 5 standart sistem klasörünün var olmasını garanti eder
export async function ensureDefaultBrandFolders(
  agencyId: string,
  brandIds: string[]
): Promise<void> {
  if (brandIds.length === 0) return
  await ensureStorageSchema()

  const existing = await prisma.storage_folders.findMany({
    where: {
      agency_id: agencyId,
      brand_id: { in: brandIds },
      is_system: true,
    },
    select: { brand_id: true, system_key: true },
  })

  const existingSet = new Set(
    existing
      .filter((f) => f.brand_id && f.system_key)
      .map((f) => `${f.brand_id}:${f.system_key}`)
  )

  const toCreate: Array<{
    agency_id: string
    brand_id: string
    name: string
    system_key: string
    is_system: boolean
  }> = []

  for (const brandId of brandIds) {
    for (const def of SYSTEM_BRAND_FOLDERS) {
      if (!existingSet.has(`${brandId}:${def.key}`)) {
        toCreate.push({
          agency_id: agencyId,
          brand_id: brandId,
          name: def.name,
          system_key: def.key,
          is_system: true,
        })
      }
    }
  }

  if (toCreate.length > 0) {
    await prisma.storage_folders.createMany({ data: toCreate })
  }
}

// Bir ajansın aktif kullanılan depolama miktarını bayt cinsinden hesaplar (çöp kutusu dahil; pending hariç)
export async function getAgencyUsedStorageBytes(agencyId: string): Promise<number> {
  await ensureStorageSchema()
  const agg = await prisma.storage_files.aggregate({
    where: {
      agency_id: agencyId,
      status: { in: ['ready', 'trashed'] },
    },
    _sum: { size_bytes: true },
  })
  return Number(agg._sum.size_bytes ?? BigInt(0))
}
