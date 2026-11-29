-- =====================================================================
-- Demo de la fase 5 (entrenador). Se ejecuta a mano DESPUÉS de
-- demo_clubs.sql y se puede repetir: solo rellena lo que falta.
--
--   * Biblioteca: dos ejercicios propios en cada club demo.
--   * Plan de sesión en las sesiones de esta semana y la anterior.
--   * Evaluaciones del 1.er trimestre: publicadas para la mitad de cada
--     grupo (las familias las ven en «Seguimiento») y en borrador el resto.
--   * Lesiones: una abierta y una ya curada en cada club.
--   * Partido en directo: el último partido jugado de fútbol y de fútbol
--     sala, con su minuto a minuto (goles y tarjetas).
--   * Pizarra: una jugada guardada en cada club de equipo.
-- =====================================================================

begin;

create or replace function pg_temp.h(a uuid, b uuid, m int) returns int
language sql immutable as $$ select abs(hashtext(a::text || b::text)) % m $$;

-- ---------------------------------------------------------------- biblioteca del club
insert into public.exercises (club_id, phase, category, minutes, name, description, material, created_by)
select c.id, x.phase, x.category, x.minutes, x.name, x.description, x.material,
       (select m.user_id from public.club_members m where m.club_id = c.id and m.role = 'coach' limit 1)
  from public.clubs c
 cross join (values
   ('warmup', 'juego', 10, 'Calentamiento del club: el reloj', 'Por parejas, cada uno a un lado del reloj dibujado con conos; al silbato corren a la hora que dice el entrenador.', 'Conos'),
   ('main', 'tactica', 15, 'Juego de la semana', 'El ejercicio que el cuerpo técnico ha elegido para trabajar el objetivo de la semana (demo).', null)
 ) as x(phase, category, minutes, name, description, material)
 where c.slug like 'demo-%'
   and not exists (select 1 from public.exercises e where e.club_id = c.id);

-- ---------------------------------------------------------------- plan de sesión
-- Four parts from the base library: a general warm-up, two of the sport and stretching.
insert into public.session_plan_items (club_id, session_id, position, phase, minutes, name, description, template_key)
select s.club_id, s.id, x.position, t.phase, t.minutes, t.name, t.description, t.key
  from public.training_sessions s
  join public.clubs c on c.id = s.club_id and c.slug like 'demo-%'
 cross join lateral (
   select 1 as position, 'gen_movilidad'::text as key
   union all
   select 1 + row_number() over (), k.key from (
     select t2.key from public.exercise_templates t2
      where t2.sport = c.sport and t2.phase = 'main'
      order by abs(hashtext(t2.key || s.id::text)) limit 2
   ) k
   union all
   select 4, 'gen_estiramientos'
 ) x
  join public.exercise_templates t on t.key = x.key
 where s.status <> 'cancelled'
   and s.starts_at between date_trunc('week', now()) - interval '7 days' and date_trunc('week', now()) + interval '7 days'
   and not exists (select 1 from public.session_plan_items p where p.session_id = s.id);

-- ---------------------------------------------------------------- evaluaciones
insert into public.player_evaluations (club_id, player_id, season_id, term, scores, comment, status, author_id)
select gp.club_id, gp.player_id, se.id, 1,
       (select jsonb_object_agg(k, 2 + pg_temp.h(gp.player_id, md5(k)::uuid, 4))
          from unnest(case
            when c.sport = 'lucha_canaria' then array['tecnica', 'fuerza', 'tactica', 'actitud', 'respeto']
            when c.sport in ('atletismo', 'gimnasia', 'natacion') then array['tecnica', 'fisico', 'constancia', 'actitud', 'progresion']
            when c.sport in ('badminton', 'padel', 'tenis') then array['tecnica', 'tactica', 'fisico', 'actitud', 'competicion']
            else array['tecnica', 'tactica', 'fisico', 'actitud', 'equipo'] end) k),
       (array['Muy buen trimestre: constante en los entrenos y con ganas de aprender.',
              'Ha mejorado mucho en técnica. Ahora toca trabajar la concentración en los partidos.',
              'Buena actitud con los compañeros. Le falta algo de regularidad en la asistencia.'])[1 + pg_temp.h(gp.player_id, se.id, 3)],
       case when pg_temp.h(gp.player_id, se.id, 2) = 0 or p.first_name in ('Daniel', 'Marta') then 'published' else 'draft' end,
       (select m.user_id from public.club_members m where m.club_id = gp.club_id and m.role = 'coach' limit 1)
  from public.group_players gp
  join public.players p on p.id = gp.player_id and p.status in ('active', 'trial')
  join public.clubs c on c.id = gp.club_id and c.slug like 'demo-%'
  join public.seasons se on se.club_id = c.id and se.is_current
 where not exists (select 1 from public.player_evaluations e where e.player_id = gp.player_id and e.season_id = se.id and e.term = 1)
on conflict (player_id, season_id, term) do nothing;

-- ---------------------------------------------------------------- lesiones
insert into public.injuries (club_id, player_id, kind, body_part, happened_on, expected_return_on, returned_on, notes, created_by)
select x.club_id, x.player_id, x.kind, x.body_part, x.happened, x.expected, x.returned, x.notes,
       (select m.user_id from public.club_members m where m.club_id = x.club_id and m.role = 'coach' limit 1)
  from (
    select p.club_id, p.id as player_id,
           row_number() over (partition by p.club_id order by p.first_name, p.last_name) as rn
      from public.players p
      join public.clubs c on c.id = p.club_id and c.slug like 'demo-%'
     where p.status = 'active' and p.first_name not in ('Daniel', 'Marta')
  ) pl
  join lateral (values
    (2::bigint, 'ligament', 'Tobillo derecho', current_date - 6, current_date + 10, null::date, 'Esguince en el entreno. Reposo y fisio (demo).'),
    (5::bigint, 'muscle', 'Isquiotibial izquierdo', current_date - 45, current_date - 25, current_date - 24, 'Sobrecarga. Ya entrena con normalidad (demo).')
  ) as v(rn, kind, body_part, happened, expected, returned, notes) on v.rn = pl.rn
  cross join lateral (select pl.club_id, pl.player_id, v.kind, v.body_part, v.happened, v.expected, v.returned, v.notes) x
 where not exists (select 1 from public.injuries i where i.club_id = pl.club_id);

