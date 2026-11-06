-- Phase 10c: tournaments (migration 1900).
begin;
set search_path = public, tap;
select plan(27);
select tests.seed();

create temp table t (k text primary key, v uuid);
grant all on t to authenticated;

-- ---------------------------------------------------------------- module and creation
-- The plan includes it; switched off by hand to test the module gate.
delete from public.club_modules where club_id = tests.id('club_a') and module_key = 'tournaments';
select tests.login_as('admin_a');
select throws_ok($$ insert into public.tournaments (club_id, name, format) values (tests.id('club_a'), 'Torneo', 'knockout') $$,
                 '42501', null, 'without the module nothing can be created');
select tests.logout();
insert into public.club_modules (club_id, module_key) values (tests.id('club_a'), 'tournaments');

select tests.login_as('admin_a');
insert into public.tournaments (club_id, name, format, entry_fee_cents, created_by)
values (tests.id('club_a'), 'Open de otoño', 'knockout', 1000, tests.id('admin_a')) returning id \gset tn_
insert into t values ('t', :'tn_id');
select throws_ok($$ insert into public.tournaments (club_id, name, format, play) values (tests.id('club_a'), 'Americano', 'americano', 'doubles') $$,
                 '23514', null, 'an americano is played by individuals');
select tests.logout();

select tests.login_as('guardian_a');
select is((select count(*) from public.tournaments), 0::bigint, 'families do not see drafts');
select tests.logout();
select tests.login_as('coach_a');
select throws_ok($$ insert into public.tournaments (club_id, name, format) values (tests.id('club_a'), 'X', 'league') $$,
                 '42501', null, 'coaches do not create tournaments');
select tests.logout();

-- ---------------------------------------------------------------- entering
select tests.login_as('admin_a');
select public.set_tournament_status((select v from t where k = 't'), 'registration');
select tests.logout();

select tests.login_as('guardian_a');
insert into t select 'e1', public.enter_tournament((select v from t where k = 't'), tests.id('kid_a1'));
select ok((select v from t where k = 'e1') is not null, 'a family enters their child while registration is open');
select is((select count(*) from public.charges where player_id = tests.id('kid_a1') and description = 'Inscripción Open de otoño'), 1::bigint,
          'and the entry fee becomes a charge');
select throws_ok($$ select public.enter_tournament((select v from t where k = 't'), tests.id('kid_a2')) $$, '42501', null,
                 'but not someone else''s child');
select throws_ok($$ select public.enter_tournament((select v from t where k = 't'), tests.id('kid_a1')) $$, '23505', null,
                 'nor twice');
select throws_ok($$ insert into public.tournament_entries (club_id, tournament_id, player_id) values (tests.id('club_a'), (select v from t where k = 't'), tests.id('kid_a1')) $$,
                 '42501', null, 'entries are never written directly');
select tests.logout();

select tests.login_as('admin_a');
insert into t select 'e2', public.enter_tournament((select v from t where k = 't'), tests.id('kid_a2'), null, 1);
insert into t select 'e3', public.enter_tournament((select v from t where k = 't'), tests.id('adult_a'));
select tests.logout();

select tests.login_as('guardian_a');
select is((select player_name from public.tournament_entry_list((select v from t where k = 't')) where player_id = tests.id('kid_a2')), 'Mateo R.',
          'other players show as first name and initial');
select is((select player_name from public.tournament_entry_list((select v from t where k = 't')) where player_id = tests.id('kid_a1')), 'Lucía Pérez',
          'your own child in full');
select lives_ok($$ select public.withdraw_entry((select v from t where k = 'e1')) $$, 'a family withdraws before the draw');
select is((select status::text from public.charges where player_id = tests.id('kid_a1') and description = 'Inscripción Open de otoño'), 'cancelled',
          'and the unpaid fee is cancelled');
