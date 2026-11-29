-- Fase 4: fichas propias de cada deporte (migración 20261129000100).
begin;
set search_path = public, tap;
select plan(45);
select tests.seed();

-- ---------------------------------------------------------------- lucha canaria
select is((select count(*)::int from private.sport_categories('lucha_canaria')), 6, 'lucha canaria brings its six categories');
select tests.login_as('admin_b');
select lives_ok($$ update public.clubs set sport = 'lucha_canaria' where id = tests.id('club_b') $$, 'a club can choose lucha canaria');
select tests.logout();
select is((select sport from public.clubs where id = tests.id('club_b')), 'lucha_canaria', 'and it is saved');

-- ---------------------------------------------------------------- fichas y periodos
select tests.login_as('coach_a');
insert into public.games (id, club_id, group_id, opponent, starts_at, status, score_for, score_against)
values ('00000000-0000-0000-0000-00000000cc01', tests.id('club_a'), tests.id('group_a1'), 'CB Rival', now() - interval '2 days', 'played', 71, 64);
insert into public.game_players (club_id, game_id, player_id) values
  (tests.id('club_a'), '00000000-0000-0000-0000-00000000cc01', tests.id('kid_a1')),
  (tests.id('club_a'), '00000000-0000-0000-0000-00000000cc01', tests.id('kid_a2'));
select lives_ok($$
  update public.game_players set points_1 = 3, points_2 = 5, points_3 = 2, fouls = 4, tries = 1, conversions = 1, agarradas = 2, eliminated = 1
   where game_id = '00000000-0000-0000-0000-00000000cc01' and player_id = tests.id('kid_a1')
$$, 'a coach saves the sport stats of a player');
select throws_ok($$
  update public.game_players set fouls = 7 where game_id = '00000000-0000-0000-0000-00000000cc01' and player_id = tests.id('kid_a1')
$$, '23514', null, 'nobody commits seven fouls');
select lives_ok($$
  insert into public.game_periods (club_id, game_id, period, score_for, score_against) values
    (tests.id('club_a'), '00000000-0000-0000-0000-00000000cc01', 1, 20, 14),
    (tests.id('club_a'), '00000000-0000-0000-0000-00000000cc01', 2, 15, 18),
    (tests.id('club_a'), '00000000-0000-0000-0000-00000000cc01', 3, 18, 16),
    (tests.id('club_a'), '00000000-0000-0000-0000-00000000cc01', 4, 18, 16)
$$, 'and the score by quarters');
select throws_ok($$
  insert into public.game_periods (club_id, game_id, period, score_for, score_against)
  values (tests.id('club_a'), '00000000-0000-0000-0000-00000000cc01', 11, 1, 1)
$$, '23514', null, 'up to ten periods');
select tests.logout();

select tests.login_as('guardian_a');
select is((select count(*)::int from public.game_periods), 4, 'families see the score by quarters');
select is((select points_3 from public.game_players where player_id = tests.id('kid_a1')), 2, 'and their child''s stats');
select throws_ok($$
  insert into public.game_periods (club_id, game_id, period, score_for, score_against)
  values (tests.id('club_a'), '00000000-0000-0000-0000-00000000cc01', 5, 9, 0)
$$, '42501', null, 'but cannot write them');
select tests.logout();
select tests.login_as('admin_b');
select is((select count(*)::int from public.game_periods), 0, 'another club sees no periods');
select tests.logout();

-- ---------------------------------------------------------------- tarjetas
select is((select yellow_card_cycle from public.clubs where id = tests.id('club_a')), 5::smallint, 'five yellows by default');
select tests.login_as('admin_a');
select lives_ok($$ update public.clubs set yellow_card_cycle = 4 where id = tests.id('club_a') $$, 'admins change the cycle');
select throws_ok($$ update public.clubs set yellow_card_cycle = 11 where id = tests.id('club_a') $$, '23514', null, 'between 2 and 10');
select tests.logout();
select tests.login_as('coach_a');
update public.clubs set yellow_card_cycle = 9 where id = tests.id('club_a');
select tests.logout();
select is((select yellow_card_cycle from public.clubs where id = tests.id('club_a')), 4::smallint, 'coaches do not');

-- ---------------------------------------------------------------- conmociones
select is(private.concussion_return_on(date '2026-11-01', null, date '2026-11-10', date '1990-01-01'), date '2026-11-22',
          'an adult waits at least 21 days');
