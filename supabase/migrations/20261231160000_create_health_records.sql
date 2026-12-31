/*
# Create the health record tables used by account sync

The client syncs each signed-in account's dataset to these tables. They are
owner-scoped: every row carries `user_id` (references auth.users) and RLS only
lets the authenticated owner read or write their own rows.

- `health_daily_records` — one row per day per user (upsert on user_id,date)
- `health_bmi_records`   — BMI log entries (upsert on user_id,id)
- `health_aid_reports`   — first-aid reports (upsert on user_id,id)
*/

CREATE TABLE IF NOT EXISTS public.health_daily_records (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date date NOT NULL,
  sleep_hours double precision,
  steps integer,
  water_ml integer,
  resting_hr integer,
  environment jsonb,
  simulated boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, date)
);

CREATE TABLE IF NOT EXISTS public.health_bmi_records (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id text NOT NULL,
  recorded_at timestamptz NOT NULL,
  age integer,
  height_cm double precision NOT NULL,
  weight_kg double precision NOT NULL,
  bmi double precision NOT NULL,
  status text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id)
);

CREATE TABLE IF NOT EXISTS public.health_aid_reports (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id text NOT NULL,
  recorded_at timestamptz NOT NULL,
  type text NOT NULL,
  location text NOT NULL,
  description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id)
);

ALTER TABLE public.health_daily_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.health_bmi_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.health_aid_reports ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.health_daily_records TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.health_bmi_records TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.health_aid_reports TO authenticated;
GRANT ALL ON public.health_daily_records TO service_role;
GRANT ALL ON public.health_bmi_records TO service_role;
GRANT ALL ON public.health_aid_reports TO service_role;

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['health_daily_records', 'health_bmi_records', 'health_aid_reports']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Users manage own %1$s" ON public.%1$s', tbl);
    EXECUTE format(
      'CREATE POLICY "Users manage own %1$s" ON public.%1$s FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)',
      tbl
    );
  END LOOP;
END $$;
