-- ============================================================================
-- SMAUP Medya Kasası (Cloudflare R2) Veritabanı Migration Dosyası
-- Supabase SQL Editor'de güvenli şekilde (idempotent) çalıştırılabilir.
-- ============================================================================

-- 1. Ajans tablosuna depolama kotası sütunu (GB cinsinden; NULL = Sınırsız)
ALTER TABLE public.agencies
  ADD COLUMN IF NOT EXISTS max_storage_gb INTEGER DEFAULT 5;

UPDATE public.agencies
SET max_storage_gb = CASE plan_tier
  WHEN 'starter' THEN 50
  WHEN 'pro' THEN 250
  WHEN 'enterprise' THEN 1024
  ELSE 5
END
WHERE max_storage_gb IS NULL AND plan_tier <> 'enterprise';

-- 2. Klasör tablosu (Ajans geneli + Marka bazlı otomatik/özel klasörler)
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

CREATE INDEX IF NOT EXISTS storage_folders_agency_idx ON public.storage_folders(agency_id);
CREATE INDEX IF NOT EXISTS storage_folders_brand_idx ON public.storage_folders(brand_id);
CREATE INDEX IF NOT EXISTS storage_folders_parent_idx ON public.storage_folders(parent_id);

-- 3. Dosya metadata tablosu (Cloudflare R2 nesne anahtarları ve sürümleme)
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

CREATE INDEX IF NOT EXISTS storage_files_agency_status_idx ON public.storage_files(agency_id, status);
CREATE INDEX IF NOT EXISTS storage_files_brand_idx ON public.storage_files(brand_id);
CREATE INDEX IF NOT EXISTS storage_files_folder_idx ON public.storage_files(folder_id);
CREATE INDEX IF NOT EXISTS storage_files_task_idx ON public.storage_files(task_id);
CREATE INDEX IF NOT EXISTS storage_files_created_idx ON public.storage_files(created_at DESC);

-- 4. RLS Etkinleştirme (Doğrudan istemci erişimini kapatır; tüm işlemler Next.js sunucusundan yürür)
ALTER TABLE public.storage_folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storage_files ENABLE ROW LEVEL SECURITY;
