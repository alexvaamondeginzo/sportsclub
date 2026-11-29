-- Fase 5: herramientas del entrenador (migración 20261130000100).
begin;
set search_path = public, tap;
select plan(41);
select tests.seed();

insert into public.seasons (id, club_id, name, starts_on, ends_on, is_current)
values ('00000000-0000-0000-0000-00000000dd01', tests.id('club_a'), '2026/27', date '2026-09-01', date '2027-06-30', true);

-- ---------------------------------------------------------------- biblioteca
select ok((select count(*) from public.exercise_templates) >= 80, 'MAGMA brings a base library');
select ok((select count(*) from public.exercise_templates where sport = 'lucha_canaria') >= 6, 'with exercises for each sport');

select tests.login_as('coach_a');
select ok((select count(*) from public.exercise_templates) >= 80, 'any coach reads the base library');
select lives_ok($$
  insert into public.exercises (id, club_id, phase, category, minutes, name, description)
  values ('00000000-0000-0000-0000-00000000dd11', tests.id('club_a'), 'main', 'tactica', 15, 'Salida de balón', 'Desde el portero, 3 contra 2.')
$$, 'a coach adds an exercise to the club library');
select tests.logout();

select tests.login_as('coach_a2');
select is((select count(*)::int from public.exercises), 1, 'every coach of the club sees it');
update public.exercises set name = 'Cambiado' where id = '00000000-0000-0000-0000-00000000dd11';
select tests.logout();
select is((select name from public.exercises where id = '00000000-0000-0000-0000-00000000dd11'), 'Salida de balón', 'only its author or the board changes it');
select tests.login_as('admin_a');
select lives_ok($$ update public.exercises set minutes = 20 where id = '00000000-0000-0000-0000-00000000dd11' $$, 'the board can');
select tests.logout();

select tests.login_as('guardian_a');
select is((select count(*)::int from public.exercises), 0, 'families do not see the library');
select tests.logout();
select tests.login_as('admin_b');
select is((select count(*)::int from public.exercises), 0, 'nor other clubs');
select tests.logout();

-- ---------------------------------------------------------------- plan de sesión
select tests.login_as('coach_a');
select lives_ok($$
  insert into public.session_plan_items (club_id, session_id, position, phase, minutes, name, template_key) values
    (tests.id('club_a'), tests.id('session_a1'), 1, 'warmup', 8, 'Movilidad articular', 'gen_movilidad'),
    (tests.id('club_a'), tests.id('session_a1'), 2, 'main', 20, 'Salida de balón', null)
$$, 'the coach plans their session');
select throws_ok($$
  insert into public.session_plan_items (club_id, session_id, position, phase, minutes, name)
  values (tests.id('club_a'), tests.id('session_a2'), 1, 'main', 10, 'Intruso')
$$, '42501', null, 'but not another coach''s group');
select tests.logout();
select tests.login_as('assistant_a');
select is((select count(*)::int from public.session_plan_items), 2, 'the other coach of the group reads it');
select tests.logout();
select tests.login_as('coach_a2');
select is((select count(*)::int from public.session_plan_items), 0, 'coaches of other groups do not');
select tests.logout();
select tests.login_as('guardian_a');
select is((select count(*)::int from public.session_plan_items), 0, 'nor families');
select tests.logout();

-- ---------------------------------------------------------------- evaluaciones
select ok(private.valid_scores('{"tecnica": 4, "actitud": 5}'), 'scores from 1 to 5');
select ok(not private.valid_scores('{"tecnica": 6}'), 'not 6');
select ok(not private.valid_scores('{"tecnica": 4.5}'), 'not halves');
select ok(not private.valid_scores('{}'), 'at least one criterion');

select tests.login_as('coach_a');
select lives_ok($$
  insert into public.player_evaluations (id, club_id, player_id, season_id, term, scores, comment)
  values ('00000000-0000-0000-0000-00000000dd21', tests.id('club_a'), tests.id('kid_a1'), '00000000-0000-0000-0000-00000000dd01', 1,
          '{"tecnica": 4, "actitud": 5}', 'Muy buen trimestre.')
$$, 'a coach evaluates a player of their group');
select throws_ok($$
  insert into public.player_evaluations (club_id, player_id, season_id, term, scores)
  values (tests.id('club_a'), tests.id('kid_a2'), '00000000-0000-0000-0000-00000000dd01', 1, '{"tecnica": 3}')
$$, '42501', null, 'but not a player they do not coach');
select throws_ok($$
  insert into public.player_evaluations (club_id, player_id, season_id, term, scores)
  values (tests.id('club_a'), tests.id('kid_a1'), '00000000-0000-0000-0000-00000000dd01', 1, '{"tecnica": 3}')
$$, '23505', null, 'one evaluation per term');
select tests.logout();

