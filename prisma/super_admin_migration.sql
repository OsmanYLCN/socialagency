-- ============================================================================
-- SMAUP Süper Admin, Ajans Onay (Mavi Tik) & Destek Merkezi Veritabanı Geçişi
-- Supabase SQL Editor üzerinden güvenle (idempotent) çalıştırılabilir.
-- ============================================================================

-- 1. Ajanslar tablosuna doğrulama (Mavi Tik), inceleme ve paket/kota kolonları ekle
ALTER TABLE public.agencies
  ADD COLUMN IF NOT EXISTS is_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS verified_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS reviewed_by uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS rejection_reason text NULL,
  ADD COLUMN IF NOT EXISTS admin_notes text NULL,
  ADD COLUMN IF NOT EXISTS plan_tier varchar(32) NOT NULL DEFAULT 'trial',
  ADD COLUMN IF NOT EXISTS plan_expires_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS max_brands integer NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS max_employees integer NULL DEFAULT 5;

-- Zaten 'approved' durumundaki ajansların Mavi Tik bilgisini eşitle
UPDATE public.agencies
SET is_verified = true,
    verified_at = COALESCE(verified_at, created_at, now())
WHERE status = 'approved' AND is_verified = false;

-- 2. Destek ve İletişim Konuları (Süper Admin <-> Ajans Sahibi)
CREATE TABLE IF NOT EXISTS public.support_threads (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  created_by_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject varchar(255) NOT NULL,
  category varchar(50) NOT NULL DEFAULT 'general',
  status varchar(32) NOT NULL DEFAULT 'open',
  priority varchar(20) NOT NULL DEFAULT 'normal',
  last_message_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS support_threads_agency_id_idx ON public.support_threads(agency_id);
CREATE INDEX IF NOT EXISTS support_threads_status_idx ON public.support_threads(status);
CREATE INDEX IF NOT EXISTS support_threads_last_message_at_idx ON public.support_threads(last_message_at DESC);

-- 3. Destek Mesajları
CREATE TABLE IF NOT EXISTS public.support_messages (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  thread_id uuid NOT NULL REFERENCES public.support_threads(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_role varchar(50) NOT NULL,
  body text NOT NULL,
  is_read_by_admin boolean NOT NULL DEFAULT false,
  is_read_by_agency boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS support_messages_thread_id_idx ON public.support_messages(thread_id);
CREATE INDEX IF NOT EXISTS support_messages_created_at_idx ON public.support_messages(created_at);

-- 4. Platform Duyuruları
CREATE TABLE IF NOT EXISTS public.platform_announcements (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  created_by_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title varchar(255) NOT NULL,
  message text NOT NULL,
  target_scope varchar(50) NOT NULL DEFAULT 'all',
  target_agency_id uuid NULL REFERENCES public.agencies(id) ON DELETE SET NULL,
  recipient_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS platform_announcements_created_at_idx ON public.platform_announcements(created_at DESC);

-- 5. Süper Admin İşlem Geçmişi (Denetim Kayıtları)
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  actor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  action_type varchar(64) NOT NULL,
  target_type varchar(50) NOT NULL,
  target_id uuid NULL,
  target_label varchar(255) NOT NULL,
  summary text NOT NULL,
  metadata jsonb NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_audit_logs_actor_id_idx ON public.admin_audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS admin_audit_logs_action_type_idx ON public.admin_audit_logs(action_type);
CREATE INDEX IF NOT EXISTS admin_audit_logs_created_at_idx ON public.admin_audit_logs(created_at DESC);

-- 6. Platform Geneli Sistem Ayarları (Tekil kayıt: id = 1)
CREATE TABLE IF NOT EXISTS public.platform_settings (
  id integer PRIMARY KEY DEFAULT 1,
  maintenance_mode boolean NOT NULL DEFAULT false,
  maintenance_message text NULL,
  registration_open boolean NOT NULL DEFAULT true,
  registration_closed_message text NULL,
  banner_enabled boolean NOT NULL DEFAULT false,
  banner_text text NULL,
  banner_type varchar(20) NOT NULL DEFAULT 'info',
  updated_by_id uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.platform_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- 7. RLS Etkinleştirme (Uygulama sunucu tarafı Prisma / Service Role üzerinden yönetir)
ALTER TABLE public.support_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- İSTEĞE BAĞLI YARDIMCI SORGULAR (Yorum satırını kaldırıp kullanabilirsiniz)
-- ============================================================================

-- A) Mevcut test/demo ajanslarınızı (ör. Örnek Medya Ajansı) onaylı + Mavi Tikli yapmak için:
-- UPDATE public.agencies
-- SET status = 'approved', is_verified = true, verified_at = now()
-- WHERE status = 'pending';

-- B) Supabase Authentication > Users ekranından oluşturduğunuz bir kullanıcıyı
--    Süper Admin yapmak için (e-posta adresini kendi admin e-postanızla değiştirin):
-- INSERT INTO public.profiles (id, role, first_name, last_name, is_active)
-- SELECT id, 'super_admin', 'Platform', 'Yöneticisi', true
-- FROM auth.users
-- WHERE email = 'admin@smaup.com'
-- ON CONFLICT (id) DO UPDATE
-- SET role = 'super_admin', agency_id = NULL, brand_id = NULL, is_active = true;
