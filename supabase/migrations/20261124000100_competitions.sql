-- =====================================================================
-- R5 · Competición (módulo "competitions")
--
--   Deportes de equipo → «Partidos»: rival, fecha, lugar, convocatoria,
--   titulares, resultado y estadísticas de cada jugador (minutos, goles
--   o puntos, asistencias, tarjetas). La app saca de aquí las gráficas.
--
--   Natación, atletismo y gimnasia → «Competiciones»: cada competición
--   lleva las marcas de sus deportistas por prueba (tiempo o distancia).
--   Las marcas personales se calculan a partir de ellas.
--
--   Todo el club ve el calendario y los resultados; las filas de cada
--   jugador (convocatoria, estadísticas, marcas) solo las ve quien puede
--   ver a ese jugador: dirección, sus entrenadores y su familia.
--   Escribe quien tiene «competitions.manage» (administración y
--   entrenadores por defecto).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Módulo y permiso
-- ---------------------------------------------------------------------
insert into public.modules (key, name, description, is_available, sort) values
  ('competitions', 'Competición', 'Partidos con convocatoria y estadísticas; competiciones con marcas', true, 65)
on conflict (key) do update set name = excluded.name, description = excluded.description, is_available = true;

-- Va incluido en el plan, también para los clubes que ya lo tienen.
insert into public.plan_modules (plan_key, module_key) values ('base', 'competitions') on conflict do nothing;
insert into public.club_modules (club_id, module_key, enabled, source)
select s.club_id, 'competitions', true, 'plan'
  from public.club_subscriptions s
 where s.plan_key = 'base'
on conflict (club_id, module_key) do nothing;

insert into public.permissions (key, description, assignable) values
  ('competitions.manage', 'Crear partidos y competiciones, convocar y apuntar resultados y marcas', true)
on conflict (key) do nothing;
insert into public.role_permissions (role_key, permission_key) values
  ('admin', 'competitions.manage'), ('coach', 'competitions.manage')
on conflict do nothing;
insert into public.club_role_permissions (club_id, role_key, permission_key)
select c.id, 'coach', 'competitions.manage' from public.clubs c
on conflict do nothing;

-- ---------------------------------------------------------------------
-- 2. Partidos
-- ---------------------------------------------------------------------
create type public.game_status as enum ('scheduled', 'played', 'cancelled');

create table public.games (
  id            uuid primary key default gen_random_uuid(),
  club_id       uuid not null references public.clubs (id) on delete cascade,
  group_id      uuid,
  opponent      text not null check (char_length(btrim(opponent)) between 2 and 120),
  is_home       boolean not null default true,
  starts_at     timestamptz not null,
  place         text check (place is null or char_length(place) <= 160),
  competition   text check (competition is null or char_length(competition) <= 120),
  status        public.game_status not null default 'scheduled',
  score_for     integer check (score_for is null or score_for between 0 and 999),
  score_against integer check (score_against is null or score_against between 0 and 999),
  notes         text check (notes is null or char_length(notes) <= 2000),
  created_by    uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (club_id, id),
  foreign key (club_id, group_id) references public.groups (club_id, id) on delete set null (group_id),
  -- Un partido jugado tiene resultado.
  check (status <> 'played' or (score_for is not null and score_against is not null))
);
create index games_club_idx on public.games (club_id, starts_at desc);
create index games_group_idx on public.games (group_id, starts_at desc) where group_id is not null;

create trigger games_set_updated_at before update on public.games
  for each row execute function private.set_updated_at();
create trigger games_prevent_club_change before update of club_id on public.games
  for each row execute function private.prevent_club_change();

-- Una fila por jugador convocado.
create table public.game_players (
  club_id      uuid not null,
  game_id      uuid not null,
  player_id    uuid not null,
  starter      boolean not null default false,
  minutes      integer check (minutes is null or minutes between 0 and 300),
  goals        integer not null default 0 check (goals between 0 and 200),
  assists      integer not null default 0 check (assists between 0 and 200),
  yellow_cards integer not null default 0 check (yellow_cards between 0 and 2),
  red_cards    integer not null default 0 check (red_cards between 0 and 1),
  primary key (game_id, player_id),
  foreign key (club_id, game_id) references public.games (club_id, id) on delete cascade,
  foreign key (club_id, player_id) references public.players (club_id, id) on delete cascade
);
create index game_players_player_idx on public.game_players (player_id);

create trigger game_players_prevent_club_change before update of club_id on public.game_players
  for each row execute function private.prevent_club_change();

-- ---------------------------------------------------------------------
-- 3. Competiciones y marcas
-- ---------------------------------------------------------------------
create table public.meets (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null references public.clubs (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 2 and 120),
  held_on     date not null,
  place       text check (place is null or char_length(place) <= 160),
  -- Natación: piscina de 25 o 50 m (las marcas no se comparan entre ellas).
  pool_length smallint check (pool_length is null or pool_length in (25, 50)),
  notes       text check (notes is null or char_length(notes) <= 2000),
  created_by  uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (club_id, id)
);
create index meets_club_idx on public.meets (club_id, held_on desc);

