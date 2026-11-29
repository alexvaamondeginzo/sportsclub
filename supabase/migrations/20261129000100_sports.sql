-- Fase 4: las fichas propias de cada deporte.
--
--   1. Lucha canaria como deporte (clubes, Juegos Escolares y sus categorías).
--   2. Fichas por jugador: baloncesto (puntos de 1, 2 y 3, faltas), rugby
--      (ensayos, conversiones, golpes de castigo, drops) y lucha canaria
--      (agarradas ganadas, luchadores tumbados).
--   3. game_periods: el marcador por cuartos, sets o partes.
--   4. Fútbol: cada cuántas amarillas hay un partido de sanción (clubs.yellow_card_cycle).
--      Las sanciones se calculan en la app a partir de las fichas.
--   5. Conmociones (rugby): protocolo de vuelta de World Rugby para el
--      rugby no profesional. Mientras no se pueda volver, no se convoca.
--   6. Marcas: viento, nota D + E − penalización y relevos.
--   7. Mínimas que fija el club.
--   8. Raqueta: los partidos jugados de los torneos, para el ranking.

-- ---------------------------------------------------------------------
-- 1. Lucha canaria
-- ---------------------------------------------------------------------
alter table public.clubs drop constraint clubs_sport_check;
alter table public.clubs add constraint clubs_sport_check
  check (sport is null or sport in ('futbol', 'futbol_sala', 'baloncesto', 'voleibol', 'rugby', 'lucha_canaria',
                                    'badminton', 'padel', 'tenis', 'atletismo', 'gimnasia', 'natacion'));

alter table public.school_competitions drop constraint school_competitions_sport_check;
alter table public.school_competitions add constraint school_competitions_sport_check
  check (sport in ('futbol', 'futbol_sala', 'baloncesto', 'voleibol', 'rugby', 'lucha_canaria',
                   'badminton', 'padel', 'tenis', 'atletismo', 'gimnasia', 'natacion'));

