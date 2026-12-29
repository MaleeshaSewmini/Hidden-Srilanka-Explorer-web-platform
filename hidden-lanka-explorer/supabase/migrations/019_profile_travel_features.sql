-- Profile travel collections, journal entries, and visibility controls.

alter table public.profiles
  add column if not exists is_profile_public boolean not null default true;

drop policy if exists "Profiles are viewable by everyone" on public.profiles;
drop policy if exists "Profiles are visible according to profile privacy" on public.profiles;
create policy "Profiles are visible according to profile privacy"
  on public.profiles for select
  using (is_profile_public or auth.uid() = id);

create table if not exists public.travel_collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create table if not exists public.travel_collection_places (
  collection_id uuid not null references public.travel_collections(id) on delete cascade,
  place_id uuid not null references public.places(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (collection_id, place_id)
);

create table if not exists public.travel_journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  place_id uuid references public.places(id) on delete set null,
  title text not null check (char_length(trim(title)) between 1 and 120),
  body text not null check (char_length(trim(body)) between 1 and 10000),
  visited_on date,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_travel_collections_user_id
  on public.travel_collections(user_id);
create index if not exists idx_travel_collection_places_collection_id
  on public.travel_collection_places(collection_id);
create index if not exists idx_travel_journal_entries_user_created
  on public.travel_journal_entries(user_id, created_at desc);

alter table public.travel_collections enable row level security;
alter table public.travel_collection_places enable row level security;
alter table public.travel_journal_entries enable row level security;

drop policy if exists "Users manage their travel collections" on public.travel_collections;
create policy "Users manage their travel collections"
  on public.travel_collections for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage places in their travel collections" on public.travel_collection_places;
create policy "Users manage places in their travel collections"
  on public.travel_collection_places for all
  using (
    exists (
      select 1
      from public.travel_collections
      where id = travel_collection_places.collection_id
        and user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.travel_collections
      where id = travel_collection_places.collection_id
        and user_id = auth.uid()
    )
  );

drop policy if exists "Users can read permitted travel journal entries" on public.travel_journal_entries;
create policy "Users can read permitted travel journal entries"
  on public.travel_journal_entries for select
  using (
    auth.uid() = user_id
    or (
      is_public
      and exists (
        select 1
        from public.profiles
        where id = travel_journal_entries.user_id
          and is_profile_public
      )
    )
  );

drop policy if exists "Users manage their own travel journal entries" on public.travel_journal_entries;
create policy "Users manage their own travel journal entries"
  on public.travel_journal_entries for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
