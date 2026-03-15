-- vcn-app/supabase/migrations/20260315000000_notifications.sql
-- Creates the notifications table for the Dashboard activity feed.
-- Run manually in the Supabase SQL editor (no migration runner in this phase).

create table notifications (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid references auth.users(id) on delete cascade not null,
  type         text not null,  -- 'welcome' | 'collab_request' | 'new_member'
  actor_handle text,           -- null for system/welcome events
  body         text not null,
  created_at   timestamptz default now() not null
);

alter table notifications enable row level security;

-- Users can read their own notifications via the Supabase client.
-- INSERT/UPDATE/DELETE are not needed from the client in this phase:
-- the handle_new_user trigger inserts via service role (bypasses RLS).
create policy "Users see own notifications"
  on notifications for select using (auth.uid() = user_id);
