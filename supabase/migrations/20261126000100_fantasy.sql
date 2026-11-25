-- =====================================================================
-- MAGMA Fantasy (módulo "fantasy"), primero para fútbol y fútbol sala.
--
--   Cada jugador (o su familia) se apunta con un alias (por defecto sus
--   iniciales y su dorsal) y elige su posición. Puntúa con lo que se
--   apunta del partido en Partidos (lo que sale en el acta): goles,
--   minutos, tarjetas y goles en contra del equipo.
--
--   La liga es por deporte y categoría (p. ej. fútbol · Infantil) y junta
--   a los jugadores de todos los clubes de MAGMA. Fuera de su club solo se
--   ve el alias y el club, nunca el nombre. La clasificación cuenta las
--   jornadas cerradas (hasta el domingo anterior, hora de Canarias).
--
--   La posición vale desde que se elige (no cuenta hacia atrás) y solo se
--   puede cambiar una vez cada 30 días: así nadie se pone de portero
--   después de marcar.
-- =====================================================================

insert into public.modules (key, name, description, is_available, sort) values
  ('fantasy', 'Fantasy', 'Liga fantasy entre clubes con los datos reales de cada partido', true, 66)
on conflict (key) do update set name = excluded.name, description = excluded.description, is_available = true;
insert into public.plan_modules (plan_key, module_key) values ('base', 'fantasy') on conflict do nothing;
insert into public.club_modules (club_id, module_key, enabled, source)
select s.club_id, 'fantasy', true, 'plan' from public.club_subscriptions s where s.plan_key = 'base'
on conflict (club_id, module_key) do nothing;

-- ---------------------------------------------------------------------
-- Perfil de juego y posiciones
-- ---------------------------------------------------------------------
create table public.fantasy_profiles (
  player_id  uuid primary key,
  club_id    uuid not null,
  alias      text not null check (alias ~ '^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9._-]{3,20}$'),
  dorsal     smallint check (dorsal is null or dorsal between 0 and 99),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (club_id, player_id) references public.players (club_id, id) on delete cascade
);
create unique index fantasy_profiles_alias_idx on public.fantasy_profiles (lower(alias));

create trigger fantasy_profiles_set_updated_at before update on public.fantasy_profiles
  for each row execute function private.set_updated_at();
create trigger fantasy_profiles_prevent_club_change before update of club_id on public.fantasy_profiles
  for each row execute function private.prevent_club_change();

create table public.fantasy_positions (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null,
  player_id  uuid not null references public.fantasy_profiles (player_id) on delete cascade,
  position   text not null check (position in ('gk', 'def', 'mid', 'fwd')),
  valid_from timestamptz not null default now(),
  foreign key (club_id, player_id) references public.players (club_id, id) on delete cascade
);
create index fantasy_positions_player_idx on public.fantasy_positions (player_id, valid_from desc);
create trigger fantasy_positions_prevent_club_change before update of club_id on public.fantasy_positions
  for each row execute function private.prevent_club_change();

-- Una vez cada 30 días, y siempre desde ahora.
create or replace function private.fantasy_position_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.valid_from := now();
  if exists (select 1 from public.fantasy_positions p
              where p.player_id = new.player_id and p.valid_from > now() - interval '30 days') then
    raise exception 'Solo se puede cambiar de posición una vez cada 30 días.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger fantasy_positions_guard before insert on public.fantasy_positions
  for each row execute function private.fantasy_position_guard();

alter table public.fantasy_profiles enable row level security;
alter table public.fantasy_positions enable row level security;

create policy "fantasy_profiles: who can see the player" on public.fantasy_profiles
  for select to authenticated
  using (private.has_module(club_id, 'fantasy') and private.can_see_player(club_id, player_id));
create policy "fantasy_profiles: the player or their family" on public.fantasy_profiles
  for all to authenticated
  using (private.has_module(club_id, 'fantasy') and private.is_family_of(player_id, true))
  with check (private.has_module(club_id, 'fantasy') and private.is_family_of(player_id, true));

create policy "fantasy_positions: who can see the player" on public.fantasy_positions
  for select to authenticated
  using (private.has_module(club_id, 'fantasy') and private.can_see_player(club_id, player_id));
create policy "fantasy_positions: the player or their family" on public.fantasy_positions
  for insert to authenticated
  with check (private.has_module(club_id, 'fantasy') and private.is_family_of(player_id, true));

revoke all on public.fantasy_profiles, public.fantasy_positions from anon, authenticated;
grant select, delete on public.fantasy_profiles to authenticated;
grant insert (player_id, club_id, alias, dorsal) on public.fantasy_profiles to authenticated;
grant update (alias, dorsal) on public.fantasy_profiles to authenticated;
grant select on public.fantasy_positions to authenticated;
grant insert (club_id, player_id, position) on public.fantasy_positions to authenticated;
grant all on public.fantasy_profiles, public.fantasy_positions to service_role;

