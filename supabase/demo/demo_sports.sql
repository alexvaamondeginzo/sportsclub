-- =====================================================================
-- Demo de la fase 4 (deportes). Se ejecuta a mano DESPUÉS de
-- demo_clubs.sql y se puede repetir: solo rellena lo que falta.
--
--   * Baloncesto: marcador por cuartos y puntos de 1, 2 y 3 y faltas.
--   * Voleibol: los sets de cada partido.
--   * Rugby: marcador por partes, ensayos y dos conmociones (una abierta).
--   * Fútbol y fútbol sala: una roja directa (las sanciones salen solas).
--   * Lucha canaria (demo-lucha-canaria): agarradas y luchadores tumbados.
--   * Atletismo: viento en longitud, mínimas y un relevo 4 × 60 m.
--   * Natación: mínimas y un relevo 4 × 50 libre.
--   * Gimnasia: notas D + E y mínimas.
--   * Raqueta: el ranking sale solo de las ligas que ya hay.
-- =====================================================================

begin;

-- A stable pseudo-random number from two ids (same result every run).
create or replace function pg_temp.h(a uuid, b uuid, m int) returns int
language sql immutable as $$ select abs(hashtext(a::text || b::text)) % m $$;

-- ---------------------------------------------------------------- baloncesto
insert into public.game_periods (club_id, game_id, period, score_for, score_against)
select g.club_id, g.id, q.n,
       case when q.n < 4 then round(g.score_for * q.wf)::int else g.score_for - round(g.score_for * 0.27)::int - round(g.score_for * 0.24)::int - round(g.score_for * 0.26)::int end,
       case when q.n < 4 then round(g.score_against * q.wa)::int else g.score_against - round(g.score_against * 0.25)::int - round(g.score_against * 0.26)::int - round(g.score_against * 0.23)::int end
  from public.games g
  join public.clubs c on c.id = g.club_id and c.slug = 'demo-baloncesto'
 cross join (values (1, 0.27, 0.25), (2, 0.24, 0.26), (3, 0.26, 0.23), (4, 0, 0)) as q(n, wf, wa)
 where g.status = 'played'
   and not exists (select 1 from public.game_periods p where p.game_id = g.id);

update public.game_players gp
   set points_3 = gp.goals / 6,
       points_2 = (gp.goals - 3 * (gp.goals / 6)) / 2,
       points_1 = gp.goals - 3 * (gp.goals / 6) - 2 * ((gp.goals - 3 * (gp.goals / 6)) / 2),
       fouls = pg_temp.h(gp.game_id, gp.player_id, 6)
  from public.clubs c
 where c.id = gp.club_id and c.slug = 'demo-baloncesto'
   and gp.goals > 0 and gp.points_1 + gp.points_2 + gp.points_3 = 0;

-- ---------------------------------------------------------------- voleibol
insert into public.game_periods (club_id, game_id, period, score_for, score_against)
select g.club_id, g.id, s.n,
       case when s.won then (case when s.n = 5 then 15 else 25 end) else (case when s.n = 5 then 8 + pg_temp.h(g.id, g.club_id, 6) else 16 + pg_temp.h(g.id, g.club_id, 7) end) end,
       case when s.won then (case when s.n = 5 then 8 + pg_temp.h(g.id, g.club_id, 6) else 16 + pg_temp.h(g.id, g.club_id, 7) end) else (case when s.n = 5 then 15 else 25 end) end
  from public.games g
  join public.clubs c on c.id = g.club_id and c.slug = 'demo-voleibol'
 cross join lateral (
   select n, case when g.score_for > g.score_against then n > g.score_against else n <= g.score_for end as won
     from generate_series(1, g.score_for + g.score_against) n
 ) s
 where g.status = 'played' and g.score_for + g.score_against between 3 and 5
   and not exists (select 1 from public.game_periods p where p.game_id = g.id);