create or replace function private.sport_categories(p_sport text)
returns table (name text, min_age smallint, max_age smallint, sort smallint)
language sql
immutable
set search_path = ''
as $$
  select c.name, c.min_age::smallint, c.max_age::smallint, c.sort::smallint
    from (values
      ('futbol', 'Prebenjamín', 6, 7, 1), ('futbol', 'Benjamín', 8, 9, 2), ('futbol', 'Alevín', 10, 11, 3),
      ('futbol', 'Infantil', 12, 13, 4), ('futbol', 'Cadete', 14, 15, 5), ('futbol', 'Juvenil', 16, 18, 6),
      ('futbol', 'Sénior', 19, null, 7),
      ('futbol_sala', 'Prebenjamín', 6, 7, 1), ('futbol_sala', 'Benjamín', 8, 9, 2), ('futbol_sala', 'Alevín', 10, 11, 3),
      ('futbol_sala', 'Infantil', 12, 13, 4), ('futbol_sala', 'Cadete', 14, 15, 5), ('futbol_sala', 'Juvenil', 16, 18, 6),
      ('futbol_sala', 'Sénior', 19, null, 7),
      ('baloncesto', 'Babybasket', 6, 7, 1), ('baloncesto', 'Premini', 8, 9, 2), ('baloncesto', 'Mini', 10, 11, 3),
      ('baloncesto', 'Infantil', 12, 13, 4), ('baloncesto', 'Cadete', 14, 15, 5), ('baloncesto', 'Júnior', 16, 17, 6),
      ('baloncesto', 'Sénior', 18, null, 7),
      ('voleibol', 'Benjamín', 8, 9, 1), ('voleibol', 'Alevín', 10, 11, 2), ('voleibol', 'Infantil', 12, 13, 3),
      ('voleibol', 'Cadete', 14, 15, 4), ('voleibol', 'Juvenil', 16, 17, 5), ('voleibol', 'Júnior', 18, 19, 6),
      ('voleibol', 'Sénior', 20, null, 7),
      ('rugby', 'Sub-6', 4, 5, 1), ('rugby', 'Sub-8', 6, 7, 2), ('rugby', 'Sub-10', 8, 9, 3), ('rugby', 'Sub-12', 10, 11, 4),
      ('rugby', 'Sub-14', 12, 13, 5), ('rugby', 'Sub-16', 14, 15, 6), ('rugby', 'Sub-18', 16, 17, 7), ('rugby', 'Sénior', 18, null, 8),
      ('badminton', 'Sub-11', 6, 10, 1), ('badminton', 'Sub-13', 11, 12, 2), ('badminton', 'Sub-15', 13, 14, 3),
      ('badminton', 'Sub-17', 15, 16, 4), ('badminton', 'Sub-19', 17, 18, 5), ('badminton', 'Absoluto', 19, null, 6),
      ('padel', 'Benjamín', 6, 10, 1), ('padel', 'Alevín', 11, 12, 2), ('padel', 'Infantil', 13, 14, 3),
      ('padel', 'Cadete', 15, 16, 4), ('padel', 'Júnior', 17, 18, 5), ('padel', 'Absoluto', 19, null, 6),
      ('padel', 'Veteranos', 35, null, 7),
      ('tenis', 'Benjamín', 6, 9, 1), ('tenis', 'Alevín', 10, 11, 2), ('tenis', 'Infantil', 12, 13, 3),
      ('tenis', 'Cadete', 14, 15, 4), ('tenis', 'Júnior', 16, 17, 5), ('tenis', 'Absoluto', 18, null, 6),
      ('tenis', 'Veteranos', 35, null, 7),
      ('atletismo', 'Sub-8', 5, 7, 1), ('atletismo', 'Sub-10', 8, 9, 2), ('atletismo', 'Sub-12', 10, 11, 3),
      ('atletismo', 'Sub-14', 12, 13, 4), ('atletismo', 'Sub-16', 14, 15, 5), ('atletismo', 'Sub-18', 16, 17, 6),
      ('atletismo', 'Sub-20', 18, 19, 7), ('atletismo', 'Sub-23', 20, 22, 8), ('atletismo', 'Sénior', 23, null, 9),
      ('atletismo', 'Máster', 35, null, 10),
      ('gimnasia', 'Prebenjamín', 6, 7, 1), ('gimnasia', 'Benjamín', 8, 9, 2), ('gimnasia', 'Alevín', 10, 11, 3),
      ('gimnasia', 'Infantil', 12, 13, 4), ('gimnasia', 'Júnior', 14, 15, 5), ('gimnasia', 'Sénior', 16, null, 6),
      ('natacion', 'Prebenjamín', 6, 8, 1), ('natacion', 'Benjamín', 9, 10, 2), ('natacion', 'Alevín', 11, 12, 3),
      ('natacion', 'Infantil', 13, 14, 4), ('natacion', 'Júnior', 15, 17, 5), ('natacion', 'Absoluto', 18, null, 6),
      ('natacion', 'Máster', 25, null, 7),
      ('lucha_canaria', 'Benjamín', 8, 9, 1), ('lucha_canaria', 'Alevín', 10, 11, 2), ('lucha_canaria', 'Infantil', 12, 13, 3),
      ('lucha_canaria', 'Cadete', 14, 15, 4), ('lucha_canaria', 'Juvenil', 16, 17, 5), ('lucha_canaria', 'Sénior', 18, null, 6)
    ) as c(sport, name, min_age, max_age, sort)
   where c.sport = p_sport
   order by c.sort;
$$;
-- ---------------------------------------------------------------------
-- 2. Fichas por jugador
-- ---------------------------------------------------------------------
alter table public.game_players
  add column points_1      integer not null default 0 check (points_1 between 0 and 200),
  add column points_2      integer not null default 0 check (points_2 between 0 and 200),
  add column points_3      integer not null default 0 check (points_3 between 0 and 200),
  add column fouls         integer not null default 0 check (fouls between 0 and 6),
  add column tries         integer not null default 0 check (tries between 0 and 50),
  add column conversions   integer not null default 0 check (conversions between 0 and 50),
  add column penalty_goals integer not null default 0 check (penalty_goals between 0 and 50),
  add column drop_goals    integer not null default 0 check (drop_goals between 0 and 50),
  add column agarradas     integer not null default 0 check (agarradas between 0 and 50),
  add column eliminated    integer not null default 0 check (eliminated between 0 and 24);

