-- R5: partidos con convocatoria y estadísticas; competiciones con marcas (migración 20261124000100).
begin;
set search_path = public, tap;
select plan(24);
select tests.seed();

select ok(exists (select 1 from public.club_modules where club_id = tests.id('club_a') and module_key = 'competitions' and enabled),
          'every club on the plan gets the module');
select ok(exists (select 1 from public.club_role_permissions
                   where club_id = tests.id('club_a') and role_key = 'coach' and permission_key = 'competitions.manage'),
          'coaches can manage it by default');
select is((select monthly_price_cents from public.plans where key = 'base'), null::integer, 'no price shown while it is decided');

-- ---------------------------------------------------------------- partidos
select tests.login_as('coach_a');
select lives_ok($$
  insert into public.games (id, club_id, group_id, opponent, starts_at, competition)
  values ('00000000-0000-0000-0000-00000000aa01', tests.id('club_a'), tests.id('group_a1'), 'CD Rival', now() + interval '3 days', 'Liga')
$$, 'a coach creates a match');
select lives_ok($$
  insert into public.game_players (club_id, game_id, player_id, starter)
  values (tests.id('club_a'), '00000000-0000-0000-0000-00000000aa01', tests.id('kid_a1'), true),
         (tests.id('club_a'), '00000000-0000-0000-0000-00000000aa01', tests.id('adult_a'), false)
$$, 'and calls players up');
select throws_ok($$
  update public.games set status = 'played' where id = '00000000-0000-0000-0000-00000000aa01'
$$, '23514', null, 'a played match needs a score');
select lives_ok($$
  update public.games set status = 'played', score_for = 3, score_against = 1 where id = '00000000-0000-0000-0000-00000000aa01'
$$, 'the result is saved');
select lives_ok($$
  update public.game_players set minutes = 60, goals = 2, assists = 1
   where game_id = '00000000-0000-0000-0000-00000000aa01' and player_id = tests.id('kid_a1')
$$, 'and each player''s stats');
select throws_ok($$
  insert into public.game_players (club_id, game_id, player_id)
  values (tests.id('club_a'), '00000000-0000-0000-0000-00000000aa01', tests.id('kid_b1'))
$$, '23503', null, 'a player from another club cannot be called up');
select tests.logout();

select tests.login_as('guardian_a');
select is((select count(*) from public.games where club_id = tests.id('club_a')), 1::bigint, 'families see the fixture and result');
select is((select count(*) from public.game_players), 1::bigint, 'but only their own child''s row');
select is((select goals from public.game_players where player_id = tests.id('kid_a1')), 2, 'with their stats');
update public.games set score_for = 9 where id = '00000000-0000-0000-0000-00000000aa01';
select is((select score_for from public.games where id = '00000000-0000-0000-0000-00000000aa01'), 3,
  'families cannot change a result');
select throws_ok($$
  insert into public.game_players (club_id, game_id, player_id)
  values (tests.id('club_a'), '00000000-0000-0000-0000-00000000aa01', tests.id('kid_a2'))
$$, '42501', null, 'nor call players up');
select tests.logout();

select tests.login_as('admin_b');
select is((select count(*) from public.games where club_id = tests.id('club_a')), 0::bigint, 'another club sees nothing');
select tests.logout();

-- ---------------------------------------------------------------- marcas
select tests.login_as('coach_a');
select lives_ok($$
  insert into public.meets (id, club_id, name, held_on, pool_length)
  values ('00000000-0000-0000-0000-00000000bb01', tests.id('club_a'), 'Trofeo de Navidad', date '2026-12-20', 25)
$$, 'a coach creates a competition');
select lives_ok($$
  insert into public.meet_results (club_id, meet_id, player_id, event, time_ms, position)
  values (tests.id('club_a'), '00000000-0000-0000-0000-00000000bb01', tests.id('kid_a1'), '50_libre', 34560, 2)
$$, 'and records a time');
select throws_ok($$
  insert into public.meet_results (club_id, meet_id, player_id, event, time_ms, distance_cm)
  values (tests.id('club_a'), '00000000-0000-0000-0000-00000000bb01', tests.id('kid_a2'), '50_libre', 30000, 500)
$$, '23514', null, 'a mark is a time or a distance, not both');
select lives_ok($$
  insert into public.meet_results (club_id, meet_id, player_id, event, score_milli)
  values (tests.id('club_a'), '00000000-0000-0000-0000-00000000bb01', tests.id('kid_a2'), 'suelo', 13450)
$$, 'a gymnastics score is a mark too');
select throws_ok($$
  insert into public.meet_results (club_id, meet_id, player_id, event, time_ms, score_milli)
  values (tests.id('club_a'), '00000000-0000-0000-0000-00000000bb01', tests.id('kid_a2'), 'salto', 30000, 13000)
$$, '23514', null, 'but never together with a time');
select throws_ok($$
  insert into public.meet_results (club_id, meet_id, player_id, event, time_ms)
  values (tests.id('club_a'), '00000000-0000-0000-0000-00000000bb01', tests.id('kid_a1'), '50_libre', 33000)
$$, '23505', null, 'one mark per swimmer and event in a competition');
select tests.logout();

select tests.login_as('guardian_a');
select is((select count(*) from public.meets where club_id = tests.id('club_a')), 1::bigint, 'families see the competitions');
select is((select time_ms from public.meet_results where player_id = tests.id('kid_a1')), 34560, 'and their child''s marks');
select tests.logout();

-- Sin el módulo, nada.
delete from public.club_modules where club_id = tests.id('club_a') and module_key = 'competitions';
select tests.login_as('coach_a');
select is((select count(*) from public.games where club_id = tests.id('club_a')), 0::bigint, 'without the module nothing is visible');
select tests.logout();

select * from finish();
rollback;
