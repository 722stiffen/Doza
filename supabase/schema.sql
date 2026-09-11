-- KAYA schema. Run in the Supabase SQL editor.

create extension if not exists "pgcrypto";

-- profiles ---------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  timezone text default 'UTC',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- tasks ------------------------------------------------------------------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  notes text,
  status text not null default 'pending' check (status in ('pending', 'completed')),
  due_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists tasks_user_due_idx on public.tasks (user_id, due_at);

-- events -----------------------------------------------------------------
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  location text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists events_user_starts_idx on public.events (user_id, starts_at);

-- reminders --------------------------------------------------------------
create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  remind_at timestamptz not null,
  kind text not null default 'fixed'
    check (kind in ('fixed', 'relative', 'contextual', 'event')),
  context text,
  created_at timestamptz not null default now()
);

create index if not exists reminders_user_at_idx on public.reminders (user_id, remind_at);

-- shopping lists ---------------------------------------------------------
create table if not exists public.shopping_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  list_id uuid not null references public.shopping_lists (id) on delete cascade,
  name text not null,
  quantity text,
  checked boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists shopping_items_list_idx on public.shopping_items (list_id);

-- notes ------------------------------------------------------------------
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

-- voice inputs -----------------------------------------------------------
create table if not exists public.voice_inputs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  transcript text not null,
  parsed jsonb,
  created_at timestamptz not null default now()
);

-- row level security -----------------------------------------------------
alter table public.profiles enable row level security;
alter table public.tasks enable row level security;
alter table public.events enable row level security;
alter table public.reminders enable row level security;
alter table public.shopping_lists enable row level security;
alter table public.shopping_items enable row level security;
alter table public.notes enable row level security;
alter table public.voice_inputs enable row level security;

-- profiles policies
drop policy if exists "profiles select own" on public.profiles;
create policy "profiles select own" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "profiles insert own" on public.profiles;
create policy "profiles insert own" on public.profiles
  for insert with check (auth.uid() = id);

drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- user-owned tables: identical policy set
do $$
declare
  t text;
begin
  foreach t in array array[
    'tasks', 'events', 'reminders',
    'shopping_lists', 'shopping_items', 'notes', 'voice_inputs'
  ]
  loop
    execute format('drop policy if exists "%s select own" on public.%I', t, t);
    execute format(
      'create policy "%s select own" on public.%I for select using (auth.uid() = user_id)',
      t, t
    );

    execute format('drop policy if exists "%s insert own" on public.%I', t, t);
    execute format(
      'create policy "%s insert own" on public.%I for insert with check (auth.uid() = user_id)',
      t, t
    );

    execute format('drop policy if exists "%s update own" on public.%I', t, t);
    execute format(
      'create policy "%s update own" on public.%I for update using (auth.uid() = user_id) with check (auth.uid() = user_id)',
      t, t
    );

    execute format('drop policy if exists "%s delete own" on public.%I', t, t);
    execute format(
      'create policy "%s delete own" on public.%I for delete using (auth.uid() = user_id)',
      t, t
    );
  end loop;
end $$;

-- new-user trigger -------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();