/*
# Create health_profiles table

1. Plain-English explanation
   The app already reads and writes account profiles (username, display name,
   avatar, and appearance preferences such as theme, surface style and
   wallpaper) from a table named `health_profiles`. Until now that table did
   not exist in the database, so appearance preferences were only saved on the
   device and never synced to the account. This migration creates the missing
   table so those saves succeed.

2. New Tables
   - `health_profiles`
     - `id` (uuid, primary key, references auth.users — one profile per account)
     - `username` (text, unique, nullable — username-only accounts use it; email accounts may not have one)
     - `display_name` (text, nullable)
     - `avatar_url` (text, nullable)
     - `theme` (text, nullable — "light", "dark" or "system")
     - `surface_style` (text, nullable — "glass" or "solid")
     - `wallpaper` (text, nullable — a wallpaper preset id)
     - `dataset_initialized_at` (timestamptz, nullable — marks that device data was already synced)
     - `created_at` (timestamptz, defaults to now)

3. Security
   - RLS enabled on `health_profiles`.
   - Policies scoped to `authenticated` only, owner-scoped: each user can read,
     create and update their own profile row. Deletion of profiles happens only
     through server code using the service role (account deletion), so there is
     deliberately no client-side DELETE policy.
   - Grants: SELECT, INSERT, UPDATE for `authenticated` (the app upserts and
     reads back its own row). Full CRUD for `service_role`, which the server
     functions use for username lookups, sign-in and account deletion.
*/

CREATE TABLE IF NOT EXISTS public.health_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text UNIQUE CONSTRAINT health_profiles_username_len CHECK (char_length(username) BETWEEN 3 AND 20),
  display_name text CONSTRAINT health_profiles_display_name_len CHECK (char_length(display_name) <= 80),
  avatar_url text,
  theme text CONSTRAINT health_profiles_theme_check CHECK (theme IN ('light', 'dark', 'system')),
  surface_style text CONSTRAINT health_profiles_surface_check CHECK (surface_style IN ('glass', 'solid')),
  wallpaper text CONSTRAINT health_profiles_wallpaper_len CHECK (char_length(wallpaper) <= 40),
  dataset_initialized_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.health_profiles ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON public.health_profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.health_profiles TO service_role;

DROP POLICY IF EXISTS "Users can read own profile" ON public.health_profiles;
CREATE POLICY "Users can read own profile"
ON public.health_profiles FOR SELECT
TO authenticated
USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.health_profiles;
CREATE POLICY "Users can insert own profile"
ON public.health_profiles FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.health_profiles;
CREATE POLICY "Users can update own profile"
ON public.health_profiles FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);