grant insert (points_1, points_2, points_3, fouls, tries, conversions, penalty_goals, drop_goals, agarradas, eliminated)
  on public.game_players to authenticated;
grant update (points_1, points_2, points_3, fouls, tries, conversions, penalty_goals, drop_goals, agarradas, eliminated)
  on public.game_players to authenticated;

-- ---------------------------------------------------------------------
-- 3. Marcador por periodos (cuartos, sets, partes)
-- ---------------------------------------------------------------------
create table public.game_periods (
  club_id       uuid not null,
  game_id       uuid not null,
  -- 1–4 cuartos y 5+ prórrogas; 1–5 sets; 1–2 partes.
  period        smallint not null check (period between 1 and 10),
  score_for     integer not null check (score_for between 0 and 999),
  score_against integer not null check (score_against between 0 and 999),
  primary key (game_id, period),
  foreign key (club_id, game_id) references public.games (club_id, id) on delete cascade
);

create trigger game_periods_prevent_club_change before update of club_id on public.game_periods
  for each row execute function private.prevent_club_change();

alter table public.game_periods enable row level security;
create policy "game_periods: members read" on public.game_periods
  for select to authenticated
  using (private.has_module(club_id, 'competitions') and private.is_member(club_id));
create policy "game_periods: managers write" on public.game_periods
  for all to authenticated
  using (private.has_module(club_id, 'competitions') and private.has_permission(club_id, 'competitions.manage'))
  with check (private.has_module(club_id, 'competitions') and private.has_permission(club_id, 'competitions.manage'));

revoke all on public.game_periods from public, anon, authenticated;
grant select, delete on public.game_periods to authenticated;
grant insert (club_id, game_id, period, score_for, score_against) on public.game_periods to authenticated;
grant update (score_for, score_against) on public.game_periods to authenticated;
grant all on public.game_periods to service_role;

-- ---------------------------------------------------------------------
-- 4. Sanciones por tarjetas
-- ---------------------------------------------------------------------
-- Cada N amarillas acumuladas en una competición, un partido de sanción.
alter table public.clubs
  add column yellow_card_cycle smallint not null default 5 check (yellow_card_cycle between 2 and 10);
grant update (yellow_card_cycle) on public.clubs to authenticated;

-- ---------------------------------------------------------------------
-- 5. Conmociones
-- ---------------------------------------------------------------------
-- Dato de salud: lo ven quien gestiona la competición y la familia del
-- jugador (o él mismo). Solo lo escribe quien gestiona la competición.
create table public.concussions (
  id                   uuid primary key default gen_random_uuid(),
  club_id              uuid not null references public.clubs (id) on delete cascade,
  player_id            uuid not null,
  game_id              uuid,
  happened_on          date not null,
  -- Día en que dejó de tener síntomas (obligatorio para menores de 19).
  symptoms_cleared_on  date,
  -- Día del alta médica para volver a jugar.
  medical_clearance_on date,
  notes                text check (notes is null or char_length(notes) <= 500),
  created_by           uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (club_id, id),
  foreign key (club_id, player_id) references public.players (club_id, id) on delete cascade,
  foreign key (club_id, game_id) references public.games (club_id, id) on delete set null (game_id),
  check (symptoms_cleared_on is null or symptoms_cleared_on >= happened_on),
  check (medical_clearance_on is null or medical_clearance_on >= happened_on)
);
create index concussions_player_idx on public.concussions (player_id, happened_on desc);
create index concussions_club_idx on public.concussions (club_id, happened_on desc);

create trigger concussions_set_updated_at before update on public.concussions
  for each row execute function private.set_updated_at();
