-- SMAUP Toplantılar & Teams Planner Modülü Tabloları

CREATE TABLE IF NOT EXISTS public.meetings (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  brand_id uuid NULL REFERENCES public.brands(id) ON DELETE SET NULL,
  created_by_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  requested_by_id uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  title varchar(255) NOT NULL,
  description text NULL,
  platform varchar(32) NOT NULL DEFAULT 'google_meet',
  meeting_url text NULL,
  scheduled_at timestamptz NOT NULL,
  duration_minutes integer NOT NULL DEFAULT 30,
  status varchar(32) NOT NULL DEFAULT 'scheduled',
  planner_bucket varchar(64) NOT NULL DEFAULT 'genel',
  request_note text NULL,
  rejection_reason text NULL,
  reminder_notified_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.meeting_participants (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  meeting_id uuid NOT NULL REFERENCES public.meetings(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT meeting_participants_meeting_profile_key UNIQUE (meeting_id, profile_id)
);

CREATE INDEX IF NOT EXISTS meetings_agency_id_idx ON public.meetings(agency_id);
CREATE INDEX IF NOT EXISTS meetings_brand_id_idx ON public.meetings(brand_id);
CREATE INDEX IF NOT EXISTS meetings_scheduled_at_idx ON public.meetings(scheduled_at);
CREATE INDEX IF NOT EXISTS meetings_status_idx ON public.meetings(status);
CREATE INDEX IF NOT EXISTS meeting_participants_agency_id_idx ON public.meeting_participants(agency_id);
CREATE INDEX IF NOT EXISTS meeting_participants_profile_id_idx ON public.meeting_participants(profile_id);