delete from t where k = 'e1';
insert into t select 'e1', public.enter_tournament((select v from t where k = 't'), tests.id('kid_a1'));
select tests.logout();

-- ---------------------------------------------------------------- the draw
select tests.login_as('admin_a');
select throws_ok($$ select public.save_draw((select v from t where k = 't'),
                     jsonb_build_array(jsonb_build_object('key', 'x', 'stage', 'knockout', 'round', 1, 'position', 1,
                                                          'entry_a', (select v from t where k = 'e1'), 'entry_b', gen_random_uuid()))) $$,
                 '22023', 'invalid draw', 'a draw can only use this tournament''s entries');
select is(public.save_draw((select v from t where k = 't'), jsonb_build_array(
    jsonb_build_object('key', 'f', 'stage', 'knockout', 'round', 2, 'position', 1, 'entry_a', (select v from t where k = 'e1')),
    jsonb_build_object('key', 's1', 'stage', 'knockout', 'round', 1, 'position', 1, 'entry_a', (select v from t where k = 'e1'),
                       'status', 'bye', 'winner', 'a', 'next_key', 'f', 'next_slot', 'a'),
    jsonb_build_object('key', 's2', 'stage', 'knockout', 'round', 1, 'position', 2, 'entry_a', (select v from t where k = 'e2'),
                       'entry_b', (select v from t where k = 'e3'), 'next_key', 'f', 'next_slot', 'b'))), 3,
          'the bracket is stored');
select is((select status::text from public.tournaments where id = (select v from t where k = 't')), 'in_progress', 'and play opens');
select throws_ok($$ select public.save_draw((select v from t where k = 't'), '[{"key":"x","stage":"knockout","round":1,"position":9}]') $$,
                 '22023', 'the draw is made', 'the draw is made only once');
select throws_ok($$ select public.withdraw_entry((select v from t where k = 'e3')) $$, '22023', 'the draw is made', 'no withdrawals after the draw');
select tests.logout();

-- ---------------------------------------------------------------- results
create temp table tm as select id, round, position from public.tournament_matches where tournament_id = (select v from t where k = 't');
grant select on tm to authenticated;

select tests.login_as('guardian_a');
select throws_ok($$ select public.record_result((select id from tm where round = 1 and position = 2), '[[6,4],[6,3]]') $$,
                 '42501', null, 'families do not record results');
select tests.logout();

select tests.login_as('coach_a');
select throws_ok($$ select public.record_result((select id from tm where round = 1 and position = 2), '[[6,4],[4,6]]') $$,
                 '22023', 'a match needs a winner', 'a knockout match needs a winner');
select lives_ok($$ select public.record_result((select id from tm where round = 1 and position = 2), '[[3,6],[6,4],[10,8]]') $$,
                'a coach records a result');
select is((select entry_b from public.tournament_matches where id = (select id from tm where round = 2)), (select v from t where k = 'e2'),
          'and the winner moves on to the final');
select lives_ok($$ select public.record_result((select id from tm where round = 2), '[[6,2],[6,2]]') $$, 'the final is played');
select lives_ok($$ select public.record_result((select id from tm where round = 1 and position = 2), '[[6,3],[6,3]]', null) $$, 'correcting the score with the same winner is fine');
select throws_ok($$ select public.record_result((select id from tm where round = 1 and position = 2), '[[3,6],[3,6]]', null) $$,
                 '22023', null, 'winners of earlier rounds cannot change once the next match is played');
select throws_ok($$ select public.set_tournament_status((select v from t where k = 't'), 'finished') $$, '42501', null,
                 'coaches do not close tournaments');
select tests.logout();

select tests.login_as('admin_a');
select public.set_tournament_status((select v from t where k = 't'), 'finished');
select throws_ok($$ update public.tournaments set name = 'Otro' where id = (select v from t where k = 't') $$, '22023', 'the tournament is closed',
                 'a finished tournament is closed');
select tests.logout();

select * from finish();
rollback;