select is(private.concussion_return_on(date '2026-11-01', null, null, date '1990-01-01'), null::date, 'never without medical clearance');
select is(private.concussion_return_on(date '2026-11-01', null, date '2026-11-25', date '2014-03-02'), null::date,
          'a minor needs the day the symptoms ended');
select is(private.concussion_return_on(date '2026-11-01', date '2026-11-15', date '2026-11-20', date '2014-03-02'), date '2026-11-29',
          'and then 14 more days');
select is(private.concussion_return_on(date '2026-11-01', date '2026-11-02', date '2026-11-03', null), date '2026-11-22',
          'without a birth date, the rules for minors apply');

select tests.login_as('coach_a');
select lives_ok($$
  insert into public.concussions (id, club_id, player_id, happened_on, notes)
  values ('00000000-0000-0000-0000-00000000cc11', tests.id('club_a'), tests.id('kid_a1'), current_date - 5, 'Golpe en un placaje')
$$, 'a coach records a concussion');
insert into public.concussions (club_id, player_id, happened_on) values (tests.id('club_a'), tests.id('adult_a'), current_date - 3);
insert into public.games (id, club_id, opponent, starts_at)
values ('00000000-0000-0000-0000-00000000cc02', tests.id('club_a'), 'RC Rival', now() + interval '2 days');
select throws_ok($$
  insert into public.game_players (club_id, game_id, player_id)
  values (tests.id('club_a'), '00000000-0000-0000-0000-00000000cc02', tests.id('kid_a1'))
$$, 'P0001', 'concussion_protocol', 'a player in the protocol cannot be called up');
update public.concussions
   set happened_on = current_date - 40, symptoms_cleared_on = current_date - 30, medical_clearance_on = current_date - 10
 where id = '00000000-0000-0000-0000-00000000cc11';
select lives_ok($$
  insert into public.game_players (club_id, game_id, player_id)
  values (tests.id('club_a'), '00000000-0000-0000-0000-00000000cc02', tests.id('kid_a1'))
$$, 'once the protocol is over, they can');
select lives_ok($$
  insert into public.game_players (club_id, game_id, player_id)
  values (tests.id('club_a'), '00000000-0000-0000-0000-00000000cc02', tests.id('kid_a2'))
$$, 'players without a concussion are not affected');
select tests.logout();

select tests.login_as('guardian_a');
select is((select count(*)::int from public.concussions), 1, 'a family sees only their child''s concussions');
select throws_ok($$
  insert into public.concussions (club_id, player_id, happened_on) values (tests.id('club_a'), tests.id('kid_a1'), current_date)
$$, '42501', null, 'and cannot record one');
select tests.logout();
select tests.login_as('player_a');
select is((select count(*)::int from public.concussions), 1, 'an adult player sees their own');
select tests.logout();
select tests.login_as('admin_b');
select is((select count(*)::int from public.concussions), 0, 'another club sees none');
select tests.logout();

-- ---------------------------------------------------------------- viento, D + E y relevos
select tests.login_as('coach_a');
insert into public.meets (id, club_id, name, held_on) values ('00000000-0000-0000-0000-00000000cc21', tests.id('club_a'), 'Control', current_date);
select lives_ok($$
  insert into public.meet_results (club_id, meet_id, player_id, event, time_ms, wind_ms)
  values (tests.id('club_a'), '00000000-0000-0000-0000-00000000cc21', tests.id('kid_a1'), '100m', 13450, 2.4)
$$, 'a sprint keeps its wind reading');
select throws_ok($$
  insert into public.meet_results (club_id, meet_id, player_id, event, score_milli, wind_ms)
  values (tests.id('club_a'), '00000000-0000-0000-0000-00000000cc21', tests.id('kid_a2'), 'suelo', 12000, 1.0)
$$, '23514', null, 'a gymnastics score has no wind');
select lives_ok($$
  insert into public.meet_results (club_id, meet_id, player_id, event, score_milli, d_score_milli, e_score_milli, penalty_milli)
  values (tests.id('club_a'), '00000000-0000-0000-0000-00000000cc21', tests.id('kid_a1'), 'suelo', 13450, 5200, 8350, 100)
$$, 'D + E − penalty');
select throws_ok($$
  insert into public.meet_results (club_id, meet_id, player_id, event, score_milli, d_score_milli, e_score_milli)
  values (tests.id('club_a'), '00000000-0000-0000-0000-00000000cc21', tests.id('kid_a2'), 'salto', 14000, 5200, 8350)
$$, '23514', null, 'and the final score must add up');

