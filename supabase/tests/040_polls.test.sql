-- Encuestas y votaciones (migración 20261205000100).
begin;
set search_path = public, tap;
select plan(22);
select tests.seed();

-- ---------------------------------------------------------------- crear
select tests.login_as('coach_a');
select throws_ok($$ select public.add_poll(tests.id('ann_a_club'), '¿Cena?', array['Sí', 'No']) $$, '42501', null,
                 'only the author of the announcement adds a poll to it');
select tests.logout();

select tests.login_as('admin_a');
select lives_ok($$ select public.add_poll(tests.id('ann_a_club'), '¿Qué día hacemos la cena?', array['Viernes', 'Sábado', 'Domingo']) $$,
                'the author adds a poll to a club-wide announcement');
select throws_ok($$ select public.add_poll(tests.id('ann_a_club'), 'Otra', array['A', 'B']) $$, '23505', null,
                 'one poll per announcement');
select tests.logout();

select tests.login_as('coach_a2');
select throws_ok($$ select public.add_poll(tests.id('ann_a_g2'), '¿Vais?', array['Sí', ' ', 'sí']) $$, '22023', null,
                 'a poll needs at least two different options');
select lives_ok($$ select public.add_poll(tests.id('ann_a_g2'), '¿Quién lleva coche?', array['Yo', 'No puedo', 'yo'], true, false) $$,
                'a coach adds a multiple-choice poll with names to a group announcement');
select is((select count(*)::integer from public.poll_options where announcement_id = tests.id('ann_a_g2')), 2,
          'repeated options are kept once');
select tests.logout();

-- ---------------------------------------------------------------- votar
select tests.login_as('guardian_a');
select is((select question from public.announcement_polls where announcement_id = tests.id('ann_a_club')), '¿Qué día hacemos la cena?',
          'a family that receives the announcement sees the poll');
select is((select bool_and(not can_see and votes is null) from public.poll_results(tests.id('ann_a_club'))), true,
          'results stay hidden until you vote');
select lives_ok($$ select public.vote_poll(tests.id('ann_a_club'), array[(select id from public.poll_options where announcement_id = tests.id('ann_a_club') and position = 2)]) $$,
                'the family votes');
select throws_ok($$ select public.vote_poll(tests.id('ann_a_club'), array(select id from public.poll_options where announcement_id = tests.id('ann_a_club'))) $$,
                 '22023', null, 'a single-choice poll takes only one option');
select is((select votes || ' · ' || mine from public.poll_results(tests.id('ann_a_club')) where "position" = 2), '1 · true',
          'after voting the family sees the counts and its own choice');
select public.vote_poll(tests.id('ann_a_club'), array[(select id from public.poll_options where announcement_id = tests.id('ann_a_club') and position = 3)]);
select is((select string_agg(votes::text, ',' order by "position") from public.poll_results(tests.id('ann_a_club'))), '0,0,1',
          'changing the vote moves it');
select throws_ok($$ select public.vote_poll(tests.id('ann_a_g2'), array[(select id from public.poll_options limit 1)]) $$, '42501', null,
                 'nobody votes in a poll of an announcement that is not for them');
select throws_ok($$ insert into public.poll_votes (club_id, announcement_id, option_id, user_id)
                    select club_id, announcement_id, id, tests.id('guardian_a') from public.poll_options where announcement_id = tests.id('ann_a_club') limit 1 $$,
                 '42501', null, 'votes cannot be written directly');
select tests.logout();

select tests.login_as('guardian_b');
select throws_ok($$ select * from public.poll_results(tests.id('ann_a_club')) $$, '42501', null, 'another club sees nothing');
select tests.logout();

-- ---------------------------------------------------------------- quien la creó
select tests.login_as('admin_a');
select ok((select audience from public.poll_results(tests.id('ann_a_club')) limit 1) >= 6,
          'the author sees how many people it was meant for');
select is((select count(*)::integer from public.poll_votes), 0, 'but does not read anybody''s vote rows');
select throws_ok($$ select * from public.poll_voters(tests.id('ann_a_club')) $$, '42501', null, 'an anonymous poll never shows names');
select tests.logout();

select tests.login_as('player_a');
select is((select can_see from public.poll_results(tests.id('ann_a_club')) limit 1), false, 'someone who has not voted waits');
select tests.logout();

select tests.login_as('admin_a');
select public.close_poll(tests.id('ann_a_club'));
select tests.logout();

select tests.login_as('player_a');
select is((select string_agg(votes::text, ',' order by "position") from public.poll_results(tests.id('ann_a_club'))), '0,0,1',
          'once closed, everyone who received it sees the results');
select throws_ok($$ select public.vote_poll(tests.id('ann_a_club'), array[(select id from public.poll_options where announcement_id = tests.id('ann_a_club') and position = 1)]) $$,
                 '22023', null, 'and nobody can vote any more');
select tests.logout();

-- A poll with names: the coach sees who chose what.
update public.club_members set status = 'active' where id = tests.id('m_coach_a2');
select tests.login_as('coach_a2');
select public.vote_poll(tests.id('ann_a_g2'), array(select id from public.poll_options where announcement_id = tests.id('ann_a_g2')));
select is((select count(*)::integer from public.poll_voters(tests.id('ann_a_g2'))), 2,
          'in a poll with names the author sees each choice (several options allowed)');
select tests.logout();

select * from finish();
rollback;
