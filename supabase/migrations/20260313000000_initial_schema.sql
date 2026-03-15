-- VCN initial schema
-- Run manually in the Supabase SQL Editor (Dashboard → SQL Editor → New Query)
-- No migration runner is configured in this phase.

-- Step 1: Create the profiles table
create table public.profiles (
  id          uuid references auth.users primary key,
  x_username  text,
  x_followers integer     default 0,
  is_verified boolean     default false,
  tier        text        default 'free'
                check (tier in ('free', 'pro')),
  created_at  timestamptz default now()
);

-- Step 2: Enable Row Level Security
alter table public.profiles enable row level security;

-- Step 3: RLS policies
create policy "Users can insert own profile"
  on public.profiles
  for insert
  with check (auth.uid() = id);

create policy "Users can read own profile"
  on public.profiles
  for select
  using (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles
  for update
  using (auth.uid() = id);

-- Step 4: Auto-create profile on new user signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, x_username)
  values (
    new.id,
    -- Supabase maps X OAuth user info to raw_user_meta_data.
    -- After first login verify the key: select raw_user_meta_data from auth.users limit 1;
    -- Update the coalesce fallback if neither key matches.
    coalesce(
      new.raw_user_meta_data->>'preferred_username',
      new.raw_user_meta_data->>'user_name'
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- Verification query (run after applying):
-- select trigger_name, event_manipulation, event_object_table
-- from information_schema.triggers
-- where trigger_name = 'on_auth_user_created';
