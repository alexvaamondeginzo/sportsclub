-- =====================================================================
-- 1900 · Phase 10c: tournaments (module "tournaments", premium)
--   * singles or doubles; knockout, league, groups + knockout, americano;
--   * the club enters players; families enter their own while
--     registration is open (doubles: the club completes the pair);
--   * an entry fee becomes a charge in treasury (when the club has it);
--   * the draw is computed by the app and stored here; results are
--     recorded by the club or coaches (tournaments.results) and the
--     knockout winner moves on by itself;
--   * other members see names as "Lucía P." (first name + initial).
-- Activated per club from the platform.
-- =====================================================================

update public.modules set is_available = true, description = 'Inscripciones, cuadros, ligas, americanos y resultados' where key = 'tournaments';

insert into public.permissions (key, description, assignable) values
  ('tournaments.manage',  'Crear torneos, inscribir, sortear y cerrar', true),
  ('tournaments.results', 'Apuntar resultados de los partidos', true)
on conflict (key) do nothing;
insert into public.role_permissions (role_key, permission_key) values
  ('admin', 'tournaments.manage'), ('admin', 'tournaments.results'), ('coach', 'tournaments.results')
on conflict do nothing;
-- Existing clubs: coaches get the new default too (clubs can switch it off).
insert into public.club_role_permissions (club_id, role_key, permission_key)
select c.id, 'coach', 'tournaments.results' from public.clubs c
on conflict do nothing;

create type public.tournament_format as enum ('knockout', 'league', 'groups_knockout', 'americano');
create type public.tournament_status as enum ('draft', 'registration', 'in_progress', 'finished', 'cancelled');
create type public.tournament_play as enum ('singles', 'doubles');
create type public.match_stage as enum ('knockout', 'group', 'league', 'americano');
create type public.match_status as enum ('pending', 'played', 'walkover', 'bye');

-- ---------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------
create table public.tournaments (
  id                      uuid primary key default gen_random_uuid(),
  club_id                 uuid not null references public.clubs (id) on delete cascade,
  name                    text not null check (char_length(name) between 2 and 120),
  description             text check (description is null or char_length(description) <= 2000),
  format                  public.tournament_format not null,
  play                    public.tournament_play not null default 'singles',
  status                  public.tournament_status not null default 'draft',
  category_id             uuid,
  starts_on               date,
  ends_on                 date,
  registration_closes_at  timestamptz,
  max_entries             integer check (max_entries is null or max_entries between 2 and 128),
  entry_fee_cents         integer not null default 0 check (entry_fee_cents between 0 and 10000000),
  families_can_enter      boolean not null default true,
  groups_count            integer check (groups_count is null or groups_count between 1 and 16),
  qualifiers_per_group    integer check (qualifiers_per_group is null or qualifiers_per_group between 1 and 8),
  points_win              integer not null default 3 check (points_win between 0 and 10),
  points_loss             integer not null default 0 check (points_loss between 0 and 10),
  created_by              uuid references public.profiles (id) on delete set null,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  unique (club_id, id),
  foreign key (club_id, category_id) references public.categories (club_id, id) on delete set null (category_id),
  check (ends_on is null or starts_on is null or ends_on >= starts_on),
  -- An americano is played by individuals who rotate partners.
  check (format <> 'americano' or play = 'singles')
);
create index tournaments_club_idx on public.tournaments (club_id, starts_on desc);

create table public.tournament_entries (
  id            uuid primary key default gen_random_uuid(),
  club_id       uuid not null,
  tournament_id uuid not null,
  player_id     uuid not null,
  partner_id    uuid,
  seed          integer check (seed is null or seed between 1 and 64),
  group_no      integer check (group_no is null or group_no between 1 and 16),
  note          text check (note is null or char_length(note) <= 200),
  registered_by uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  unique (club_id, id),
  foreign key (club_id, tournament_id) references public.tournaments (club_id, id) on delete cascade,
  foreign key (club_id, player_id) references public.players (club_id, id) on delete cascade,
  foreign key (club_id, partner_id) references public.players (club_id, id) on delete cascade,
  check (partner_id is null or partner_id <> player_id)
);
create index tournament_entries_tournament_idx on public.tournament_entries (tournament_id);

