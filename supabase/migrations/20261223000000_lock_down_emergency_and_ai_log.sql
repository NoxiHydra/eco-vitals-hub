-- Emergency alerts are created and updated only by server functions using the
-- service role, so the public write policy on emergency_events is no longer
-- needed. Keep both tables server-only and enforce the data guards there.

DROP POLICY IF EXISTS "Devices can create an active emergency alert" ON public.emergency_events;
DROP POLICY IF EXISTS "Service role manages the AI request log" ON public.ai_request_log;

REVOKE ALL ON public.emergency_events FROM anon, authenticated;
GRANT ALL ON public.emergency_events TO service_role;

REVOKE ALL ON public.ai_request_log FROM anon, authenticated;
GRANT ALL ON public.ai_request_log TO service_role;

ALTER TABLE public.emergency_events
  DROP CONSTRAINT IF EXISTS emergency_events_code_len,
  DROP CONSTRAINT IF EXISTS emergency_events_device_len,
  DROP CONSTRAINT IF EXISTS emergency_events_notes_len,
  DROP CONSTRAINT IF EXISTS emergency_events_source_check,
  DROP CONSTRAINT IF EXISTS emergency_events_status_check,
  DROP CONSTRAINT IF EXISTS emergency_events_snapshot_object,
  ADD CONSTRAINT emergency_events_code_len CHECK (char_length(code) BETWEEN 4 AND 40),
  ADD CONSTRAINT emergency_events_device_len CHECK (char_length(device_id) BETWEEN 3 AND 64),
  ADD CONSTRAINT emergency_events_notes_len CHECK (notes IS NULL OR char_length(notes) <= 2000),
  ADD CONSTRAINT emergency_events_source_check CHECK (source IN ('manual', 'voice', 'watch', 'handsfree')),
  ADD CONSTRAINT emergency_events_status_check CHECK (status IN ('active', 'cancelled', 'resolved', 'false_alarm')),
  ADD CONSTRAINT emergency_events_snapshot_object CHECK (jsonb_typeof(health_snapshot) = 'object');