create trigger meets_set_updated_at before update on public.meets
  for each row execute function private.set_updated_at();
create trigger meets_prevent_club_change before update of club_id on public.meets
  for each row execute function private.prevent_club_change();

create table public.meet_results (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null,
  meet_id     uuid not null,
  player_id   uuid not null,
  -- Clave de la prueba («100_libre», «salto_longitud»…), ver src/modules/competitions/events.ts.
  event       text not null check (event ~ '^[a-z0-9_]{2,40}$'),
  -- Exactamente una: tiempo (centésimas guardadas en ms) o distancia/altura (cm).
  time_ms     integer check (time_ms is null or time_ms between 1 and 36000000),
  distance_cm integer check (distance_cm is null or distance_cm between 1 and 100000),
  position    integer check (position is null or position between 1 and 999),
  created_at  timestamptz not null default now(),
  unique (club_id, id),
  unique (meet_id, player_id, event),
  foreign key (club_id, meet_id) references public.meets (club_id, id) on delete cascade,
  foreign key (club_id, player_id) references public.players (club_id, id) on delete cascade,
  check (num_nonnulls(time_ms, distance_cm) = 1)
);
create index meet_results_player_idx on public.meet_results (player_id, event);

create trigger meet_results_prevent_club_change before update of club_id on public.meet_results
  for each row execute function private.prevent_club_change();

-- ---------------------------------------------------------------------
-- 4. Quién ve y quién escribe
-- ---------------------------------------------------------------------
alter table public.games        enable row level security;
alter table public.game_players enable row level security;
alter table public.meets        enable row level security;
alter table public.meet_results enable row level security;

create policy "games: members read" on public.games
  for select to authenticated
  using (private.has_module(club_id, 'competitions') and private.is_member(club_id));
create policy "games: managers write" on public.games
  for all to authenticated
  using (private.has_module(club_id, 'competitions') and private.has_permission(club_id, 'competitions.manage'))
  with check (private.has_module(club_id, 'competitions') and private.has_permission(club_id, 'competitions.manage'));

create policy "game_players: who can see the player" on public.game_players
  for select to authenticated
  using (private.has_module(club_id, 'competitions')
         and (private.has_permission(club_id, 'competitions.manage') or private.can_see_player(club_id, player_id)));
create policy "game_players: managers write" on public.game_players
  for all to authenticated
  using (private.has_module(club_id, 'competitions') and private.has_permission(club_id, 'competitions.manage'))
  with check (private.has_module(club_id, 'competitions') and private.has_permission(club_id, 'competitions.manage'));

create policy "meets: members read" on public.meets
  for select to authenticated
  using (private.has_module(club_id, 'competitions') and private.is_member(club_id));
create policy "meets: managers write" on public.meets
  for all to authenticated
  using (private.has_module(club_id, 'competitions') and private.has_permission(club_id, 'competitions.manage'))
  with check (private.has_module(club_id, 'competitions') and private.has_permission(club_id, 'competitions.manage'));

create policy "meet_results: who can see the player" on public.meet_results
  for select to authenticated
  using (private.has_module(club_id, 'competitions')
         and (private.has_permission(club_id, 'competitions.manage') or private.can_see_player(club_id, player_id)));
create policy "meet_results: managers write" on public.meet_results
  for all to authenticated
  using (private.has_module(club_id, 'competitions') and private.has_permission(club_id, 'competitions.manage'))
  with check (private.has_module(club_id, 'competitions') and private.has_permission(club_id, 'competitions.manage'));

revoke all on public.games, public.game_players, public.meets, public.meet_results from anon, authenticated;
grant select, delete on public.games, public.game_players, public.meets, public.meet_results to authenticated;
grant insert (id, club_id, group_id, opponent, is_home, starts_at, place, competition, status, score_for, score_against, notes)
  on public.games to authenticated;
grant update (group_id, opponent, is_home, starts_at, place, competition, status, score_for, score_against, notes)
  on public.games to authenticated;
grant insert (club_id, game_id, player_id, starter, minutes, goals, assists, yellow_cards, red_cards)
  on public.game_players to authenticated;
grant update (starter, minutes, goals, assists, yellow_cards, red_cards)
  on public.game_players to authenticated;
grant insert (id, club_id, name, held_on, place, pool_length, notes) on public.meets to authenticated;
grant update (name, held_on, place, pool_length, notes) on public.meets to authenticated;
grant insert (club_id, meet_id, player_id, event, time_ms, distance_cm, position) on public.meet_results to authenticated;
grant update (time_ms, distance_cm, position) on public.meet_results to authenticated;
grant all on public.games, public.game_players, public.meets, public.meet_results to service_role;
