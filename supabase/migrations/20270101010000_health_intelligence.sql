-- Health Intelligence: check-ins, symptom tracking, document vault, smart notification preferences.
-- Every table is owner-scoped through RLS (auth.uid() = user_id).

create table if not exists public.health_checkins (
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  sleep_hours double precision check (sleep_hours is null or (sleep_hours >= 0 and sleep_hours <= 24)),
  sleep_quality smallint check (sleep_quality is null or sleep_quality between 1 and 5),
  energy smallint check (energy is null or energy between 1 and 5),
  stress smallint check (stress is null or stress between 1 and 5),
  mood smallint check (mood is null or mood between 1 and 5),
  notes text check (notes is null or char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);

create table if not exists public.health_symptoms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  severity smallint not null check (severity between 1 and 5),
  started_on date not null,
  duration_days integer check (duration_days is null or (duration_days >= 0 and duration_days <= 365)),
  notes text check (notes is null or char_length(notes) <= 1000),
  created_at timestamptz not null default now()
);
create index if not exists health_symptoms_user_started_idx
  on public.health_symptoms (user_id, started_on desc);

create table if not exists public.health_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  category text not null default 'other' check (category in ('prescription', 'lab_report', 'medical_document', 'imaging', 'other')),
  document_date date not null,
  storage_path text not null unique,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 15728640),
  created_at timestamptz not null default now()
);
create index if not exists health_documents_user_date_idx
  on public.health_documents (user_id, document_date desc);

create table if not exists public.health_notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  checkin_reminder_enabled boolean not null default true,
  checkin_reminder_time time not null default '20:00',
  unusual_reading_alerts boolean not null default true,
  weekly_recap_enabled boolean not null default true,
  custom_reminders jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.health_checkins enable row level security;
alter table public.health_symptoms enable row level security;
alter table public.health_documents enable row level security;
alter table public.health_notification_preferences enable row level security;

grant select, insert, update, delete on public.health_checkins to authenticated;
grant select, insert, update, delete on public.health_symptoms to authenticated;
grant select, insert, delete on public.health_documents to authenticated;
grant select, insert, update, delete on public.health_notification_preferences to authenticated;

drop policy if exists "Users manage own health_checkins" on public.health_checkins;
create policy "Users manage own health_checkins" on public.health_checkins
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage own health_symptoms" on public.health_symptoms;
create policy "Users manage own health_symptoms" on public.health_symptoms
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage own health_documents" on public.health_documents;
create policy "Users manage own health_documents" on public.health_documents
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage own health_notification_preferences" on public.health_notification_preferences;
create policy "Users manage own health_notification_preferences" on public.health_notification_preferences
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Private document vault: files live under <user_id>/<document_id>.<ext>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'health-documents',
  'health-documents',
  false,
  15728640,
  array['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "health_docs_select_own" on storage.objects;
create policy "health_docs_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'health-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "health_docs_insert_own" on storage.objects;
create policy "health_docs_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'health-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "health_docs_update_own" on storage.objects;
create policy "health_docs_update_own" on storage.objects
  for update to authenticated
  using (bucket_id = 'health-documents' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'health-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "health_docs_delete_own" on storage.objects;
create policy "health_docs_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'health-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