create table public.tournament_charges (
  club_id       uuid not null,
  entry_id      uuid not null,
  charge_id     uuid not null,
  primary key (entry_id, charge_id),
  foreign key (club_id, entry_id) references public.tournament_entries (club_id, id) on delete cascade,
  foreign key (club_id, charge_id) references public.charges (club_id, id) on delete cascade
);

create table public.tournament_matches (
  id            uuid primary key default gen_random_uuid(),
  club_id       uuid not null,
  tournament_id uuid not null,
  stage         public.match_stage not null,
  round         integer not null check (round between 1 and 64),
  position      integer not null check (position between 1 and 512),
  group_no      integer check (group_no is null or group_no between 1 and 16),
  -- Sides: an entry each (knockout, league, groups) …
  entry_a       uuid,
  entry_b       uuid,
  -- … or two players each (americano, partners rotate).
  players_a     uuid[] check (players_a is null or cardinality(players_a) = 2),
  players_b     uuid[] check (players_b is null or cardinality(players_b) = 2),
  sets          jsonb check (sets is null or jsonb_typeof(sets) = 'array'),
  games_a       integer,
  games_b       integer,
  winner        text check (winner is null or winner in ('a', 'b')),
  status        public.match_status not null default 'pending',
  next_match_id uuid,
  next_slot     text check (next_slot is null or next_slot in ('a', 'b')),
  scheduled_at  timestamptz,
  court_id      uuid,
  recorded_by   uuid references public.profiles (id) on delete set null,
  recorded_at   timestamptz,
  unique (club_id, id),
  unique (tournament_id, stage, round, position),
  foreign key (club_id, tournament_id) references public.tournaments (club_id, id) on delete cascade,
  foreign key (club_id, entry_a) references public.tournament_entries (club_id, id) on delete set null (entry_a),
  foreign key (club_id, entry_b) references public.tournament_entries (club_id, id) on delete set null (entry_b),
  foreign key (club_id, next_match_id) references public.tournament_matches (club_id, id) on delete set null (next_match_id),
  foreign key (club_id, court_id) references public.courts (club_id, id) on delete set null (court_id)
);
create index tournament_matches_tournament_idx on public.tournament_matches (tournament_id, stage, round, position);

-- A player plays once per tournament (as player or partner).
create or replace function private.tournament_entry_unique()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.tournament_entries e
     where e.tournament_id = new.tournament_id and e.id <> new.id
       and (e.player_id in (new.player_id, new.partner_id) or e.partner_id in (new.player_id, new.partner_id))
  ) then
    raise exception 'player already entered' using errcode = '23505';
  end if;
  return new;
end;
$$;
create trigger tournament_entries_unique before insert or update of player_id, partner_id on public.tournament_entries
  for each row execute function private.tournament_entry_unique();

create trigger tournaments_set_updated_at before update on public.tournaments
  for each row execute function private.set_updated_at();
create trigger tournaments_prevent_club_change before update of club_id on public.tournaments
  for each row execute function private.prevent_club_change();
create trigger tournament_entries_prevent_club_change before update of club_id on public.tournament_entries
  for each row execute function private.prevent_club_change();
create trigger tournament_charges_prevent_club_change before update of club_id on public.tournament_charges
  for each row execute function private.prevent_club_change();
create trigger tournament_matches_prevent_club_change before update of club_id on public.tournament_matches
  for each row execute function private.prevent_club_change();
create trigger audit_tournaments after insert or update or delete on public.tournaments
  for each row execute function private.audit('full');
create trigger audit_tournament_entries after insert or update or delete on public.tournament_entries
  for each row execute function private.audit('full');
create trigger audit_tournament_matches after update on public.tournament_matches
  for each row execute function private.audit('full');

