import { prisma } from '@/lib/prisma'

let superAdminSchemaEnsured = false
let ensurePromise: Promise<void> | null = null

// İlk çalıştırmada Süper Admin, Mavi Tik ve Destek Merkezi şemasını güvenli DDL ile hazırlar
export async function ensureSuperAdminSchema(): Promise<void> {
  if (superAdminSchemaEnsured) return
  if (ensurePromise) return ensurePromise

  ensurePromise = (async () => {
    try {
      await prisma.$executeRaw`
        ALTER TABLE public.agencies
          ADD COLUMN IF NOT EXISTS is_verified boolean NOT NULL DEFAULT false,
          ADD COLUMN IF NOT EXISTS verified_at timestamptz NULL,
          ADD COLUMN IF NOT EXISTS reviewed_by uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
          ADD COLUMN IF NOT EXISTS rejection_reason text NULL,
          ADD COLUMN IF NOT EXISTS admin_notes text NULL,
          ADD COLUMN IF NOT EXISTS plan_tier varchar(32) NOT NULL DEFAULT 'trial',
          ADD COLUMN IF NOT EXISTS plan_expires_at timestamptz NULL,
          ADD COLUMN IF NOT EXISTS max_brands integer NULL DEFAULT 10,
          ADD COLUMN IF NOT EXISTS max_employees integer NULL DEFAULT 5,
          ADD COLUMN IF NOT EXISTS max_storage_gb integer NULL DEFAULT 5,
          ADD COLUMN IF NOT EXISTS currency varchar(8) NOT NULL DEFAULT 'TRY',
          ADD COLUMN IF NOT EXISTS timezone varchar(64) NOT NULL DEFAULT 'Europe/Istanbul'
      `

      await prisma.$executeRaw`
        UPDATE public.agencies
        SET is_verified = true,
            verified_at = COALESCE(verified_at, created_at, now())
        WHERE status = 'approved' AND is_verified = false
      `

      await prisma.$executeRaw`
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
        )
      `

      await prisma.$executeRaw`
        CREATE TABLE IF NOT EXISTS public.support_messages (
          id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
          thread_id uuid NOT NULL REFERENCES public.support_threads(id) ON DELETE CASCADE,
          sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
          sender_role varchar(50) NOT NULL,
          body text NOT NULL,
          is_read_by_admin boolean NOT NULL DEFAULT false,
          is_read_by_agency boolean NOT NULL DEFAULT false,
          created_at timestamptz NOT NULL DEFAULT now()
        )
      `

      await prisma.$executeRaw`
        CREATE TABLE IF NOT EXISTS public.platform_announcements (
          id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
          created_by_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
          title varchar(255) NOT NULL,
          message text NOT NULL,
          target_scope varchar(50) NOT NULL DEFAULT 'all',
          target_agency_id uuid NULL REFERENCES public.agencies(id) ON DELETE SET NULL,
          recipient_count integer NOT NULL DEFAULT 0,
          created_at timestamptz NOT NULL DEFAULT now()
        )
      `

      await prisma.$executeRaw`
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
        )
      `

      await prisma.$executeRaw`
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
        )
      `

      await prisma.$executeRaw`
        INSERT INTO public.platform_settings (id)
        VALUES (1)
        ON CONFLICT (id) DO NOTHING
      `

      await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS support_threads_agency_id_idx ON public.support_threads(agency_id)`
      await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS support_threads_status_idx ON public.support_threads(status)`
      await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS support_threads_last_message_at_idx ON public.support_threads(last_message_at DESC)`
      await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS support_messages_thread_id_idx ON public.support_messages(thread_id)`
      await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS support_messages_created_at_idx ON public.support_messages(created_at)`
      await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS platform_announcements_created_at_idx ON public.platform_announcements(created_at DESC)`
      await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS admin_audit_logs_actor_id_idx ON public.admin_audit_logs(actor_id)`
      await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS admin_audit_logs_action_type_idx ON public.admin_audit_logs(action_type)`
      await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS admin_audit_logs_created_at_idx ON public.admin_audit_logs(created_at DESC)`

      superAdminSchemaEnsured = true
    } catch (err) {
      console.error('ensureSuperAdminSchema failed:', err)
    } finally {
      ensurePromise = null
    }
  })()

  return ensurePromise
}