insert into public.meet_relays (id, club_id, meet_id, event, team_name, time_ms)
values ('00000000-0000-0000-0000-00000000cc31', tests.id('club_a'), '00000000-0000-0000-0000-00000000cc21', '4x100m', 'Equipo A', 55120);
select lives_ok($$
  insert into public.meet_relay_legs (club_id, relay_id, leg, player_id) values
    (tests.id('club_a'), '00000000-0000-0000-0000-00000000cc31', 1, tests.id('kid_a1')),
    (tests.id('club_a'), '00000000-0000-0000-0000-00000000cc31', 2, tests.id('kid_a2')),
    (tests.id('club_a'), '00000000-0000-0000-0000-00000000cc31', 3, tests.id('adult_a'))
$$, 'a relay has its legs');
select throws_ok($$
  insert into public.meet_relay_legs (club_id, relay_id, leg, player_id)
  values (tests.id('club_a'), '00000000-0000-0000-0000-00000000cc31', 4, tests.id('kid_a1'))
$$, '23505', null, 'nobody runs two legs');
select throws_ok($$
  insert into public.meet_relay_legs (club_id, relay_id, leg, player_id)
  values (tests.id('club_a'), '00000000-0000-0000-0000-00000000cc31', 5, tests.id('kid_a2'))
$$, '23514', null, 'and there are four legs');
select tests.logout();

select tests.login_as('guardian_a');
select is((select count(*)::int from public.meet_relays), 1, 'families see the relay');
select is((select count(*)::int from public.meet_relay_legs), 1, 'and only their child''s leg');
select tests.logout();

-- ---------------------------------------------------------------- mínimas
select tests.login_as('coach_a');
select lives_ok($$
  insert into public.qualifying_standards (club_id, label, event, sex, time_ms)
  values (tests.id('club_a'), 'Campeonato de Canarias', '100m', 'female', 13800)
$$, 'a coach sets a qualifying standard');
select throws_ok($$
  insert into public.qualifying_standards (club_id, label, event, time_ms, distance_cm)
  values (tests.id('club_a'), 'Mal', '100m', 13800, 500)
$$, '23514', null, 'a standard is one mark');
select tests.logout();
select tests.login_as('guardian_a');
select is((select count(*)::int from public.qualifying_standards), 1, 'families see the standards');
select throws_ok($$
  insert into public.qualifying_standards (club_id, label, event, time_ms) values (tests.id('club_a'), 'Mía', '100m', 1)
$$, '42501', null, 'but cannot set them');
select tests.logout();

-- ---------------------------------------------------------------- raqueta
insert into public.tournaments (id, club_id, name, format, play, status)
values ('00000000-0000-0000-0000-00000000cc41', tests.id('club_a'), 'Liga de dobles', 'league', 'doubles', 'in_progress');
insert into public.tournament_entries (id, club_id, tournament_id, player_id, partner_id) values
  ('00000000-0000-0000-0000-00000000cc42', tests.id('club_a'), '00000000-0000-0000-0000-00000000cc41', tests.id('kid_a1'), tests.id('kid_a2')),
  ('00000000-0000-0000-0000-00000000cc43', tests.id('club_a'), '00000000-0000-0000-0000-00000000cc41', tests.id('adult_a'), null);
insert into public.tournament_matches (club_id, tournament_id, stage, round, position, entry_a, entry_b, winner, status, recorded_at) values
  (tests.id('club_a'), '00000000-0000-0000-0000-00000000cc41', 'league', 1, 1,
   '00000000-0000-0000-0000-00000000cc42', '00000000-0000-0000-0000-00000000cc43', 'a', 'played', now()),
  (tests.id('club_a'), '00000000-0000-0000-0000-00000000cc41', 'league', 2, 1,
   '00000000-0000-0000-0000-00000000cc42', '00000000-0000-0000-0000-00000000cc43', null, 'pending', null);

select tests.login_as('guardian_a');
select is((select count(*)::int from public.racket_ranking_matches(tests.id('club_a'))), 1, 'only played matches count for the ranking');
select is((select names_a from public.racket_ranking_matches(tests.id('club_a'))), array['Lucía Pérez', 'Mateo Rey'],
          'each side with its players');
select tests.logout();
select tests.login_as('admin_b');
select throws_ok($$ select * from public.racket_ranking_matches(tests.id('club_a')) $$, '42501', null, 'not for other clubs');
select tests.logout();
select ok(not has_function_privilege('anon', 'public.racket_ranking_matches(uuid)', 'execute'), 'nor for anonymous visitors');

select * from finish();
rollback;
