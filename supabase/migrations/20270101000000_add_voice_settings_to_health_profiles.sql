-- Voice & speech preferences live on the existing account profile row, so no
-- duplicate settings table is needed. Shape:
-- { "spokenEnabled": boolean, "voice": string, "language": string, "speed": number }
ALTER TABLE public.health_profiles
  ADD COLUMN IF NOT EXISTS voice_settings jsonb;

ALTER TABLE public.health_profiles
  DROP CONSTRAINT IF EXISTS health_profiles_voice_settings_object;

ALTER TABLE public.health_profiles
  ADD CONSTRAINT health_profiles_voice_settings_object
  CHECK (voice_settings IS NULL OR jsonb_typeof(voice_settings) = 'object');

COMMENT ON COLUMN public.health_profiles.voice_settings IS 'Voice & speech preferences for AI assistant and Hands-Free Mode: spokenEnabled, voice, language, speed.';
