-- =====================================================================
-- 0400 · Club catalogs
-- Per-club lists that replace hard-coded enums (Auria had badminton- and
-- Canary-specific values baked into enums).
-- =====================================================================

create table public.categories (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references public.clubs (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 60),
  min_age    smallint check (min_age between 0 and 120),
  max_age    smallint check (max_age between 0 and 120),
  sort       smallint not null default 0,
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  check (min_age is null or max_age is null or max_age >= min_age),
  unique (club_id, name),
  unique (club_id, id)
);

create table public.levels (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references public.clubs (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 60),
  sort       smallint not null default 0,
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  unique (club_id, name),
  unique (club_id, id)
);

create table public.venues (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references public.clubs (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 120),
  address    text check (address is null or char_length(address) <= 300),
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  unique (club_id, name),
  unique (club_id, id)
);

create table public.courts (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references public.clubs (id) on delete cascade,
  venue_id   uuid not null,
  name       text not null check (char_length(name) between 1 and 60),
  sport      text check (sport is null or char_length(sport) <= 40),
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  foreign key (club_id, venue_id) references public.venues (club_id, id) on delete cascade,
  unique (venue_id, name),
  unique (club_id, id)
);

alter table public.categories enable row level security;
alter table public.levels     enable row level security;
alter table public.venues     enable row level security;
alter table public.courts     enable row level security;

create policy "categories: members read" on public.categories for select to authenticated using (private.is_member(club_id));
create policy "categories: admins write" on public.categories for all to authenticated
  using (private.has_permission(club_id, 'club.manage')) with check (private.has_permission(club_id, 'club.manage'));

create policy "levels: members read" on public.levels for select to authenticated using (private.is_member(club_id));
create policy "levels: admins write" on public.levels for all to authenticated
  using (private.has_permission(club_id, 'club.manage')) with check (private.has_permission(club_id, 'club.manage'));

create policy "venues: members read" on public.venues for select to authenticated using (private.is_member(club_id));
create policy "venues: admins write" on public.venues for all to authenticated
  using (private.has_permission(club_id, 'club.manage')) with check (private.has_permission(club_id, 'club.manage'));

create policy "courts: members read" on public.courts for select to authenticated using (private.is_member(club_id));
create policy "courts: admins write" on public.courts for all to authenticated
  using (private.has_permission(club_id, 'club.manage')) with check (private.has_permission(club_id, 'club.manage'));