create trigger concussions_prevent_club_change before update of club_id on public.concussions
  for each row execute function private.prevent_club_change();

alter table public.concussions enable row level security;
create policy "concussions: managers and family read" on public.concussions
  for select to authenticated
  using (private.has_module(club_id, 'competitions')
         and (private.has_permission(club_id, 'competitions.manage') or private.is_family_of(player_id)));
create policy "concussions: managers write" on public.concussions
  for all to authenticated
  using (private.has_module(club_id, 'competitions') and private.has_permission(club_id, 'competitions.manage'))
  with check (private.has_module(club_id, 'competitions') and private.has_permission(club_id, 'competitions.manage'));

revoke all on public.concussions from public, anon, authenticated;
grant select, delete on public.concussions to authenticated;
grant insert (id, club_id, player_id, game_id, happened_on, symptoms_cleared_on, medical_clearance_on, notes)
  on public.concussions to authenticated;
grant update (game_id, happened_on, symptoms_cleared_on, medical_clearance_on, notes) on public.concussions to authenticated;
grant all on public.concussions to service_role;

-- Primer día en que puede volver a jugar, o null si todavía no se sabe
-- (falta el alta o, en menores, el día sin síntomas). World Rugby, rugby no
-- profesional: al menos 21 días (el día del golpe es el día 0); menores de 19,
-- además 14 días sin síntomas. Sin fecha de nacimiento se trata como menor.
-- La misma regla está en src/modules/competitions/concussion.ts.
create or replace function private.concussion_return_on(
  p_happened date, p_symptoms_cleared date, p_clearance date, p_birth date)
returns date
language sql
immutable
set search_path = ''
as $$
  select case
    when p_clearance is null then null
    when (p_birth is null or p_happened < (p_birth + interval '19 years')::date) and p_symptoms_cleared is null then null
    else greatest(
      p_happened + 21,
      p_clearance,
      case when p_birth is null or p_happened < (p_birth + interval '19 years')::date then p_symptoms_cleared + 14 end)
  end;
$$;

-- ¿Le impide una conmoción jugar ese día?
create or replace function private.concussion_blocks(p_player uuid, p_on date)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.concussions c
      join public.players p on p.id = c.player_id
     where c.player_id = p_player
       and c.happened_on <= p_on
       and coalesce(private.concussion_return_on(c.happened_on, c.symptoms_cleared_on, c.medical_clearance_on, p.birth_date) > p_on, true)
  );
$$;

create or replace function private.game_players_concussion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date;
begin
  select (g.starts_at at time zone coalesce(c.timezone, 'Europe/Madrid'))::date into v_day
    from public.games g join public.clubs c on c.id = g.club_id
   where g.id = new.game_id;
  if v_day is not null and private.concussion_blocks(new.player_id, v_day) then
    raise exception 'concussion_protocol' using errcode = 'P0001',
      hint = 'El jugador sigue en el protocolo de conmoción.';
  end if;
  return new;
end;
$$;

create trigger game_players_concussion before insert on public.game_players
  for each row execute function private.game_players_concussion();

-- ---------------------------------------------------------------------
-- 6. Marcas: viento, nota D + E y relevos
-- ---------------------------------------------------------------------
alter table public.meet_results
  -- Viento en m/s (velocidad y saltos horizontales). Por encima de +2,0 no es homologable.
  add column wind_ms       numeric(3,1) check (wind_ms is null or wind_ms between -20 and 20),
  -- Gimnasia artística: dificultad, ejecución y penalización, en milésimas.
  add column d_score_milli integer check (d_score_milli is null or d_score_milli between 0 and 30000),
  add column e_score_milli integer check (e_score_milli is null or e_score_milli between 0 and 10000),
  add column penalty_milli integer check (penalty_milli is null or penalty_milli between 0 and 10000),
  add constraint meet_results_wind_only_marks check (wind_ms is null or score_milli is null),
  add constraint meet_results_d_e check (
    (d_score_milli is null and e_score_milli is null and penalty_milli is null)
    or (d_score_milli is not null and e_score_milli is not null
        and score_milli = d_score_milli + e_score_milli - coalesce(penalty_milli, 0)));

