CREATE TABLE public.emergency_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  code TEXT NOT NULL,
  device_id TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'manual',
  status TEXT NOT NULL DEFAULT 'active',
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  location_accuracy_m DOUBLE PRECISION,
  location_label TEXT,
  health_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  notes TEXT,
  simulated BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX emergency_events_created_at_idx ON public.emergency_events (created_at DESC);
CREATE INDEX emergency_events_device_idx ON public.emergency_events (device_id);

GRANT SELECT, INSERT, UPDATE ON public.emergency_events TO anon;
GRANT SELECT, INSERT, UPDATE ON public.emergency_events TO authenticated;
GRANT ALL ON public.emergency_events TO service_role;

ALTER TABLE public.emergency_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can create an emergency record"
  ON public.emergency_events FOR INSERT TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Responder dashboard can read emergency records"
  ON public.emergency_events FOR SELECT TO anon, authenticated
  USING (true);

CREATE POLICY "Emergency records can be updated"
  ON public.emergency_events FOR UPDATE TO anon, authenticated
  USING (true) WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_emergency_events_updated_at
BEFORE UPDATE ON public.emergency_events
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER PUBLICATION supabase_realtime ADD TABLE public.emergency_events;