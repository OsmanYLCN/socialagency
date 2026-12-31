-- ============================================================================
-- SMAUP Ajans İçi & Müşteri Mesajlaşma Sistemi Migration
-- Supabase SQL Editor'de güvenli şekilde (idempotent) çalıştırılabilir.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.chat_channels (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  brand_id UUID REFERENCES public.brands(id) ON DELETE SET NULL,
  channel_type VARCHAR(32) NOT NULL DEFAULT 'direct',
  name VARCHAR(150),
  created_by_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS chat_channels_agency_idx ON public.chat_channels(agency_id);
CREATE INDEX IF NOT EXISTS chat_channels_brand_idx ON public.chat_channels(brand_id);
CREATE INDEX IF NOT EXISTS chat_channels_last_msg_idx ON public.chat_channels(last_message_at DESC);

CREATE TABLE IF NOT EXISTS public.chat_participants (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  channel_id UUID NOT NULL REFERENCES public.chat_channels(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  last_read_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chat_participants_channel_profile_key UNIQUE (channel_id, profile_id)
);

CREATE INDEX IF NOT EXISTS chat_participants_profile_idx ON public.chat_participants(profile_id);

CREATE TABLE IF NOT EXISTS public.chat_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  channel_id UUID NOT NULL REFERENCES public.chat_channels(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS chat_messages_channel_created_idx ON public.chat_messages(channel_id, created_at);
CREATE INDEX IF NOT EXISTS chat_messages_agency_idx ON public.chat_messages(agency_id);

ALTER TABLE public.chat_channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