grant insert (wind_ms, d_score_milli, e_score_milli, penalty_milli) on public.meet_results to authenticated;
grant update (wind_ms, d_score_milli, e_score_milli, penalty_milli) on public.meet_results to authenticated;

create table public.meet_relays (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null,
  meet_id    uuid not null,
  event      text not null check (event ~ '^[a-z0-9_]{2,40}$'),
  team_name  text not null check (char_length(btrim(team_name)) between 1 and 60),
  time_ms    integer check (time_ms is null or time_ms between 1 and 36000000),
  position   integer check (position is null or position between 1 and 999),
  created_at timestamptz not null default now(),
  unique (club_id, id),
  unique (meet_id, event, team_name),
  foreign key (club_id, meet_id) references public.meets (club_id, id) on delete cascade
);
create index meet_relays_meet_idx on public.meet_relays (meet_id);

create table public.meet_relay_legs (
  club_id   uuid not null,
  relay_id  uuid not null,
  leg       smallint not null check (leg between 1 and 4),
  player_id uuid not null,
  primary key (relay_id, leg),
  unique (relay_id, player_id),
  foreign key (club_id, relay_id) references public.meet_relays (club_id, id) on delete cascade,
  foreign key (club_id, player_id) references public.players (club_id, id) on delete cascade
);
create index meet_relay_legs_player_idx on public.meet_relay_legs (player_id);

create trigger meet_relays_prevent_club_change before update of club_id on public.meet_relays
  for each row execute function private.prevent_club_change();
create trigger meet_relay_legs_prevent_club_change before update of club_id on public.meet_relay_legs
  for each row execute function private.prevent_club_change();

alter table public.meet_relays enable row level security;
alter table public.meet_relay_legs enable row level security;
create policy "meet_relays: members read" on public.meet_relays
  for select to authenticated
  using (private.has_module(club_id, 'competitions') and private.is_member(club_id));
create policy "meet_relays: managers write" on public.meet_relays
  for all to authenticated
  using (private.has_module(club_id, 'competitions') and private.has_permission(club_id, 'competitions.manage'))
  with check (private.has_module(club_id, 'competitions') and private.has_permission(club_id, 'competitions.manage'));
create policy "meet_relay_legs: who can see the player" on public.meet_relay_legs
  for select to authenticated
  using (private.has_module(club_id, 'competitions')
         and (private.has_permission(club_id, 'competitions.manage') or private.can_see_player(club_id, player_id)));
create policy "meet_relay_legs: managers write" on public.meet_relay_legs
  for all to authenticated
  using (private.has_module(club_id, 'competitions') and private.has_permission(club_id, 'competitions.manage'))
  with check (private.has_module(club_id, 'competitions') and private.has_permission(club_id, 'competitions.manage'));

revoke all on public.meet_relays, public.meet_relay_legs from public, anon, authenticated;
grant select, delete on public.meet_relays, public.meet_relay_legs to authenticated;
grant insert (id, club_id, meet_id, event, team_name, time_ms, position) on public.meet_relays to authenticated;
grant update (team_name, time_ms, position) on public.meet_relays to authenticated;
grant insert (club_id, relay_id, leg, player_id) on public.meet_relay_legs to authenticated;
grant all on public.meet_relays, public.meet_relay_legs to service_role;

-- ---------------------------------------------------------------------
-- 7. Mínimas
-- ---------------------------------------------------------------------
create table public.qualifying_standards (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null references public.clubs (id) on delete cascade,
  -- «Campeonato de Canarias», «Nacional de clubes»…
  label       text not null check (char_length(btrim(label)) between 2 and 80),
  event       text not null check (event ~ '^[a-z0-9_]{2,40}$'),
  -- null: vale para todos.
  sex         text check (sex is null or sex in ('female', 'male')),
  category_id uuid,
  pool_length smallint check (pool_length is null or pool_length in (25, 50)),
  time_ms     integer check (time_ms is null or time_ms between 1 and 36000000),
  distance_cm integer check (distance_cm is null or distance_cm between 1 and 100000),
  score_milli integer check (score_milli is null or score_milli between 1 and 99999),
  valid_until date,
  created_at  timestamptz not null default now(),
  unique (club_id, id),
  foreign key (club_id, category_id) references public.categories (club_id, id) on delete cascade,
  check (num_nonnulls(time_ms, distance_cm, score_milli) = 1)
);
create index qualifying_standards_club_idx on public.qualifying_standards (club_id, event);

