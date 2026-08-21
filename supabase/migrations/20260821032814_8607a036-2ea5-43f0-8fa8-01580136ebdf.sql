-- 1. Lock down emergency_events: no public reads or updates.
DROP POLICY IF EXISTS "Anyone can create an emergency record" ON public.emergency_events;
DROP POLICY IF EXISTS "Emergency records can be updated" ON public.emergency_events;
DROP POLICY IF EXISTS "Responder dashboard can read emergency records" ON public.emergency_events;

REVOKE ALL ON public.emergency_events FROM anon, authenticated;
GRANT INSERT ON public.emergency_events TO anon, authenticated;
GRANT ALL ON public.emergency_events TO service_role;

-- Creation only: must be a genuine new active alert with a known trigger.
CREATE POLICY "Devices can create an active emergency alert"
ON public.emergency_events
FOR INSERT
TO anon, authenticated
WITH CHECK (
  status = 'active'
  AND source IN ('manual', 'voice', 'watch', 'handsfree')
  AND char_length(code) BETWEEN 4 AND 40
  AND char_length(device_id) BETWEEN 3 AND 64
  AND (notes IS NULL OR char_length(notes) <= 2000)
);

-- 2. Internal AI request log for rate limiting (service role only).
CREATE TABLE public.ai_request_log (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  client_key text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT ALL ON public.ai_request_log TO service_role;

ALTER TABLE public.ai_request_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role manages the AI request log"
ON public.ai_request_log
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

CREATE INDEX ai_request_log_client_key_created_at_idx
ON public.ai_request_log (client_key, created_at DESC);