-- ---------------------------------------------------------------------
-- Puntos de un partido (fútbol y fútbol sala), con su desglose
-- ---------------------------------------------------------------------
--   Gol: delantero +3, medio +4, defensa +6, portero +10.
--   Portería a cero (si jugó): +1, +2, +4, +5.
--   Cada 2 goles en contra (si jugó): -1, -2, -3, -4.
--   Minutos: desde 60 (fútbol) o 20 (fútbol sala) +2; menos +1; sin jugar 0.
--   Amarilla -1; doble amarilla -2 (en total); roja directa -3.
create or replace function private.fantasy_breakdown(
  p_sport text, p_position text, p_minutes integer, p_goals integer,
  p_yellow integer, p_red integer, p_conceded integer)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  with v as (
    select coalesce(p_minutes, 0) > 0 as played,
           case p_position when 'fwd' then 0 when 'mid' then 1 when 'def' then 2 else 3 end as i,
           case when p_sport = 'futbol_sala' then 20 else 60 end as full_minutes
  ), b as (
    select (array[3, 4, 6, 10])[v.i + 1] * coalesce(p_goals, 0) as goals,
           case when v.played and coalesce(p_conceded, 0) = 0 then (array[1, 2, 4, 5])[v.i + 1] else 0 end as clean_sheet,
           case when v.played then -(array[1, 2, 3, 4])[v.i + 1] * (coalesce(p_conceded, 0) / 2) else 0 end as conceded,
           case when coalesce(p_minutes, 0) >= v.full_minutes then 2 when v.played then 1 else 0 end as minutes,
           case
             when coalesce(p_yellow, 0) >= 2 then -2
             when coalesce(p_red, 0) >= 1 then -3 - coalesce(p_yellow, 0)
             else -coalesce(p_yellow, 0)
           end as cards
      from v
  )
  select jsonb_build_object(
           'goals', goals, 'clean_sheet', clean_sheet, 'conceded', conceded, 'minutes', minutes, 'cards', cards,
           'total', goals + clean_sheet + conceded + minutes + cards)
    from b;
$$;

-- Each scored appearance: played games of fantasy clubs, with the position
-- the player had chosen before kick-off.
create or replace function private.fantasy_lines(p_until timestamptz)
returns table (
  player_id uuid, club_id uuid, sport text, category text, game_id uuid, starts_at timestamptz,
  opponent text, score_for integer, score_against integer, player_position text, breakdown jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select gp.player_id, g.club_id, c.sport, cat.name, g.id, g.starts_at, g.opponent, g.score_for, g.score_against,
         pos.position,
         private.fantasy_breakdown(c.sport, pos.position, gp.minutes, gp.goals, gp.yellow_cards, gp.red_cards, g.score_against)
    from public.game_players gp
    join public.games g on g.id = gp.game_id and g.status = 'played' and g.starts_at < p_until
    join public.clubs c on c.id = g.club_id and c.sport in ('futbol', 'futbol_sala') and c.status in ('trial', 'active')
    join public.fantasy_profiles fp on fp.player_id = gp.player_id
    join public.players p on p.id = gp.player_id
    left join public.categories cat on cat.id = p.category_id
    cross join lateral (
      select x.position from public.fantasy_positions x
       where x.player_id = gp.player_id and x.valid_from <= g.starts_at
       order by x.valid_from desc limit 1
    ) pos
   where private.has_module(g.club_id, 'fantasy');
$$;

-- Start of the current jornada (Monday 00:00, Canary time): the table counts what came before.
create or replace function private.fantasy_cutoff()
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select date_trunc('week', now() at time zone 'Atlantic/Canary') at time zone 'Atlantic/Canary';
$$;

-- ---------------------------------------------------------------------
-- Lo que ve la app
-- ---------------------------------------------------------------------

-- The leagues the caller can look at: sport + category of the clubs they belong to.
create or replace function public.fantasy_my_leagues()
returns table (sport text, category text)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct c.sport, cat.name
    from public.club_members m
    join public.clubs c on c.id = m.club_id and c.sport in ('futbol', 'futbol_sala') and c.status in ('trial', 'active')
    join public.categories cat on cat.club_id = c.id
   where m.user_id = auth.uid() and m.status = 'active' and private.has_module(c.id, 'fantasy')
   order by 1, 2;
$$;

-- League table across clubs: alias and club only, never the name.
create or replace function public.fantasy_standings(p_sport text, p_category text)
returns table (rank integer, alias text, club text, points integer, games integer, mine boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with allowed as (
    select 1 from public.fantasy_my_leagues() l where l.sport = p_sport and lower(l.category) = lower(p_category)
  ), totals as (
    select l.player_id, l.club_id, sum((l.breakdown ->> 'total')::integer)::integer as points, count(*)::integer as games
      from private.fantasy_lines(private.fantasy_cutoff()) l
     where l.sport = p_sport and lower(l.category) = lower(p_category) and exists (select 1 from allowed)
     group by l.player_id, l.club_id
  )
  select (rank() over (order by t.points desc))::integer, fp.alias, cl.name, t.points, t.games,
         private.is_family_of(t.player_id)
    from totals t
    join public.fantasy_profiles fp on fp.player_id = t.player_id
    join public.clubs cl on cl.id = t.club_id
   order by t.points desc, fp.alias;
$$;

-- One player's games with points, including the jornada in progress.
create or replace function public.fantasy_player_games(p_player uuid)
returns table (game_id uuid, starts_at timestamptz, opponent text, score_for integer, score_against integer,
               player_position text, breakdown jsonb, closed boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select l.game_id, l.starts_at, l.opponent, l.score_for, l.score_against, l.player_position, l.breakdown,
         l.starts_at < private.fantasy_cutoff()
    from private.fantasy_lines('infinity'::timestamptz) l
   where l.player_id = p_player and private.can_see_player(l.club_id, p_player)
   order by l.starts_at desc;
$$;

revoke all on function public.fantasy_my_leagues(), public.fantasy_standings(text, text), public.fantasy_player_games(uuid) from public, anon;
grant execute on function public.fantasy_my_leagues(), public.fantasy_standings(text, text), public.fantasy_player_games(uuid) to authenticated;
revoke all on function private.fantasy_lines(timestamptz) from public, anon, authenticated;