select tests.login_as('guardian_a');
select is((select count(*)::int from public.player_evaluations), 0, 'families do not see drafts');
select tests.logout();
select tests.login_as('coach_a');
update public.player_evaluations set status = 'published' where id = '00000000-0000-0000-0000-00000000dd21';
select tests.logout();
select isnt((select published_at from public.player_evaluations where id = '00000000-0000-0000-0000-00000000dd21'), null, 'publishing stamps the date');
select tests.login_as('guardian_a');
select is((select comment from public.player_evaluations), 'Muy buen trimestre.', 'families see it once published');
select tests.logout();
select tests.login_as('coach_a2');
select is((select count(*)::int from public.player_evaluations), 0, 'coaches of other groups do not');
select tests.logout();

-- ---------------------------------------------------------------- lesiones
select tests.login_as('coach_a');
select lives_ok($$
  insert into public.injuries (club_id, player_id, kind, body_part, happened_on, expected_return_on)
  values (tests.id('club_a'), tests.id('kid_a1'), 'ligament', 'Tobillo derecho', current_date - 3, current_date + 10)
$$, 'a coach records an injury');
select throws_ok($$
  insert into public.injuries (club_id, player_id, kind, body_part, happened_on)
  values (tests.id('club_a'), tests.id('kid_a2'), 'muscle', 'Isquio', current_date)
$$, '42501', null, 'only for players they coach');
select tests.logout();
select tests.login_as('guardian_a');
select is((select count(*)::int from public.injuries), 1, 'the family sees it');
select throws_ok($$
  insert into public.injuries (club_id, player_id, kind, body_part, happened_on)
  values (tests.id('club_a'), tests.id('kid_a1'), 'muscle', 'Isquio', current_date)
$$, '42501', null, 'but does not write');
select tests.logout();
select tests.login_as('coach_a2');
select is((select count(*)::int from public.injuries), 0, 'other coaches do not see it');
select is((select count(*)::int from public.unavailable_players(tests.id('club_a'))), 1, 'only that the player is unavailable, for call-ups');
select tests.logout();
select tests.login_as('guardian_a');
select throws_ok($$ select * from public.unavailable_players(tests.id('club_a')) $$, '42501', null, 'families cannot list who is injured');
select tests.logout();

-- ---------------------------------------------------------------- directo
select tests.login_as('coach_a');
insert into public.games (id, club_id, group_id, opponent, starts_at)
values ('00000000-0000-0000-0000-00000000dd31', tests.id('club_a'), tests.id('group_a1'), 'CD Rival', now());
select lives_ok($$
  insert into public.game_events (club_id, game_id, minute, kind, side, points, player_id) values
    (tests.id('club_a'), '00000000-0000-0000-0000-00000000dd31', 12, 'score', 'for', 1, tests.id('kid_a1')),
    (tests.id('club_a'), '00000000-0000-0000-0000-00000000dd31', 30, 'score', 'against', 1, null)
$$, 'the coach records goals live');
select throws_ok($$
  insert into public.game_events (club_id, game_id, minute, kind, player_id)
  values (tests.id('club_a'), '00000000-0000-0000-0000-00000000dd31', 40, 'yellow', null)
$$, '23514', null, 'a card needs a player');
select throws_ok($$
  insert into public.game_events (club_id, game_id, minute, kind, side, points, player_id)
  values (tests.id('club_a'), '00000000-0000-0000-0000-00000000dd31', 41, 'score', 'against', 1, tests.id('kid_a1'))
$$, '23514', null, 'goals against are not ours');
select tests.logout();

select tests.login_as('guardian_a');
select is((select count(*)::int from public.game_live('00000000-0000-0000-0000-00000000dd31')), 2, 'the whole club follows the match');
select is((select player from public.game_live('00000000-0000-0000-0000-00000000dd31') where minute = 12), 'Lucía P.', 'with short names');
select throws_ok($$
  insert into public.game_events (club_id, game_id, minute, kind, note)
  values (tests.id('club_a'), '00000000-0000-0000-0000-00000000dd31', 50, 'note', 'Hola')
$$, '42501', null, 'families do not write');
select tests.logout();
select tests.login_as('admin_b');
select throws_ok($$ select * from public.game_live('00000000-0000-0000-0000-00000000dd31') $$, '42501', null, 'other clubs do not see it');
select tests.logout();

-- ---------------------------------------------------------------- pizarra
select tests.login_as('coach_a');
select lives_ok($$
  insert into public.tactic_boards (club_id, name, data)
  values (tests.id('club_a'), 'Saque de esquina', '{"pieces": [{"id": "a1", "team": "us", "label": "9", "x": 50, "y": 20}], "arrows": []}')
$$, 'the coaching staff saves plays');
select tests.logout();
select tests.login_as('guardian_a');
select is((select count(*)::int from public.tactic_boards), 0, 'families do not see the board');
select tests.logout();

select * from finish();
rollback;
