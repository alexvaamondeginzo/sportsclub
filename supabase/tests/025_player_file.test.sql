-- R2: player on trial and coaches' observations (migrations 20261123000400/0500).
begin;
set search_path = public, tap;
select plan(11);
select tests.seed();

-- A player on trial in coach_a's group is on the session's list.
update public.players set status = 'trial' where id = tests.id('kid_a1');
select tests.login_as('coach_a');
select ok(exists (select 1 from public.session_roster(tests.id('session_a1')) where player_id = tests.id('kid_a1')),
          'a player on trial is on the attendance list');
select is((select roster from public.club_sessions(tests.id('club_a'), now() - interval '30 days', now() + interval '60 days') where id = tests.id('session_a1')),
          (select count(*)::integer from public.group_players gp join public.players p on p.id = gp.player_id
            where gp.group_id = (select group_id from public.training_sessions where id = tests.id('session_a1')) and p.status in ('active', 'trial')),
          'and counts in the expected number');

-- Observations: the coach of the player writes and reads them.
select lives_ok($$ insert into public.player_notes (club_id, player_id, author_id, body)
                   values (tests.id('club_a'), tests.id('kid_a1'), tests.id('coach_a'), 'Mejora el saque.') $$,
                'the player''s coach writes an observation');
select throws_ok($$ insert into public.player_notes (club_id, player_id, author_id, body)
                    values (tests.id('club_a'), tests.id('kid_a1'), tests.id('admin_a'), 'Firmado por otro') $$,
                 '42501', null, 'always in their own name');
select tests.logout();

select tests.login_as('coach_a2');
select is((select count(*) from public.player_notes), 0::bigint, 'a coach of another group does not see them');
select throws_ok($$ insert into public.player_notes (club_id, player_id, author_id, body)
                    values (tests.id('club_a'), tests.id('kid_a1'), tests.id('coach_a2'), 'No es mío') $$,
                 '42501', null, 'nor writes about players they do not coach');
select tests.logout();

select tests.login_as('guardian_a');
select is((select count(*) from public.player_notes), 0::bigint, 'families never see the observations');
select tests.logout();

select tests.login_as('admin_b');
select is((select count(*) from public.player_notes), 0::bigint, 'nor another club');
select tests.logout();

select tests.login_as('admin_a');
select is((select count(*) from public.player_notes where player_id = tests.id('kid_a1')), 1::bigint, 'the admin reads every observation');
select lives_ok($$ delete from public.player_notes where player_id = tests.id('kid_a1') $$, 'and can delete them');
select is((select count(*) from public.player_notes), 0::bigint, 'deleted');
select tests.logout();

select * from finish();
rollback;