-- ---------------------------------------------------------------- partido en directo
-- The last played match of football and futsal, told minute by minute.
with g as (
  select distinct on (c.id) ga.id, ga.club_id, ga.starts_at, ga.score_for, ga.score_against
    from public.games ga
    join public.clubs c on c.id = ga.club_id and c.slug in ('demo-futbol', 'demo-futbol-sala')
   where ga.status = 'played' and ga.live_started_at is null
     and not exists (select 1 from public.game_events e where e.club_id = c.id)
   order by c.id, ga.starts_at desc
), scorers as (
  select g.id as game_id, gp.player_id, row_number() over (partition by g.id order by gp.starter desc, gp.player_id) as rn
    from g join public.game_players gp on gp.game_id = g.id
), ev as (
  -- Our goals, spread through the match, by the first players of the call-up in turn.
  select g.club_id, g.id as game_id, (8 + n * 71 / greatest(g.score_for, 1)) % 90 as minute, 'score' as kind, 'for' as side, 1 as points,
         (select s.player_id from scorers s where s.game_id = g.id and s.rn = 1 + (n - 1) % 3) as player_id
    from g, generate_series(1, g.score_for) n
  union all
  select g.club_id, g.id, (15 + n * 63 / greatest(g.score_against, 1)) % 90, 'score', 'against', 1, null
    from g, generate_series(1, g.score_against) n
  union all
  select g.club_id, g.id, 34, 'yellow', null, null, (select s.player_id from scorers s where s.game_id = g.id and s.rn = 4)
    from g
), ins as (
  insert into public.game_events (club_id, game_id, minute, kind, side, points, player_id)
  select club_id, game_id, minute, kind, side, points, player_id from ev
   where kind <> 'yellow' or player_id is not null
  returning game_id
)
update public.games ga
   set live_started_at = ga.starts_at, live_ended_at = ga.starts_at + interval '95 minutes'
  from g
 where ga.id = g.id;

-- The sheet of those matches matches the minute by minute.
update public.game_players gp
   set goals = (select count(*) from public.game_events e where e.game_id = gp.game_id and e.player_id = gp.player_id and e.kind = 'score'),
       yellow_cards = least(2, (select count(*) from public.game_events e where e.game_id = gp.game_id and e.player_id = gp.player_id and e.kind = 'yellow'))
  from public.games ga, public.clubs c
 where ga.id = gp.game_id and ga.live_ended_at is not null
   and c.id = ga.club_id and c.slug in ('demo-futbol', 'demo-futbol-sala');

-- ---------------------------------------------------------------- pizarra
insert into public.tactic_boards (club_id, name, data, created_by)
select c.id, 'Salida de balón (demo)',
       jsonb_build_object(
         'pieces', jsonb_build_array(
           jsonb_build_object('id', 'u1', 'team', 'us', 'label', '1', 'x', 8, 'y', 50),
           jsonb_build_object('id', 'u2', 'team', 'us', 'label', '2', 'x', 22, 'y', 25),
           jsonb_build_object('id', 'u3', 'team', 'us', 'label', '3', 'x', 22, 'y', 75),
           jsonb_build_object('id', 'u4', 'team', 'us', 'label', '4', 'x', 40, 'y', 50),
           jsonb_build_object('id', 'u5', 'team', 'us', 'label', '5', 'x', 60, 'y', 30),
           jsonb_build_object('id', 't1', 'team', 'them', 'label', '1', 'x', 45, 'y', 35),
           jsonb_build_object('id', 't2', 'team', 'them', 'label', '2', 'x', 45, 'y', 65),
           jsonb_build_object('id', 'b1', 'team', 'ball', 'label', '', 'x', 11, 'y', 50)),
         'arrows', jsonb_build_array(
           jsonb_build_object('x1', 10, 'y1', 50, 'x2', 21, 'y2', 28, 'dashed', true),
           jsonb_build_object('x1', 23, 'y1', 28, 'x2', 38, 'y2', 47, 'dashed', true),
           jsonb_build_object('x1', 60, 'y1', 32, 'x2', 78, 'y2', 22))),
       (select m.user_id from public.club_members m where m.club_id = c.id and m.role = 'coach' limit 1)
  from public.clubs c
 where c.slug like 'demo-%' and c.sport in ('futbol', 'futbol_sala', 'baloncesto', 'voleibol', 'rugby')
   and not exists (select 1 from public.tactic_boards b where b.club_id = c.id);

commit;

select c.slug,
       (select count(*) from public.exercises e where e.club_id = c.id) as ejercicios,
       (select count(*) from public.session_plan_items p where p.club_id = c.id) as plan,
       (select count(*) filter (where status = 'published') || '/' || count(*) from public.player_evaluations e where e.club_id = c.id) as evaluaciones,
       (select count(*) from public.injuries i where i.club_id = c.id) as lesiones,
       (select count(*) from public.game_events e where e.club_id = c.id) as directo,
       (select count(*) from public.tactic_boards b where b.club_id = c.id) as pizarra
  from public.clubs c
 where c.slug like 'demo-%'
 order by c.slug;
