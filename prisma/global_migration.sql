-- SMAUP Globalleştirme (Çoklu Para Birimi & Ajans Saat Dilimi) Migration
-- Supabase SQL Editor üzerinde güvenle tekrar çalıştırılabilir (idempotent).

ALTER TABLE public.agencies
  ADD COLUMN IF NOT EXISTS currency varchar(8) NOT NULL DEFAULT 'TRY',
  ADD COLUMN IF NOT EXISTS timezone varchar(64) NOT NULL DEFAULT 'Europe/Istanbul';

-- Mevcut boş kayıtlar varsa varsayılan değerlere tamamla
UPDATE public.agencies
SET currency = 'TRY'
WHERE currency IS NULL OR currency = '';

UPDATE public.agencies
SET timezone = 'Europe/Istanbul'
WHERE timezone IS NULL OR timezone = '';