-- ---------------------------------------------------------------- rugby
insert into public.game_periods (club_id, game_id, period, score_for, score_against)
select g.club_id, g.id, h.n,
       case h.n when 1 then round(g.score_for * 0.45)::int else g.score_for - round(g.score_for * 0.45)::int end,
       case h.n when 1 then round(g.score_against * 0.55)::int else g.score_against - round(g.score_against * 0.55)::int end
  from public.games g
  join public.clubs c on c.id = g.club_id and c.slug = 'demo-rugby'
 cross join (values (1), (2)) as h(n)
 where g.status = 'played'
   and not exists (select 1 from public.game_periods p where p.game_id = g.id);

update public.game_players gp
   set tries = gp.goals / 5,
       conversions = case when pg_temp.h(gp.game_id, gp.player_id, 4) = 0 then 1 else 0 end
  from public.clubs c
 where c.id = gp.club_id and c.slug = 'demo-rugby'
   and gp.goals > 0 and gp.tries = 0;
-- Points of each player = 5 × tries + 2 × conversions.
update public.game_players gp
   set goals = 5 * gp.tries + 2 * gp.conversions + 3 * gp.penalty_goals + 3 * gp.drop_goals
  from public.clubs c
 where c.id = gp.club_id and c.slug = 'demo-rugby' and gp.tries + gp.conversions > 0;

-- Two concussions: one already over (with every date filled in) and one still open.
insert into public.concussions (club_id, player_id, game_id, happened_on, symptoms_cleared_on, medical_clearance_on, notes)
select x.club_id, x.player_id, x.game_id, x.d, x.s, x.m, x.notes
  from (
    select gp.club_id, gp.player_id, gp.game_id, g.starts_at::date as d,
           g.starts_at::date + 4 as s, g.starts_at::date + 25 as m,
           'Golpe en un placaje. Revisado por el médico del club (demo).' as notes,
           row_number() over (order by g.starts_at, gp.player_id) as rn
      from public.game_players gp
      join public.games g on g.id = gp.game_id and g.status = 'played'
      join public.clubs c on c.id = gp.club_id and c.slug = 'demo-rugby'
     where g.starts_at < now() - interval '35 days'
  ) x
 where x.rn = 1
   and not exists (select 1 from public.concussions k join public.clubs c on c.id = k.club_id and c.slug = 'demo-rugby');

insert into public.concussions (club_id, player_id, game_id, happened_on, notes)
select x.club_id, x.player_id, x.game_id, x.d, 'Mareo después de un choque en la melé. Pendiente del alta (demo).'
  from (
    select gp.club_id, gp.player_id, gp.game_id, g.starts_at::date as d,
           row_number() over (order by g.starts_at desc, gp.player_id) as rn
      from public.game_players gp
      join public.games g on g.id = gp.game_id and g.status = 'played'
      join public.clubs c on c.id = gp.club_id and c.slug = 'demo-rugby'
     where not exists (select 1 from public.game_players n
                         join public.games ng on ng.id = n.game_id and ng.status = 'scheduled'
                        where n.player_id = gp.player_id)
  ) x
 where x.rn = 1
   and (select count(*) from public.concussions k join public.clubs c on c.id = k.club_id and c.slug = 'demo-rugby') = 1;

-- ---------------------------------------------------------------- fútbol y fútbol sala
-- A direct red card in each club, so the suspensions page has something to show.
update public.game_players gp
   set red_cards = 1
  from (
    select distinct on (c.id) gp2.game_id, gp2.player_id
      from public.game_players gp2
      join public.games g on g.id = gp2.game_id and g.status = 'played'
      join public.clubs c on c.id = gp2.club_id and c.slug in ('demo-futbol', 'demo-futbol-sala')
     where not exists (select 1 from public.game_players r where r.club_id = c.id and r.red_cards > 0)
     order by c.id, g.starts_at desc, gp2.player_id
  ) x
 where gp.game_id = x.game_id and gp.player_id = x.player_id;

-- ---------------------------------------------------------------- lucha canaria
update public.game_players gp
   set agarradas = pg_temp.h(gp.game_id, gp.player_id, 3),
       eliminated = case when pg_temp.h(gp.game_id, gp.player_id, 3) > 0 then pg_temp.h(gp.player_id, gp.game_id, 3) else 0 end,
       minutes = null
  from public.games g, public.clubs c
 where g.id = gp.game_id and g.status = 'played'
   and c.id = gp.club_id and c.slug = 'demo-lucha-canaria'
   and gp.agarradas + gp.eliminated = 0;

