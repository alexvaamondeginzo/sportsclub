-- =====================================================================
-- Fase 2 (Cabildo): instituciones públicas.
--
--   1. Instituciones (Cabildo, ayuntamientos…), su equipo e invitaciones.
--   2. Vínculo club ↔ institución: lo crea la directiva del club. Es la
--      autorización para que la institución vea cifras agregadas del club
--      (nunca nombres) y pueda asignarle horarios en sus instalaciones.
--   3. Panel institucional: public.institution_report(), solo agregados,
--      con las celdas de 1 o 2 personas ocultas (-1 = «menos de 3»).
--   4. Instalaciones municipales: instalación → espacios → franjas
--      semanales asignadas a clubes vinculados (o a un uso con nombre).
--   5. Juegos Escolares: centros educativos con su cuenta, ediciones,
--      competiciones, equipos de centros y de clubes, partidos.
--
-- Las tablas de una institución llevan institution_id (no club_id): no son
-- de ningún club. Ningún miembro de la plataforma ve datos de clubes por
-- ser administrador de la plataforma.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Instituciones y su equipo
-- ---------------------------------------------------------------------
create table public.institutions (
  id              uuid primary key default gen_random_uuid(),
  name            text not null check (char_length(btrim(name)) between 2 and 120),
  slug            text not null unique check (char_length(slug) between 2 and 60 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  kind            text not null default 'island_council'
                    check (kind in ('island_council', 'municipality', 'sports_body', 'other')),
  -- Text that marks a club expense as charged to this institution's
  -- subsidies (e.g. «Cabildo»). Null: the panel shows no subsidy block.
  -- Set by the platform (not by the institution), so it cannot be widened
  -- to read more of the clubs' expenses than its own subsidies.
  subsidy_keyword text check (subsidy_keyword is null or char_length(btrim(subsidy_keyword)) between 5 and 60),
  status          text not null default 'active' check (status in ('active', 'suspended')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create trigger institutions_set_updated_at before update on public.institutions
  for each row execute function private.set_updated_at();

create table public.institution_members (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  user_id        uuid not null references public.profiles (id) on delete cascade,
  role           text not null default 'staff' check (role in ('admin', 'staff')),
  created_at     timestamptz not null default now(),
  unique (institution_id, user_id)
);
create index institution_members_user_idx on public.institution_members (user_id);

create or replace function private.is_institution_member(p_institution uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.institution_members m
      join public.institutions i on i.id = m.institution_id
     where m.institution_id = p_institution and m.user_id = auth.uid() and i.status = 'active'
  );
$$;

create or replace function private.is_institution_admin(p_institution uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.institution_members m
      join public.institutions i on i.id = m.institution_id
     where m.institution_id = p_institution and m.user_id = auth.uid() and m.role = 'admin' and i.status = 'active'
  );
$$;

-- An institution never loses its last admin (from the app; the platform can fix it).
create or replace function private.protect_last_institution_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role = 'admin'
     and (tg_op = 'DELETE' or new.role <> 'admin')
     and not exists (select 1 from public.institution_members
                      where institution_id = old.institution_id and role = 'admin' and id <> old.id)
     and exists (select 1 from public.institutions where id = old.institution_id)
     and exists (select 1 from public.profiles where id = old.user_id) then
    raise exception 'an institution needs at least one admin' using errcode = '23514';
  end if;
  return coalesce(new, old);
end;
$$;
create trigger institution_members_last_admin before update of role or delete on public.institution_members
  for each row execute function private.protect_last_institution_admin();

-- ---------------------------------------------------------------------
-- 2. Centros educativos (Juegos Escolares) y sus cuentas
-- ---------------------------------------------------------------------
create table public.schools (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  name           text not null check (char_length(btrim(name)) between 2 and 120),
  municipality   text check (municipality is null or char_length(municipality) <= 80),
  kind           text not null default 'public' check (kind in ('public', 'charter', 'private')),
  code           text check (code is null or char_length(code) <= 20),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (institution_id, name)
);
create trigger schools_set_updated_at before update on public.schools
  for each row execute function private.set_updated_at();

create table public.school_members (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  school_id      uuid not null references public.schools (id) on delete cascade,
  user_id        uuid not null references public.profiles (id) on delete cascade,
  created_at     timestamptz not null default now(),
  unique (school_id, user_id)
);
create index school_members_user_idx on public.school_members (user_id);

create or replace function private.is_school_member(p_school uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.school_members m
      join public.institutions i on i.id = m.institution_id
     where m.school_id = p_school and m.user_id = auth.uid() and i.status = 'active'
  );
$$;

-- Child rows always carry the institution of their parent.
create or replace function private.school_member_institution()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select institution_id into new.institution_id from public.schools where id = new.school_id;
  return new;
end;
$$;
create trigger school_members_institution before insert or update on public.school_members
  for each row execute function private.school_member_institution();

-- ---------------------------------------------------------------------
-- 3. Invitaciones (equipo de la institución y cuentas de centro)
-- ---------------------------------------------------------------------
create table public.institution_invitations (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  school_id      uuid references public.schools (id) on delete cascade,
  email          text not null check (email = lower(btrim(email)) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  role           text not null check (role in ('admin', 'staff', 'school')),
  token_hash     text not null unique,
  invited_by     uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  expires_at     timestamptz not null default now() + interval '14 days',
  accepted_at    timestamptz,
  accepted_by    uuid references public.profiles (id) on delete set null,
  revoked_at     timestamptz,
  check ((role = 'school') = (school_id is not null))
);
create index institution_invitations_institution_idx on public.institution_invitations (institution_id, created_at desc);

-- ---------------------------------------------------------------------
-- 4. Vínculo club ↔ institución (lo decide la directiva del club)
-- ---------------------------------------------------------------------
create table public.club_institution_links (
  club_id        uuid not null references public.clubs (id) on delete cascade,
  institution_id uuid not null references public.institutions (id) on delete cascade,
  linked_by      uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  primary key (club_id, institution_id)
);
create index club_institution_links_institution_idx on public.club_institution_links (institution_id);
create trigger club_institution_links_prevent_club_change before update of club_id on public.club_institution_links
  for each row execute function private.prevent_club_change();

create or replace function private.club_linked(p_club uuid, p_institution uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.club_institution_links where club_id = p_club and institution_id = p_institution);
$$;

-- Someone who takes part in the institution's school games: its staff, a
-- school account, or the board of a linked club.
create or replace function private.institution_participant(p_institution uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_institution_member(p_institution)
      or exists (select 1 from public.school_members m join public.institutions i on i.id = m.institution_id
                  where m.institution_id = p_institution and m.user_id = auth.uid() and i.status = 'active')
      or exists (select 1 from public.club_institution_links l join public.institutions i on i.id = l.institution_id
                  where l.institution_id = p_institution and i.status = 'active'
                    and private.has_permission(l.club_id, 'club.manage'));
$$;

-- May this user enter a team on behalf of that school / that club?
create or replace function private.can_enter_for(p_institution uuid, p_school uuid, p_club uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_school is not null then
      private.is_school_member(p_school)
      and exists (select 1 from public.schools where id = p_school and institution_id = p_institution)
    when p_club is not null then
      private.has_permission(p_club, 'club.manage') and private.club_linked(p_club, p_institution)
    else false
  end;
$$;

-- ---------------------------------------------------------------------
-- 5. Instalaciones municipales
-- ---------------------------------------------------------------------
create table public.facilities (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  name           text not null check (char_length(btrim(name)) between 2 and 120),
  address        text check (address is null or char_length(address) <= 200),
  municipality   text check (municipality is null or char_length(municipality) <= 80),
  opens_at       time not null default '08:00',
  closes_at      time not null default '23:00',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (opens_at < closes_at),
  unique (institution_id, name)
);
create trigger facilities_set_updated_at before update on public.facilities
  for each row execute function private.set_updated_at();

create table public.facility_spaces (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  facility_id    uuid not null references public.facilities (id) on delete cascade,
  name           text not null check (char_length(btrim(name)) between 1 and 60),
  sort           smallint not null default 0,
  created_at     timestamptz not null default now(),
  unique (facility_id, name)
);

create or replace function private.space_institution()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select institution_id into new.institution_id from public.facilities where id = new.facility_id;
  return new;
end;
$$;
create trigger facility_spaces_institution before insert or update on public.facility_spaces
  for each row execute function private.space_institution();

create table public.facility_slots (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  space_id       uuid not null references public.facility_spaces (id) on delete cascade,
  assigned_club  uuid references public.clubs (id) on delete cascade,
  label          text check (label is null or char_length(btrim(label)) between 2 and 80),
  weekday        smallint not null check (weekday between 1 and 7),
  starts_at      time not null,
  ends_at        time not null,
  valid_from     date not null default current_date,
  valid_to       date,
  notes          text check (notes is null or char_length(notes) <= 300),
  created_by     uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  check (starts_at < ends_at),
  check (valid_to is null or valid_to >= valid_from),
  check (assigned_club is not null or label is not null)
);
create index facility_slots_space_idx on public.facility_slots (space_id, weekday);
create index facility_slots_club_idx on public.facility_slots (assigned_club) where assigned_club is not null;

-- A slot sits inside the opening hours, goes to a linked club and never
-- overlaps another slot of the same space.
create or replace function private.facility_slot_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fac public.facilities;
begin
  select f.* into v_fac from public.facility_spaces s join public.facilities f on f.id = s.facility_id where s.id = new.space_id;
  new.institution_id := v_fac.institution_id;
  if new.starts_at < v_fac.opens_at or new.ends_at > v_fac.closes_at then
    raise exception 'outside opening hours' using errcode = '23514';
  end if;
  if new.assigned_club is not null and not private.club_linked(new.assigned_club, new.institution_id) then
    raise exception 'the club is not linked to this institution' using errcode = '23514';
  end if;
  if exists (
    select 1 from public.facility_slots o
     where o.space_id = new.space_id and o.weekday = new.weekday and o.id <> new.id
       and o.starts_at < new.ends_at and new.starts_at < o.ends_at
       and o.valid_from <= coalesce(new.valid_to, 'infinity'::date)
       and new.valid_from <= coalesce(o.valid_to, 'infinity'::date)
  ) then
    raise exception 'overlapping slot' using errcode = '23P01';
  end if;
  return new;
end;
$$;
create trigger facility_slots_guard before insert or update on public.facility_slots
  for each row execute function private.facility_slot_guard();

-- Unlinking a club frees its slots in that institution's facilities and
-- withdraws its school games teams.
create or replace function private.club_unlinked()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.facility_slots where institution_id = old.institution_id and assigned_club = old.club_id;
  -- Its teams in the school games are withdrawn (results already played stay).
  update public.school_teams set status = 'withdrawn'
   where institution_id = old.institution_id and entrant_club = old.club_id and status in ('pending', 'accepted');
  return old;
end;
$$;
create trigger club_institution_links_unlinked after delete on public.club_institution_links
  for each row execute function private.club_unlinked();

-- ---------------------------------------------------------------------
-- 6. Juegos Escolares
-- ---------------------------------------------------------------------
create table public.school_editions (
  id                     uuid primary key default gen_random_uuid(),
  institution_id         uuid not null references public.institutions (id) on delete cascade,
  name                   text not null check (char_length(btrim(name)) between 3 and 120),
  starts_on              date not null,
  ends_on                date not null,
  registration_closes_on date not null,
  status                 text not null default 'draft' check (status in ('draft', 'open', 'running', 'finished')),
  notes                  text check (notes is null or char_length(notes) <= 2000),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  check (ends_on >= starts_on),
  unique (institution_id, name)
);
create trigger school_editions_set_updated_at before update on public.school_editions
  for each row execute function private.set_updated_at();

create table public.school_competitions (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  edition_id     uuid not null references public.school_editions (id) on delete cascade,
  sport          text not null check (sport in ('futbol', 'futbol_sala', 'baloncesto', 'voleibol', 'rugby',
                                                'badminton', 'padel', 'tenis', 'atletismo', 'gimnasia', 'natacion')),
  category       text not null check (category in ('prebenjamin', 'benjamin', 'alevin', 'infantil', 'cadete', 'juvenil')),
  gender         text not null check (gender in ('female', 'male', 'mixed')),
  points_win     smallint not null default 3 check (points_win between 0 and 10),
  points_draw    smallint not null default 1 check (points_draw between 0 and 10),
  points_loss    smallint not null default 0 check (points_loss between 0 and 10),
  created_at     timestamptz not null default now(),
  unique (edition_id, sport, category, gender)
);

create or replace function private.competition_institution()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select institution_id into new.institution_id from public.school_editions where id = new.edition_id;
  return new;
end;
$$;
create trigger school_competitions_institution before insert or update on public.school_competitions
  for each row execute function private.competition_institution();

-- Participants see an edition once it is no longer a draft.
create or replace function private.edition_visible(p_edition uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.school_editions e
     where e.id = p_edition
       and (private.is_institution_member(e.institution_id)
            or (e.status <> 'draft' and private.institution_participant(e.institution_id)))
  );
$$;

create or replace function private.competition_visible(p_competition uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.school_competitions c where c.id = p_competition and private.edition_visible(c.edition_id));
$$;

create table public.school_teams (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  competition_id uuid not null references public.school_competitions (id) on delete cascade,
  school_id      uuid references public.schools (id) on delete cascade,
  entrant_club   uuid references public.clubs (id) on delete cascade,
  name           text not null check (char_length(btrim(name)) between 2 and 80),
  -- How many pupils, not who: the nominal list stays with the school.
  female_count   smallint not null default 0 check (female_count between 0 and 60),
  male_count     smallint not null default 0 check (male_count between 0 and 60),
  status         text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'withdrawn')),
  created_by     uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (num_nonnulls(school_id, entrant_club) = 1),
  unique (competition_id, name)
);
create index school_teams_competition_idx on public.school_teams (competition_id);
create trigger school_teams_set_updated_at before update on public.school_teams
  for each row execute function private.set_updated_at();

-- Schools and clubs enter while registration is open; they can rename,
-- change the counts or withdraw, never accept themselves.
create or replace function private.school_team_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_edition public.school_editions;
begin
  select e.* into v_edition
    from public.school_competitions c join public.school_editions e on e.id = c.edition_id
   where c.id = new.competition_id;
  new.institution_id := v_edition.institution_id;

  if new.school_id is not null and not exists (select 1 from public.schools where id = new.school_id and institution_id = new.institution_id) then
    raise exception 'the school belongs to another institution' using errcode = '23514';
  end if;
  if new.entrant_club is not null and (tg_op = 'INSERT' or new.entrant_club is distinct from old.entrant_club)
     and not private.club_linked(new.entrant_club, new.institution_id) then
    raise exception 'the club is not linked to this institution' using errcode = '23514';
  end if;

  -- The institution's team, and the database itself (unlinking, demo
  -- scripts: no signed-in user), are not limited by the entry rules.
  if private.is_institution_member(new.institution_id) or auth.uid() is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status <> 'pending' then
      raise exception 'only the institution accepts or rejects teams' using errcode = '42501';
    end if;
  else
    if new.competition_id <> old.competition_id or new.school_id is distinct from old.school_id
       or new.entrant_club is distinct from old.entrant_club then
      raise exception 'a team cannot move' using errcode = '42501';
    end if;
    if old.status = 'withdrawn' then
      raise exception 'the team was withdrawn' using errcode = '42501';
    end if;
    if new.status <> old.status and new.status <> 'withdrawn' then
      raise exception 'only the institution accepts or rejects teams' using errcode = '42501';
    end if;
  end if;
  if new.status <> 'withdrawn' and (v_edition.status <> 'open' or v_edition.registration_closes_on < current_date) then
    raise exception 'registration is closed' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger school_teams_guard before insert or update on public.school_teams
  for each row execute function private.school_team_guard();

create table public.school_matches (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  competition_id uuid not null references public.school_competitions (id) on delete cascade,
  round          smallint not null default 1 check (round between 1 and 99),
  starts_at      timestamptz,
  space_id       uuid references public.facility_spaces (id) on delete set null,
  place          text check (place is null or char_length(place) <= 120),
  home_team      uuid not null references public.school_teams (id) on delete cascade,
  away_team      uuid not null references public.school_teams (id) on delete cascade,
  home_score     smallint check (home_score between 0 and 999),
  away_score     smallint check (away_score between 0 and 999),
  status         text not null default 'scheduled' check (status in ('scheduled', 'played', 'cancelled')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (home_team <> away_team),
  check (status <> 'played' or (home_score is not null and away_score is not null))
);
create index school_matches_competition_idx on public.school_matches (competition_id, starts_at);
create trigger school_matches_set_updated_at before update on public.school_matches
  for each row execute function private.set_updated_at();

create or replace function private.school_match_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select institution_id into new.institution_id from public.school_competitions where id = new.competition_id;
  if (select count(*) from public.school_teams
       where id in (new.home_team, new.away_team) and competition_id = new.competition_id and status = 'accepted') <> 2 then
    raise exception 'both teams must be accepted in this competition' using errcode = '23514';
  end if;
  if new.space_id is not null and not exists (select 1 from public.facility_spaces where id = new.space_id and institution_id = new.institution_id) then
    raise exception 'the space belongs to another institution' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger school_matches_guard before insert or update on public.school_matches
  for each row execute function private.school_match_guard();

-- A space is visible to the members of a club that has a slot in it (to see
-- where they train) and to those who can see a school games match played
-- there. Never the whole list of an institution's facilities.
create or replace function private.space_visible(p_space uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.facility_slots sl
                  where sl.space_id = p_space and sl.assigned_club is not null and private.is_member(sl.assigned_club))
      or exists (select 1 from public.school_matches m
                  where m.space_id = p_space and private.competition_visible(m.competition_id));
$$;

create or replace function private.facility_visible(p_facility uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.facility_spaces sp where sp.facility_id = p_facility and private.space_visible(sp.id));
$$;

-- ---------------------------------------------------------------------
-- 7. Row level security
-- ---------------------------------------------------------------------
alter table public.institutions            enable row level security;
alter table public.institution_members     enable row level security;
alter table public.institution_invitations enable row level security;
alter table public.schools                 enable row level security;
alter table public.school_members          enable row level security;
alter table public.club_institution_links  enable row level security;
alter table public.facilities              enable row level security;
alter table public.facility_spaces         enable row level security;
alter table public.facility_slots          enable row level security;
alter table public.school_editions         enable row level security;
alter table public.school_competitions     enable row level security;
alter table public.school_teams            enable row level security;
alter table public.school_matches          enable row level security;

-- Public bodies: any signed-in user can find an active one (to link a club).
create policy "institutions: read" on public.institutions
  for select to authenticated
  using (status = 'active' or private.is_institution_member(id) or (select private.is_platform_admin()));

create policy "institution_members: read" on public.institution_members
  for select to authenticated
  using (user_id = (select auth.uid()) or private.is_institution_member(institution_id) or (select private.is_platform_admin()));
create policy "institution_members: admins update" on public.institution_members
  for update to authenticated
  using (private.is_institution_admin(institution_id))
  with check (private.is_institution_admin(institution_id));
create policy "institution_members: admins remove" on public.institution_members
  for delete to authenticated
  using (private.is_institution_admin(institution_id) and user_id <> (select auth.uid()));

create policy "institution_invitations: read" on public.institution_invitations
  for select to authenticated
  using (private.is_institution_admin(institution_id)
         or (role = 'school' and private.is_institution_member(institution_id))
         or (select private.is_platform_admin()));
create policy "institution_invitations: revoke" on public.institution_invitations
  for update to authenticated
  using (private.is_institution_admin(institution_id) or (role = 'school' and private.is_institution_member(institution_id)))
  with check (private.is_institution_admin(institution_id) or (role = 'school' and private.is_institution_member(institution_id)));

create policy "schools: read" on public.schools
  for select to authenticated
  using (private.institution_participant(institution_id));
create policy "schools: institution writes" on public.schools
  for all to authenticated
  using (private.is_institution_member(institution_id))
  with check (private.is_institution_member(institution_id));

create policy "school_members: read" on public.school_members
  for select to authenticated
  using (user_id = (select auth.uid()) or private.is_institution_member(institution_id) or private.is_school_member(school_id));
create policy "school_members: institution removes" on public.school_members
  for delete to authenticated
  using (private.is_institution_member(institution_id));

create policy "club_institution_links: read" on public.club_institution_links
  for select to authenticated
  using (private.has_permission(club_id, 'club.manage') or private.is_institution_member(institution_id));
create policy "club_institution_links: board links" on public.club_institution_links
  for insert to authenticated
  with check (private.has_permission(club_id, 'club.manage')
              and linked_by = (select auth.uid())
              and exists (select 1 from public.institutions i where i.id = institution_id and i.status = 'active'));
create policy "club_institution_links: board unlinks" on public.club_institution_links
  for delete to authenticated
  using (private.has_permission(club_id, 'club.manage'));

create policy "facilities: read" on public.facilities
  for select to authenticated
  using (private.is_institution_member(institution_id) or private.facility_visible(id));
create policy "facilities: institution writes" on public.facilities
  for all to authenticated
  using (private.is_institution_member(institution_id))
  with check (private.is_institution_member(institution_id));

create policy "facility_spaces: read" on public.facility_spaces
  for select to authenticated
  using (private.is_institution_member(institution_id) or private.space_visible(id));
create policy "facility_spaces: institution writes" on public.facility_spaces
  for all to authenticated
  using (private.is_institution_member(institution_id))
  with check (private.is_institution_member(institution_id));

-- A club sees only its own slots, never another club's.
create policy "facility_slots: read" on public.facility_slots
  for select to authenticated
  using (private.is_institution_member(institution_id) or (assigned_club is not null and private.is_member(assigned_club)));
create policy "facility_slots: institution writes" on public.facility_slots
  for all to authenticated
  using (private.is_institution_member(institution_id))
  with check (private.is_institution_member(institution_id));

create policy "school_editions: read" on public.school_editions
  for select to authenticated
  using (private.is_institution_member(institution_id) or (status <> 'draft' and private.institution_participant(institution_id)));
create policy "school_editions: institution writes" on public.school_editions
  for all to authenticated
  using (private.is_institution_member(institution_id))
  with check (private.is_institution_member(institution_id));

create policy "school_competitions: read" on public.school_competitions
  for select to authenticated
  using (private.edition_visible(edition_id));
create policy "school_competitions: institution writes" on public.school_competitions
  for all to authenticated
  using (private.is_institution_member(institution_id))
  with check (private.is_institution_member(institution_id));

create policy "school_teams: read" on public.school_teams
  for select to authenticated
  using (private.competition_visible(competition_id));
create policy "school_teams: enter" on public.school_teams
  for insert to authenticated
  with check (private.is_institution_member(institution_id)
              or (created_by = (select auth.uid())
                  and private.competition_visible(competition_id)
                  and private.can_enter_for(institution_id, school_id, entrant_club)));
create policy "school_teams: edit" on public.school_teams
  for update to authenticated
  using (private.is_institution_member(institution_id) or private.can_enter_for(institution_id, school_id, entrant_club))
  with check (private.is_institution_member(institution_id) or private.can_enter_for(institution_id, school_id, entrant_club));
create policy "school_teams: institution removes" on public.school_teams
  for delete to authenticated
  using (private.is_institution_member(institution_id));

create policy "school_matches: read" on public.school_matches
  for select to authenticated
  using (private.competition_visible(competition_id));
create policy "school_matches: institution writes" on public.school_matches
  for all to authenticated
  using (private.is_institution_member(institution_id))
  with check (private.is_institution_member(institution_id));

-- Updates only touch the columns the app changes: nobody can move a row to
-- another institution, swap the person of a membership or turn an
-- invitation into another one.
revoke all on public.institutions, public.institution_members, public.institution_invitations, public.schools,
              public.school_members, public.club_institution_links, public.facilities, public.facility_spaces,
              public.facility_slots, public.school_editions, public.school_competitions, public.school_teams,
              public.school_matches from public, anon, authenticated;
grant select on public.institutions to authenticated;
grant select, delete on public.institution_members to authenticated;
grant update (role) on public.institution_members to authenticated;
grant select on public.institution_invitations to authenticated;
grant update (revoked_at) on public.institution_invitations to authenticated;
grant select, insert, delete on public.schools to authenticated;
grant update (name, municipality, kind, code) on public.schools to authenticated;
grant select, delete on public.school_members to authenticated;
grant select, insert, delete on public.club_institution_links to authenticated;
grant select, insert, delete on public.facilities to authenticated;
grant update (name, address, municipality, opens_at, closes_at) on public.facilities to authenticated;
grant select, insert, delete on public.facility_spaces to authenticated;
grant update (name, sort) on public.facility_spaces to authenticated;
grant select, insert, delete on public.facility_slots to authenticated;
grant update (valid_to, notes) on public.facility_slots to authenticated;
grant select, insert, delete on public.school_editions to authenticated;
grant update (name, starts_on, ends_on, registration_closes_on, status, notes) on public.school_editions to authenticated;
grant select, insert, delete on public.school_competitions to authenticated;
grant update (points_win, points_draw, points_loss) on public.school_competitions to authenticated;
grant select, insert, delete on public.school_teams to authenticated;
grant update (name, female_count, male_count, status) on public.school_teams to authenticated;
grant select, insert, delete on public.school_matches to authenticated;
grant update (round, starts_at, space_id, place, home_score, away_score, status) on public.school_matches to authenticated;
grant all on public.institutions, public.institution_members, public.institution_invitations, public.schools,
             public.school_members, public.club_institution_links, public.facilities, public.facility_spaces,
             public.facility_slots, public.school_editions, public.school_competitions, public.school_teams,
             public.school_matches to service_role;

-- ---------------------------------------------------------------------
-- 8. Functions
-- ---------------------------------------------------------------------

-- Platform: creates an institution and the invitation for its first admin.
create or replace function public.create_institution(p_name text, p_slug text, p_kind text, p_admin_email text, p_subsidy_keyword text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id    uuid;
  v_token text;
begin
  if not private.is_platform_admin() then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  insert into public.institutions (name, slug, kind, subsidy_keyword)
  values (btrim(p_name), lower(btrim(p_slug)), p_kind, nullif(btrim(coalesce(p_subsidy_keyword, '')), ''))
  returning id into v_id;
  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.institution_invitations (institution_id, email, role, token_hash, invited_by)
  values (v_id, lower(btrim(p_admin_email)), 'admin', encode(extensions.digest(v_token, 'sha256'), 'hex'), auth.uid());
  return v_token;
end;
$$;

create or replace function public.platform_institutions()
returns table (id uuid, name text, slug text, kind text, status text, admins integer, pending_invites integer, clubs integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  return query
    select i.id, i.name, i.slug, i.kind, i.status,
           (select count(*)::int from public.institution_members m where m.institution_id = i.id and m.role = 'admin'),
           (select count(*)::int from public.institution_invitations v where v.institution_id = i.id and v.role = 'admin'
               and v.accepted_at is null and v.revoked_at is null and v.expires_at > now()),
           (select count(*)::int from public.club_institution_links l where l.institution_id = i.id)
      from public.institutions i
     order by i.name;
end;
$$;

-- Invites a person to the institution's team, or to a school's account.
-- Earlier pending invitations for the same email and place are revoked.
create or replace function public.institution_invite(p_institution uuid, p_email text, p_role text, p_school uuid default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(p_email));
  v_token text;
begin
  if p_role = 'school' then
    if not private.is_institution_member(p_institution) or p_school is null
       or not exists (select 1 from public.schools where id = p_school and institution_id = p_institution) then
      raise exception 'not authorized' using errcode = '42501';
    end if;
  elsif p_role in ('admin', 'staff') then
    -- The platform only steps in for an institution left without admin.
    if p_school is not null or not (
         private.is_institution_admin(p_institution)
         or (p_role = 'admin' and private.is_platform_admin()
             and not exists (select 1 from public.institution_members where institution_id = p_institution and role = 'admin'))) then
      raise exception 'not authorized' using errcode = '42501';
    end if;
  else
    raise exception 'invalid role' using errcode = '22023';
  end if;

  update public.institution_invitations
     set revoked_at = now()
   where institution_id = p_institution and email = v_email and school_id is not distinct from p_school
     and accepted_at is null and revoked_at is null;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.institution_invitations (institution_id, school_id, email, role, token_hash, invited_by)
  values (p_institution, p_school, v_email, p_role, encode(extensions.digest(v_token, 'sha256'), 'hex'), auth.uid());
  return v_token;
end;
$$;

create or replace function public.accept_institution_invitation(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_inv   public.institution_invitations;
  v_email text;
  v_slug  text;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  select * into v_inv from public.institution_invitations
   where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
   for update;
  if not found or v_inv.accepted_at is not null or v_inv.revoked_at is not null or v_inv.expires_at <= now() then
    raise exception 'invalid or expired invitation' using errcode = '22023';
  end if;
  select lower(u.email) into v_email from auth.users u where u.id = v_uid and u.email_confirmed_at is not null;
  if v_email is null then
    raise exception 'confirm your email before accepting an invitation' using errcode = '42501';
  end if;
  if v_email is distinct from v_inv.email then
    raise exception 'this invitation was sent to a different email' using errcode = '42501';
  end if;
  select slug into v_slug from public.institutions where id = v_inv.institution_id and status = 'active';
  if v_slug is null then
    raise exception 'invalid or expired invitation' using errcode = '22023';
  end if;

  if v_inv.role = 'school' then
    insert into public.school_members (institution_id, school_id, user_id)
    values (v_inv.institution_id, v_inv.school_id, v_uid)
    on conflict (school_id, user_id) do nothing;
  else
    insert into public.institution_members (institution_id, user_id, role)
    values (v_inv.institution_id, v_uid, v_inv.role)
    on conflict (institution_id, user_id) do update
      set role = case when public.institution_members.role = 'admin' then 'admin' else excluded.role end;
  end if;
  update public.institution_invitations set accepted_at = now(), accepted_by = v_uid where id = v_inv.id;

  return jsonb_build_object('kind', case when v_inv.role = 'school' then 'school' else 'institution' end,
                            'slug', v_slug, 'school_id', v_inv.school_id);
end;
$$;

-- Where this user can go besides clubs: institutions and school accounts.
create or replace function public.my_institution_places()
returns table (kind text, institution_slug text, institution_name text, school_id uuid, school_name text, role text)
language sql
stable
security definer
set search_path = ''
as $$
  select 'institution', i.slug, i.name, null::uuid, null::text, m.role
    from public.institution_members m join public.institutions i on i.id = m.institution_id
   where m.user_id = auth.uid() and i.status = 'active'
  union all
  select 'school', i.slug, i.name, s.id, s.name, 'school'
    from public.school_members m
    join public.schools s on s.id = m.school_id
    join public.institutions i on i.id = s.institution_id
   where m.user_id = auth.uid() and i.status = 'active'
  order by 1, 3, 5;
$$;

-- Clubs linked to the institution (only their public names).
create or replace function public.institution_clubs(p_institution uuid)
returns table (club_id uuid, name text, sport text, linked_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_institution_member(p_institution) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  return query
    select c.id, coalesce(b.display_name, c.name), c.sport, l.created_at
      from public.club_institution_links l
      join public.clubs c on c.id = l.club_id
      left join public.club_branding b on b.club_id = c.id
     where l.institution_id = p_institution and c.status in ('trial', 'active')
     order by 2;
end;
$$;

-- The institution's team and the school accounts, with their emails (for
-- the institution only).
create or replace function public.institution_people(p_institution uuid)
returns table (kind text, row_id uuid, user_id uuid, full_name text, email text, role text, school_id uuid, school_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_institution_member(p_institution) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  return query
    select 'team', m.id, m.user_id, p.full_name, u.email::text, m.role, null::uuid, null::text
      from public.institution_members m
      join public.profiles p on p.id = m.user_id
      join auth.users u on u.id = m.user_id
     where m.institution_id = p_institution
    union all
    select 'school', m.id, m.user_id, p.full_name, u.email::text, 'school', s.id, s.name
      from public.school_members m
      join public.schools s on s.id = m.school_id
      join public.profiles p on p.id = m.user_id
      join auth.users u on u.id = m.user_id
     where m.institution_id = p_institution
     order by 1 desc, 8 nulls first, 4;
end;
$$;

-- 1 or 2 people in a cell could point at someone: shown as «menos de 3».
create or replace function private.small(p_n bigint)
returns bigint
language sql
immutable
set search_path = ''
as $$ select case when p_n between 1 and 2 then -1 else p_n end $$;

-- The panel: figures of the clubs linked to the institution. Never names
-- of people, and every breakdown hides cells of 1 or 2.
create or replace function public.institution_report(p_institution uuid, p_from date, p_to date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_keyword text;
  v_players jsonb;
  v_staff   jsonb;
  v_act     jsonb;
  v_comp    jsonb;
  v_clubs   jsonb;
  v_subsidy jsonb := null;
begin
  if not private.is_institution_member(p_institution) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  -- Whole months only, so nobody can difference one-day windows to spot a person.
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 800
     or extract(day from p_from) <> 1 or extract(day from p_to + 1) <> 1 then
    raise exception 'invalid period' using errcode = '22023';
  end if;
  select subsidy_keyword into v_keyword from public.institutions where id = p_institution;

  create temp table if not exists pg_temp.ir_clubs (club_id uuid primary key, name text, sport text, months int, linked_at timestamptz) on commit drop;
  create temp table if not exists pg_temp.ir_players (club_id uuid, sport text, sex text, municipality text, adapted boolean,
                                                      birth_date date, joined_on date, left_on date) on commit drop;
  truncate pg_temp.ir_clubs, pg_temp.ir_players;

  insert into pg_temp.ir_clubs
  select c.id, coalesce(b.display_name, c.name), coalesce(c.sport, 'otro'), c.certificate_months, l.created_at
    from public.club_institution_links l
    join public.clubs c on c.id = l.club_id
    left join public.club_branding b on b.club_id = c.id
   where l.institution_id = p_institution and c.status in ('trial', 'active');

  insert into pg_temp.ir_players
  select p.club_id, cl.sport, p.sex, p.municipality, p.adapted, p.birth_date, p.joined_on, p.left_on
    from public.players p join pg_temp.ir_clubs cl on cl.club_id = p.club_id
   where p.joined_on <= p_to
     and (p.left_on is null or p.left_on >= p_from)
     and (p.status <> 'left' or p.left_on is not null);

  select jsonb_build_object(
    'total',   private.small((select count(*) from pg_temp.ir_players)),
    'female',  private.small((select count(*) from pg_temp.ir_players where sex = 'female')),
    'male',    private.small((select count(*) from pg_temp.ir_players where sex = 'male')),
    -- «Otro» goes together with «sin indicar»: the remainder never singles anyone out.
    'other_or_unknown', private.small((select count(*) from pg_temp.ir_players where sex is null or sex = 'other')),
    'adapted', private.small((select count(*) from pg_temp.ir_players where adapted)),
    'minors',  private.small((select count(*) from pg_temp.ir_players where birth_date > (p_to - interval '18 years')::date)),
    'joined',  private.small((select count(*) from pg_temp.ir_players where joined_on between p_from and p_to)),
    'left',    private.small((select count(*) from pg_temp.ir_players where left_on between p_from and p_to)),
    'by_age', coalesce((select jsonb_agg(jsonb_build_object('band', band, 'total', private.small(total),
                                                            'female', private.small(female), 'male', private.small(male)) order by ord)
        from (select case when birth_date is null then 9
                          when birth_date > (p_to - interval '8 years')::date then 1
                          when birth_date > (p_to - interval '12 years')::date then 2
                          when birth_date > (p_to - interval '16 years')::date then 3
                          when birth_date > (p_to - interval '18 years')::date then 4
                          else 5 end as ord,
                     case when birth_date is null then 'Sin fecha de nacimiento'
                          when birth_date > (p_to - interval '8 years')::date then 'Hasta 7 años'
                          when birth_date > (p_to - interval '12 years')::date then 'De 8 a 11 años'
                          when birth_date > (p_to - interval '16 years')::date then 'De 12 a 15 años'
                          when birth_date > (p_to - interval '18 years')::date then '16 y 17 años'
                          else '18 años o más' end as band,
                     count(*) as total, count(*) filter (where sex = 'female') as female, count(*) filter (where sex = 'male') as male
                from pg_temp.ir_players group by 1, 2) x), '[]'::jsonb),
    'by_sport', coalesce((select jsonb_agg(jsonb_build_object('sport', sport, 'clubs', clubs, 'total', private.small(total),
                                                              'female', private.small(female), 'male', private.small(male)) order by total desc, sport)
        from (select cl.sport, count(distinct cl.club_id) as clubs, count(p.*) as total,
                     count(*) filter (where p.sex = 'female') as female, count(*) filter (where p.sex = 'male') as male
                from pg_temp.ir_clubs cl left join pg_temp.ir_players p on p.club_id = cl.club_id
               group by cl.sport) x), '[]'::jsonb),
    'by_municipality', coalesce((select jsonb_agg(jsonb_build_object('municipality', municipality, 'total', private.small(total),
                                                                     'female', private.small(female)) order by total desc, municipality)
        from (select coalesce(municipality, 'Sin indicar') as municipality, count(*) as total, count(*) filter (where sex = 'female') as female
                from pg_temp.ir_players group by 1) x), '[]'::jsonb)
  ) into v_players;

  -- Coaches and their background check, valid on the last day of the period.
  with st as (
    select distinct m.club_id, m.user_id
      from public.club_members m join pg_temp.ir_clubs cl on cl.club_id = m.club_id
     where m.status = 'active' and m.role = 'coach'
  ), certs as (
    select m.club_id, m.user_id, max(d.issued_on) as issued
      from public.club_documents d
      join public.club_members m on m.id = d.member_id
      join pg_temp.ir_clubs cl on cl.club_id = d.club_id
     where d.kind = 'background_check' and d.issued_on is not null
     group by 1, 2
  )
  select jsonb_build_object(
    'coaches', private.small((select count(*) from st)),
    'certificates_valid', private.small((select count(*) from st
                             join certs on certs.club_id = st.club_id and certs.user_id = st.user_id
                             join pg_temp.ir_clubs cl on cl.club_id = st.club_id
                            where (certs.issued + make_interval(months => cl.months))::date >= p_to)),
    'clubs_with_delegate', (select count(*) from pg_temp.ir_clubs cl
                             join public.clubs c on c.id = cl.club_id
                             join public.club_members m on m.id = c.protection_delegate and m.status = 'active')
  ) into v_staff;

  with s as (
    select ts.* from public.training_sessions ts join pg_temp.ir_clubs cl on cl.club_id = ts.club_id
     where ts.status = 'completed' and ts.starts_at >= p_from::timestamptz and ts.starts_at < (p_to + 1)::timestamptz
  ), a as (
    select a.status from public.attendance a join s on s.id = a.session_id
  )
  select jsonb_build_object(
    'sessions', (select count(*) from s),
    'hours', coalesce((select round(sum(extract(epoch from (ends_at - starts_at))) / 3600.0, 1) from s), 0),
    'attendance_rate', (select case when count(*) = 0 then null
                                    else round(100.0 * count(*) filter (where status in ('present', 'late')) / count(*)) end from a)
  ) into v_act;

  select jsonb_build_object(
    'games', (select count(*) from public.games g join pg_temp.ir_clubs cl on cl.club_id = g.club_id
               where g.status = 'played' and g.starts_at >= p_from::timestamptz and g.starts_at < (p_to + 1)::timestamptz),
    'meets', (select count(*) from public.meets m join pg_temp.ir_clubs cl on cl.club_id = m.club_id
               where m.held_on between p_from and p_to),
    'tournaments', (select count(*) from public.tournaments t join pg_temp.ir_clubs cl on cl.club_id = t.club_id
                     where coalesce(t.starts_on, t.created_at::date) between p_from and p_to)
  ) into v_comp;

  select coalesce(jsonb_agg(x order by x ->> 'name'), '[]'::jsonb) into v_clubs from (
    select jsonb_build_object(
      'name', cl.name,
      'sport', cl.sport,
      'linked_at', cl.linked_at,
      'players', private.small((select count(*) from pg_temp.ir_players p where p.club_id = cl.club_id)),
      'female', private.small((select count(*) from pg_temp.ir_players p where p.club_id = cl.club_id and p.sex = 'female')),
      'sessions', (select count(*) from public.training_sessions ts where ts.club_id = cl.club_id and ts.status = 'completed'
                     and ts.starts_at >= p_from::timestamptz and ts.starts_at < (p_to + 1)::timestamptz),
      'coaches', private.small((select count(distinct m.user_id) from public.club_members m
                   where m.club_id = cl.club_id and m.status = 'active' and m.role = 'coach')),
      'certificates_valid', private.small((select count(distinct m.user_id) from public.club_members m
                               join public.club_documents d on d.member_id = m.id and d.kind = 'background_check' and d.issued_on is not null
                              where m.club_id = cl.club_id and m.status = 'active' and m.role = 'coach'
                                and (d.issued_on + make_interval(months => cl.months))::date >= p_to)),
      'has_delegate', exists (select 1 from public.clubs c join public.club_members m on m.id = c.protection_delegate
                               where c.id = cl.club_id and m.status = 'active')
    ) as x
    from pg_temp.ir_clubs cl
  ) y;

  -- What linked clubs charged to this institution's subsidies (clubs that use the treasury).
  if v_keyword is not null then
    select coalesce(jsonb_agg(jsonb_build_object('name', name, 'cents', cents, 'count', n, 'invoices_missing', missing) order by name), '[]'::jsonb)
      into v_subsidy
      from (select cl.name, sum(e.amount_cents) as cents, count(*) as n, count(*) filter (where e.document_id is null) as missing
              from public.expenses e join pg_temp.ir_clubs cl on cl.club_id = e.club_id
             where e.spent_on between p_from and p_to
               and e.subsidy_line ilike '%' || replace(replace(v_keyword, '%', ''), '_', '') || '%'
               and private.has_module(e.club_id, 'treasury')
             group by cl.name) x;
  end if;

  return jsonb_build_object('from', p_from, 'to', p_to, 'clubs_count', (select count(*) from pg_temp.ir_clubs),
                            'players', v_players, 'staff', v_staff, 'activity', v_act, 'competition', v_comp,
                            'clubs', v_clubs, 'subsidy', v_subsidy);
end;
$$;

revoke execute on function public.create_institution(text, text, text, text, text) from public, anon;
revoke execute on function public.platform_institutions() from public, anon;
revoke execute on function public.institution_invite(uuid, text, text, uuid) from public, anon;
revoke execute on function public.accept_institution_invitation(text) from public, anon;
revoke execute on function public.my_institution_places() from public, anon;
revoke execute on function public.institution_clubs(uuid) from public, anon;
revoke execute on function public.institution_people(uuid) from public, anon;
revoke execute on function public.institution_report(uuid, date, date) from public, anon;
grant execute on function public.create_institution(text, text, text, text, text) to authenticated, service_role;
grant execute on function public.platform_institutions() to authenticated, service_role;
grant execute on function public.institution_invite(uuid, text, text, uuid) to authenticated, service_role;
grant execute on function public.accept_institution_invitation(text) to authenticated, service_role;
grant execute on function public.my_institution_places() to authenticated, service_role;
grant execute on function public.institution_clubs(uuid) to authenticated, service_role;
grant execute on function public.institution_people(uuid) to authenticated, service_role;
grant execute on function public.institution_report(uuid, date, date) to authenticated, service_role;