-- ---------------------------------------------------------------------
-- 2. RLS: members read published tournaments; writes go through functions
-- ---------------------------------------------------------------------
create or replace function private.can_see_tournament(p_club uuid, p_tournament uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_module(p_club, 'tournaments') and private.is_member(p_club)
     and (private.has_permission(p_club, 'tournaments.manage')
          or exists (select 1 from public.tournaments t where t.id = p_tournament and t.status <> 'draft'));
$$;

alter table public.tournaments enable row level security;
alter table public.tournament_entries enable row level security;
alter table public.tournament_charges enable row level security;
alter table public.tournament_matches enable row level security;

create policy "tournaments: members read published" on public.tournaments
  for select to authenticated using (private.can_see_tournament(club_id, id));
create policy "tournaments: managers write" on public.tournaments
  for all to authenticated
  using (private.has_module(club_id, 'tournaments') and private.has_permission(club_id, 'tournaments.manage'))
  with check (private.has_module(club_id, 'tournaments') and private.has_permission(club_id, 'tournaments.manage'));
create policy "tournament_entries: with the tournament" on public.tournament_entries
  for select to authenticated using (private.can_see_tournament(club_id, tournament_id));
create policy "tournament_matches: with the tournament" on public.tournament_matches
  for select to authenticated using (private.can_see_tournament(club_id, tournament_id));
create policy "tournament_charges: managers" on public.tournament_charges
  for select to authenticated using (private.has_permission(club_id, 'tournaments.manage'));

revoke all on public.tournaments, public.tournament_entries, public.tournament_charges, public.tournament_matches from anon, authenticated;
grant select on public.tournaments, public.tournament_entries, public.tournament_charges, public.tournament_matches to authenticated;
grant insert (club_id, name, description, format, play, category_id, starts_on, ends_on, registration_closes_at, max_entries,
              entry_fee_cents, families_can_enter, groups_count, qualifiers_per_group, points_win, points_loss, created_by)
  on public.tournaments to authenticated;
grant update (name, description, category_id, starts_on, ends_on, registration_closes_at, max_entries, entry_fee_cents,
              families_can_enter, groups_count, qualifiers_per_group, points_win, points_loss)
  on public.tournaments to authenticated;
grant delete on public.tournaments to authenticated;
grant all on public.tournaments, public.tournament_entries, public.tournament_charges, public.tournament_matches to service_role;

-- Format and play cannot change once there are entries; status only via set_tournament_status.
create or replace function private.tournament_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.status not in ('draft', 'cancelled') and exists (select 1 from public.tournament_matches m where m.tournament_id = old.id) then
      raise exception 'only drafts or cancelled tournaments can be deleted' using errcode = '22023';
    end if;
    return old;
  end if;
  if old.status in ('finished', 'cancelled') and (new.* is distinct from old.*) and new.status = old.status then
    raise exception 'the tournament is closed' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger tournaments_guard before update or delete on public.tournaments
  for each row execute function private.tournament_guard();

-- ---------------------------------------------------------------------
-- 3. Names shown in draws: full for staff and the player's own family,
--    "Lucía P." for everyone else.
-- ---------------------------------------------------------------------
create or replace function private.draw_name(p_club uuid, p_player uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
           when private.has_permission(p_club, 'players.read.all') or private.has_permission(p_club, 'tournaments.manage')
                or private.coaches_player(p_club, p_player) or private.is_family_of(p_player)
             then p.first_name || ' ' || p.last_name
           else p.first_name || ' ' || left(p.last_name, 1) || '.'
         end
    from public.players p where p.id = p_player and p.club_id = p_club;
$$;

create or replace function public.tournament_entry_list(p_tournament uuid)
returns table (
  id           uuid,
  player_id    uuid,
  partner_id   uuid,
  player_name  text,
  partner_name text,
  seed         integer,
  group_no     integer,
  note         text,
  mine         boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_club uuid;
begin
  select t.club_id into v_club from public.tournaments t where t.id = p_tournament;
  if v_club is null or not private.can_see_tournament(v_club, p_tournament) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  return query
    select e.id, e.player_id, e.partner_id,
           private.draw_name(v_club, e.player_id),
           case when e.partner_id is not null then private.draw_name(v_club, e.partner_id) end,
           e.seed, e.group_no,
           case when private.has_permission(v_club, 'tournaments.manage') or private.is_family_of(e.player_id) then e.note end,
           private.is_family_of(e.player_id) or (e.partner_id is not null and private.is_family_of(e.partner_id))
      from public.tournament_entries e
     where e.tournament_id = p_tournament
     order by e.seed nulls last, e.created_at;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Entering and withdrawing
-- ---------------------------------------------------------------------
create or replace function public.enter_tournament(p_tournament uuid, p_player uuid, p_partner uuid default null, p_seed integer default null, p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  t        public.tournaments;
  v_manage boolean;
  v_id     uuid;
  v_charge uuid;
  v_p      uuid;
begin
  select * into t from public.tournaments where id = p_tournament;
  if t.id is null or not private.has_module(t.club_id, 'tournaments') or not private.is_member(t.club_id) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  v_manage := private.has_permission(t.club_id, 'tournaments.manage');

  if v_manage then
    if t.status not in ('draft', 'registration') then
      raise exception 'registration is closed' using errcode = '22023';
    end if;
  else
    if not t.families_can_enter or t.status <> 'registration'
       or (t.registration_closes_at is not null and t.registration_closes_at < now()) then
      raise exception 'registration is closed' using errcode = '22023';
    end if;
    if not private.is_family_of(p_player, true) then
      raise exception 'not authorized' using errcode = '42501';
    end if;
    -- Families enter their own player; the club completes a doubles pair.
    p_partner := null;
    p_seed := null;
  end if;

  if not exists (select 1 from public.players p where p.id = p_player and p.club_id = t.club_id and p.status = 'active')
     or (p_partner is not null and not exists (select 1 from public.players p where p.id = p_partner and p.club_id = t.club_id and p.status = 'active')) then
    raise exception 'player not found' using errcode = 'P0002';
  end if;
  if t.play = 'singles' and p_partner is not null then
    raise exception 'singles entries have no partner' using errcode = '22023';
  end if;
  if t.max_entries is not null and (select count(*) from public.tournament_entries e where e.tournament_id = t.id) >= t.max_entries then
    raise exception 'the tournament is full' using errcode = '22023';
  end if;

  insert into public.tournament_entries (club_id, tournament_id, player_id, partner_id, seed, note, registered_by)
  values (t.club_id, t.id, p_player, p_partner, p_seed, nullif(left(trim(coalesce(p_note, '')), 200), ''), auth.uid())
  returning id into v_id;

  -- Entry fee: one charge per player, if the club uses treasury.
  if t.entry_fee_cents > 0 and private.has_module(t.club_id, 'treasury') then
    foreach v_p in array array_remove(array[p_player, p_partner], null) loop
      insert into public.charges (club_id, player_id, kind, description, amount_cents, due_on, created_by)
      values (t.club_id, v_p, 'competition_entry', left('Inscripción ' || t.name, 160), t.entry_fee_cents,
              coalesce(t.starts_on, current_date), auth.uid())
      returning id into v_charge;
      insert into public.tournament_charges (club_id, entry_id, charge_id) values (t.club_id, v_id, v_charge);
    end loop;
  end if;
  return v_id;
end;
$$;

create or replace function public.update_entry(p_entry uuid, p_partner uuid, p_seed integer, p_group integer default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.tournament_entries;
  t public.tournaments;
  v_charge uuid;
begin
  select * into e from public.tournament_entries where id = p_entry;
  select * into t from public.tournaments where id = e.tournament_id;
  if t.id is null or not (private.has_module(t.club_id, 'tournaments') and private.has_permission(t.club_id, 'tournaments.manage')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if t.status not in ('draft', 'registration') then
    raise exception 'registration is closed' using errcode = '22023';
  end if;
  if t.play = 'singles' and p_partner is not null then
    raise exception 'singles entries have no partner' using errcode = '22023';
  end if;
  if p_partner is not null and not exists (select 1 from public.players p where p.id = p_partner and p.club_id = t.club_id and p.status = 'active') then
    raise exception 'player not found' using errcode = 'P0002';
  end if;
  update public.tournament_entries set partner_id = p_partner, seed = p_seed, group_no = p_group where id = p_entry;
  -- A partner added later also pays the entry fee.
  if p_partner is not null and p_partner is distinct from e.partner_id and t.entry_fee_cents > 0 and private.has_module(t.club_id, 'treasury') then
    insert into public.charges (club_id, player_id, kind, description, amount_cents, due_on, created_by)
    values (t.club_id, p_partner, 'competition_entry', left('Inscripción ' || t.name, 160), t.entry_fee_cents, coalesce(t.starts_on, current_date), auth.uid())
    returning id into v_charge;
    insert into public.tournament_charges (club_id, entry_id, charge_id) values (t.club_id, e.id, v_charge);
  end if;
end;
$$;

create or replace function public.withdraw_entry(p_entry uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.tournament_entries;
  t public.tournaments;
begin
  select * into e from public.tournament_entries where id = p_entry;
  select * into t from public.tournaments where id = e.tournament_id;
  if t.id is null or not private.has_module(t.club_id, 'tournaments') then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if not private.has_permission(t.club_id, 'tournaments.manage') then
    if not private.is_family_of(e.player_id, true) or t.status <> 'registration' then
      raise exception 'not authorized' using errcode = '42501';
    end if;
  end if;
  if exists (select 1 from public.tournament_matches m where m.tournament_id = t.id) then
    raise exception 'the draw is made' using errcode = '22023';
  end if;
  -- Unpaid entry fees are cancelled; paid ones stay for the treasurer to refund.
  update public.charges c set status = 'cancelled', voided_reason = 'Baja del torneo'
   where c.id in (select tc.charge_id from public.tournament_charges tc where tc.entry_id = e.id)
     and c.status = 'pending'
     and not exists (select 1 from public.payments p where p.charge_id = c.id);
  delete from public.tournament_entries where id = e.id;
end;
$$;

-- ---------------------------------------------------------------------
-- 5. Status, draw and results
-- ---------------------------------------------------------------------
create or replace function public.set_tournament_status(p_tournament uuid, p_status public.tournament_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.tournaments;
begin
  select * into t from public.tournaments where id = p_tournament;
  if t.id is null or not (private.has_module(t.club_id, 'tournaments') and private.has_permission(t.club_id, 'tournaments.manage')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if not (
       (t.status = 'draft' and p_status in ('registration', 'cancelled'))
    or (t.status = 'registration' and p_status in ('draft', 'cancelled'))
    or (t.status = 'in_progress' and p_status in ('finished', 'cancelled'))
    or (t.status = 'finished' and p_status = 'in_progress')
    or (t.status = 'cancelled' and p_status = 'draft' and not exists (select 1 from public.tournament_matches m where m.tournament_id = t.id))
  ) then
    raise exception 'invalid status change' using errcode = '22023';
  end if;
  update public.tournaments set status = p_status where id = t.id;
end;
$$;

-- The app computes the draw (see src/modules/tournaments/draw.ts) and
-- stores it here in one go. p_matches: [{key, stage, round, position,
-- group_no, entry_a, entry_b, players_a, players_b, status, winner,
-- next_key, next_slot}]. Keys link knockout rounds. Opens play.
create or replace function public.save_draw(p_tournament uuid, p_matches jsonb, p_groups jsonb default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  t      public.tournaments;
  v_keys jsonb := '{}'::jsonb;
  m      jsonb;
  v_id   uuid;
  v_n    integer := 0;
  v_ids  uuid[];
begin
  select * into t from public.tournaments where id = p_tournament for update;
  if t.id is null or not (private.has_module(t.club_id, 'tournaments') and private.has_permission(t.club_id, 'tournaments.manage')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if jsonb_typeof(p_matches) <> 'array' or jsonb_array_length(p_matches) = 0 or jsonb_array_length(p_matches) > 600 then
    raise exception 'invalid draw' using errcode = '22023';
  end if;
  -- First draw: from registration (or draft). Second step of groups + knockout: the knockout.
  if not (
       (t.status in ('draft', 'registration') and not exists (select 1 from public.tournament_matches x where x.tournament_id = t.id))
    or (t.status = 'in_progress' and t.format = 'groups_knockout'
        and not exists (select 1 from public.tournament_matches x where x.tournament_id = t.id and x.stage = 'knockout')
        and not exists (select 1 from public.tournament_matches x where x.tournament_id = t.id and x.stage = 'group' and x.status = 'pending'))
  ) then
    raise exception 'the draw is made' using errcode = '22023';
  end if;
  if t.play = 'doubles' and exists (select 1 from public.tournament_entries e where e.tournament_id = t.id and e.partner_id is null) then
    raise exception 'every pair needs two players' using errcode = '22023';
  end if;

  -- Every side must belong to this tournament.
  select array_agg(e.id) into v_ids from public.tournament_entries e where e.tournament_id = t.id;
  if exists (
    select 1 from jsonb_array_elements(p_matches) x
     where (x ->> 'entry_a' is not null and not ((x ->> 'entry_a')::uuid = any (v_ids)))
        or (x ->> 'entry_b' is not null and not ((x ->> 'entry_b')::uuid = any (v_ids)))
  ) or exists (
    select 1 from jsonb_array_elements(p_matches) x, jsonb_array_elements_text(coalesce(x -> 'players_a', '[]') || coalesce(x -> 'players_b', '[]')) pid
     where not exists (select 1 from public.tournament_entries e where e.tournament_id = t.id and e.player_id = pid::uuid)
  ) then
    raise exception 'invalid draw' using errcode = '22023';
  end if;

  if p_groups is not null then
    update public.tournament_entries e set group_no = (p_groups ->> e.id::text)::integer
     where e.tournament_id = t.id and p_groups ? e.id::text;
  end if;

  -- Insert later rounds first, so next_key can be resolved.
  for m in select x from jsonb_array_elements(p_matches) x order by (x ->> 'round')::integer desc, (x ->> 'position')::integer loop
    insert into public.tournament_matches (club_id, tournament_id, stage, round, position, group_no, entry_a, entry_b,
                                           players_a, players_b, status, winner, next_match_id, next_slot)
    values (t.club_id, t.id, (m ->> 'stage')::public.match_stage, (m ->> 'round')::integer, (m ->> 'position')::integer,
            (m ->> 'group_no')::integer, (m ->> 'entry_a')::uuid, (m ->> 'entry_b')::uuid,
            case when m ? 'players_a' and jsonb_typeof(m -> 'players_a') = 'array' then array(select jsonb_array_elements_text(m -> 'players_a'))::uuid[] end,
            case when m ? 'players_b' and jsonb_typeof(m -> 'players_b') = 'array' then array(select jsonb_array_elements_text(m -> 'players_b'))::uuid[] end,
            coalesce((m ->> 'status')::public.match_status, 'pending'), m ->> 'winner',
            (v_keys ->> (m ->> 'next_key'))::uuid, m ->> 'next_slot')
    returning id into v_id;
    v_keys := v_keys || jsonb_build_object(m ->> 'key', v_id::text);
    v_n := v_n + 1;
  end loop;

  update public.tournaments set status = 'in_progress' where id = t.id and status <> 'in_progress';
  return v_n;
end;
$$;

-- p_sets: [[6,4],[3,6],[10,8]]; for an americano, one pair [games_a, games_b].
-- p_walkover: 'a' or 'b' (that side wins without playing).
create or replace function public.record_result(p_match uuid, p_sets jsonb, p_walkover text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  m        public.tournament_matches;
  t        public.tournaments;
  nxt      public.tournament_matches;
  v_a      integer := 0;
  v_b      integer := 0;
  v_ga     integer := 0;
  v_gb     integer := 0;
  v_set    jsonb;
  v_winner text;
  v_entry  uuid;
begin
  select * into m from public.tournament_matches where id = p_match for update;
  select * into t from public.tournaments where id = m.tournament_id;
  if t.id is null or not private.has_module(t.club_id, 'tournaments')
     or not (private.has_permission(t.club_id, 'tournaments.results') or private.has_permission(t.club_id, 'tournaments.manage')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if t.status <> 'in_progress' then
    raise exception 'the tournament is not being played' using errcode = '22023';
  end if;
  if m.status = 'bye' or (m.stage <> 'americano' and (m.entry_a is null or m.entry_b is null)) then
    raise exception 'the match is not ready' using errcode = '22023';
  end if;

  if p_walkover is not null then
    if p_walkover not in ('a', 'b') or m.stage = 'americano' then
      raise exception 'invalid result' using errcode = '22023';
    end if;
    v_winner := p_walkover;
  else
    if jsonb_typeof(p_sets) <> 'array' or jsonb_array_length(p_sets) = 0 or jsonb_array_length(p_sets) > 5 then
      raise exception 'invalid result' using errcode = '22023';
    end if;
    for v_set in select x from jsonb_array_elements(p_sets) x loop
      if jsonb_typeof(v_set) <> 'array' or jsonb_array_length(v_set) <> 2
         or jsonb_typeof(v_set -> 0) <> 'number' or jsonb_typeof(v_set -> 1) <> 'number'
         or (v_set ->> 0)::integer not between 0 and 99 or (v_set ->> 1)::integer not between 0 and 99 then
        raise exception 'invalid result' using errcode = '22023';
      end if;
      v_ga := v_ga + (v_set ->> 0)::integer;
      v_gb := v_gb + (v_set ->> 1)::integer;
      if (v_set ->> 0)::integer > (v_set ->> 1)::integer then v_a := v_a + 1;
      elsif (v_set ->> 1)::integer > (v_set ->> 0)::integer then v_b := v_b + 1;
      end if;
    end loop;
    if m.stage = 'americano' then
      v_winner := case when v_ga > v_gb then 'a' when v_gb > v_ga then 'b' end;
    else
      if v_a = v_b then
        raise exception 'a match needs a winner' using errcode = '22023';
      end if;
      v_winner := case when v_a > v_b then 'a' else 'b' end;
    end if;
  end if;

  -- Changing who won after the next match was played would break the draw.
  if m.next_match_id is not null and m.winner is distinct from v_winner then
    select * into nxt from public.tournament_matches where id = m.next_match_id for update;
    if nxt.status in ('played', 'walkover') then
      raise exception 'the next match is already played' using errcode = '22023';
    end if;
  end if;

  update public.tournament_matches
     set sets = case when p_walkover is null then p_sets end,
         games_a = case when p_walkover is null then v_ga end,
         games_b = case when p_walkover is null then v_gb end,
         winner = v_winner,
         status = case when p_walkover is null then 'played'::public.match_status else 'walkover'::public.match_status end,
         recorded_by = auth.uid(), recorded_at = now()
   where id = m.id;

  -- Knockout: the winner moves on.
  if m.next_match_id is not null then
    v_entry := case v_winner when 'a' then m.entry_a when 'b' then m.entry_b end;
    if m.next_slot = 'a' then
      update public.tournament_matches set entry_a = v_entry where id = m.next_match_id;
    else
      update public.tournament_matches set entry_b = v_entry where id = m.next_match_id;
    end if;
  end if;
end;
$$;

create or replace function public.clear_result(p_match uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.tournament_matches;
  t public.tournaments;
  nxt public.tournament_matches;
begin
  select * into m from public.tournament_matches where id = p_match for update;
  select * into t from public.tournaments where id = m.tournament_id;
  if t.id is null or not private.has_module(t.club_id, 'tournaments')
     or not (private.has_permission(t.club_id, 'tournaments.results') or private.has_permission(t.club_id, 'tournaments.manage')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if t.status <> 'in_progress' or m.status not in ('played', 'walkover') then
    raise exception 'invalid result' using errcode = '22023';
  end if;
  if m.next_match_id is not null then
    select * into nxt from public.tournament_matches where id = m.next_match_id for update;
    if nxt.status in ('played', 'walkover') then
      raise exception 'the next match is already played' using errcode = '22023';
    end if;
    if m.next_slot = 'a' then update public.tournament_matches set entry_a = null where id = nxt.id;
    else update public.tournament_matches set entry_b = null where id = nxt.id; end if;
  end if;
  update public.tournament_matches
     set sets = null, games_a = null, games_b = null, winner = null, status = 'pending', recorded_by = auth.uid(), recorded_at = now()
   where id = m.id;
end;
$$;

-- ---------------------------------------------------------------------
-- 6. Grants
-- ---------------------------------------------------------------------
revoke execute on function public.tournament_entry_list(uuid) from public, anon;
revoke execute on function public.enter_tournament(uuid, uuid, uuid, integer, text) from public, anon;
revoke execute on function public.update_entry(uuid, uuid, integer, integer) from public, anon;
revoke execute on function public.withdraw_entry(uuid) from public, anon;
revoke execute on function public.set_tournament_status(uuid, public.tournament_status) from public, anon;
revoke execute on function public.save_draw(uuid, jsonb, jsonb) from public, anon;
revoke execute on function public.record_result(uuid, jsonb, text) from public, anon;
revoke execute on function public.clear_result(uuid) from public, anon;
grant execute on function public.tournament_entry_list(uuid) to authenticated, service_role;
grant execute on function public.enter_tournament(uuid, uuid, uuid, integer, text) to authenticated, service_role;
grant execute on function public.update_entry(uuid, uuid, integer, integer) to authenticated, service_role;
grant execute on function public.withdraw_entry(uuid) to authenticated, service_role;
grant execute on function public.set_tournament_status(uuid, public.tournament_status) to authenticated, service_role;
grant execute on function public.save_draw(uuid, jsonb, jsonb) to authenticated, service_role;
grant execute on function public.record_result(uuid, jsonb, text) to authenticated, service_role;
grant execute on function public.clear_result(uuid) to authenticated, service_role;

revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated, service_role;
