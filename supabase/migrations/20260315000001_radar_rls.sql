-- vcn-app/supabase/migrations/20260315000001_radar_rls.sql
-- Adds gender/orientation columns to profiles and RLS policies for creator discovery.
-- Run manually in the Supabase SQL editor (no migration runner in this phase).

-- New nullable columns for creator category matching.
-- Both default to null — existing rows require no backfill.
-- Users will set their own values via the Profile edit screen (future phase).
alter table public.profiles
  add column if not exists gender              text check (gender in ('f', 'm', 'couple', 'nb')),
  add column if not exists content_orientation text check (content_orientation in ('straight', 'gay', 'bi', 'lesbian'));

-- Allow any authenticated user to read all profiles (creator discovery).
-- Supabase RLS uses OR logic: this adds a permissive policy alongside the existing
-- own-row-only SELECT policy without removing it.
create policy "Authenticated users can read all profiles"
  on public.profiles for select
  using (auth.role() = 'authenticated');

-- Allow authenticated users to insert collab_request notifications only.
-- Prevents client from inserting 'welcome' or 'new_member' types.
-- Note: actor_handle is not server-validated (known MVP limitation).
-- This intentionally supersedes the "no client INSERT needed" comment in
-- supabase/migrations/20260315000000_notifications.sql.
create policy "Authenticated users can send collab requests"
  on public.notifications for insert
  with check (
    auth.role() = 'authenticated'
    and type = 'collab_request'
    and user_id <> auth.uid()
  );