create trigger qualifying_standards_prevent_club_change before update of club_id on public.qualifying_standards
  for each row execute function private.prevent_club_change();

alter table public.qualifying_standards enable row level security;
create policy "qualifying_standards: members read" on public.qualifying_standards
  for select to authenticated
  using (private.has_module(club_id, 'competitions') and private.is_member(club_id));
create policy "qualifying_standards: managers write" on public.qualifying_standards
  for all to authenticated
  using (private.has_module(club_id, 'competitions') and private.has_permission(club_id, 'competitions.manage'))
  with check (private.has_module(club_id, 'competitions') and private.has_permission(club_id, 'competitions.manage'));

revoke all on public.qualifying_standards from public, anon, authenticated;
grant select, delete on public.qualifying_standards to authenticated;
grant insert (id, club_id, label, event, sex, category_id, pool_length, time_ms, distance_cm, score_milli, valid_until)
  on public.qualifying_standards to authenticated;
grant all on public.qualifying_standards to service_role;

-- ---------------------------------------------------------------------
-- 8. Raqueta: partidos jugados para el ranking
-- ---------------------------------------------------------------------
-- Solo los torneos que el que pregunta puede ver. Cada lado, uno o dos
-- jugadores con su nombre. El ranking se calcula en la app.
create or replace function public.racket_ranking_matches(p_club uuid)
returns table (
  match_id  uuid,
  played_at timestamptz,
  play      text,
  side_a    uuid[],
  side_b    uuid[],
  names_a   text[],
  names_b   text[],
  winner    text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (private.is_member(p_club) and private.has_module(p_club, 'tournaments')) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  return query
  with sides as (
    select m.id, coalesce(m.recorded_at, m.scheduled_at, t.ends_on::timestamptz, t.created_at) as at,
           case when t.format = 'americano' or t.play = 'doubles' then 'doubles' else 'singles' end as play,
           coalesce(m.players_a, array_remove(array[ea.player_id, ea.partner_id], null)) as a,
           coalesce(m.players_b, array_remove(array[eb.player_id, eb.partner_id], null)) as b,
           m.winner
      from public.tournament_matches m
      join public.tournaments t on t.id = m.tournament_id
      left join public.tournament_entries ea on ea.id = m.entry_a
      left join public.tournament_entries eb on eb.id = m.entry_b
     where m.club_id = p_club
       and m.status = 'played'
       and m.winner in ('a', 'b')
       and t.status <> 'cancelled'
       and private.can_see_tournament(p_club, t.id)
  )
  select s.id, s.at, s.play, s.a, s.b,
         array(select btrim(p.first_name || ' ' || coalesce(p.last_name, '')) from unnest(s.a) with ordinality u(pid, n)
                 join public.players p on p.id = u.pid order by u.n),
         array(select btrim(p.first_name || ' ' || coalesce(p.last_name, '')) from unnest(s.b) with ordinality u(pid, n)
                 join public.players p on p.id = u.pid order by u.n),
         s.winner
    from sides s
   where cardinality(s.a) > 0 and cardinality(s.b) > 0
   order by s.at, s.id;
end;
$$;

revoke execute on function public.racket_ranking_matches(uuid) from public, anon;
grant execute on function public.racket_ranking_matches(uuid) to authenticated, service_role;

revoke execute on function private.concussion_return_on(date, date, date, date) from public, anon;
revoke execute on function private.concussion_blocks(uuid, date) from public, anon, authenticated;
revoke execute on function private.game_players_concussion() from public, anon, authenticated;