-- ---------------------------------------------------------------- atletismo, natación y gimnasia
-- Wind in the long jump (some over +2,0: not homologable).
update public.meet_results r
   set wind_ms = ((pg_temp.h(r.id, r.player_id, 35) - 10) / 10.0)::numeric(3,1)
  from public.clubs c
 where c.id = r.club_id and c.slug = 'demo-atletismo'
   and r.event = 'longitud' and r.wind_ms is null;

-- Gymnastics: D + E for the apparatus (the final score stays the same).
update public.meet_results r
   set e_score_milli = least(9200, r.score_milli - 1000) - pg_temp.h(r.id, r.player_id, 900),
       d_score_milli = r.score_milli - (least(9200, r.score_milli - 1000) - pg_temp.h(r.id, r.player_id, 900)),
       penalty_milli = 0
  from public.clubs c
 where c.id = r.club_id and c.slug = 'demo-gimnasia'
   and r.event in ('suelo', 'salto', 'barra_equilibrio', 'asimetricas')
   and r.d_score_milli is null and r.score_milli > 2000;

-- Qualifying standards set by each club.
insert into public.qualifying_standards (club_id, label, event, sex, pool_length, time_ms, distance_cm, score_milli, valid_until)
select c.id, s.label, s.event, s.sex, s.pool, s.t, s.d, s.sc, date '2027-06-30'
  from public.clubs c
  join (values
    ('demo-atletismo', 'Campeonato de Canarias', '60m', null::text, null::smallint, 9500, null::int, null::int),
    ('demo-atletismo', 'Campeonato de Canarias', 'longitud', null, null, null, 380, null),
    ('demo-atletismo', 'Campeonato de España', '60m', null, null, 8900, null, null),
    ('demo-natacion', 'Campeonato de Canarias', '50_libre', null, 25, 37000, null, null),
    ('demo-natacion', 'Campeonato de Canarias', '100_libre', null, 25, 82000, null, null),
    ('demo-gimnasia', 'Fase autonómica', 'suelo', null, null, null, null, 11500),
    ('demo-gimnasia', 'Fase autonómica', 'salto', null, null, null, null, 11800)
  ) as s(slug, label, event, sex, pool, t, d, sc) on s.slug = c.slug
 where not exists (select 1 from public.qualifying_standards q where q.club_id = c.id);

-- One relay in the last competition already held.
with m as (
  select distinct on (c.id) c.id as club_id, c.slug, mt.id as meet_id
    from public.clubs c
    join public.meets mt on mt.club_id = c.id and mt.held_on < current_date
   where c.slug in ('demo-atletismo', 'demo-natacion')
   order by c.id, mt.held_on desc
), r as (
  insert into public.meet_relays (club_id, meet_id, event, team_name, time_ms, position)
  select m.club_id, m.meet_id,
         case m.slug when 'demo-atletismo' then '4x60m' else '4x50_libre' end, 'Equipo A',
         case m.slug when 'demo-atletismo' then 36840 else 141250 end, 2
    from m
   where not exists (select 1 from public.meet_relays x where x.club_id = m.club_id)
  returning id, club_id, meet_id
)
insert into public.meet_relay_legs (club_id, relay_id, leg, player_id)
select r.club_id, r.id, p.rn, p.player_id
  from r
  cross join lateral (
    select x.player_id, row_number() over (order by x.player_id) as rn
      from (select distinct mr.player_id from public.meet_results mr where mr.meet_id = r.meet_id) x
     limit 4
  ) p;

commit;

select c.slug,
       (select count(*) from public.game_periods p where p.club_id = c.id) as periodos,
       (select count(*) from public.concussions k where k.club_id = c.id) as conmociones,
       (select count(*) from public.qualifying_standards q where q.club_id = c.id) as minimas,
       (select count(*) from public.meet_relays r where r.club_id = c.id) as relevos
  from public.clubs c
 where c.slug like 'demo-%'
 order by c.slug;
