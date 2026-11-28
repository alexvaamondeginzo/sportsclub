-- Fase 3: avisos al móvil, calendario, inscripción online y carnet digital
-- (migrations 20261128000100 and 20261128000200).
begin;
set search_path = public, tap;
select plan(54);
select tests.seed();

create temp table f (k text primary key, v text) on commit drop;
grant all on f to authenticated;

-- ------------------------------------------------------------------ 1. push
select tests.login_as('guardian_a');
select lives_ok($$ insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
                   values (tests.id('guardian_a'), 'https://push.example/abc', 'k', 'a') $$, 'a person saves their device');
select throws_ok($$ insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
                    values (tests.id('coach_a'), 'https://push.example/zzz', 'k', 'a') $$,
                 '42501', null, 'but never one for someone else');
select tests.logout();

select tests.login_as('coach_a');
select is((select count(*)::int from public.push_subscriptions), 0, 'nobody sees another person''s devices');
select throws_ok($$ select * from public.session_push_recipients(tests.id('session_a1')) $$, '42501', null, 'recipients are server only');
select tests.logout();

select is((select array_agg(user_id order by user_id) from public.session_push_recipients(tests.id('session_a1'))),
          (select array_agg(u order by u) from unnest(array[tests.id('guardian_a'), tests.id('player_a')]) u),
          'a session change reaches the family of each player and the adult player, nobody else');
update public.player_guardians set receives_comms = false where user_id = tests.id('guardian_a');
select is((select count(*)::int from public.session_push_recipients(tests.id('session_a1')) where user_id = tests.id('guardian_a')), 0,
          'a guardian who opted out of communications is left out');
update public.player_guardians set receives_comms = true where user_id = tests.id('guardian_a');

-- A former guardian who still has another role in the club gets nothing about the child.
update public.club_members set status = 'suspended' where user_id = tests.id('guardian_a') and club_id = tests.id('club_a') and role = 'guardian';
insert into public.club_members (club_id, user_id, role) values (tests.id('club_a'), tests.id('guardian_a'), 'coach');
select is((select count(*)::int from public.session_push_recipients(tests.id('session_a1')) where user_id = tests.id('guardian_a')), 0,
          'an ended guardian membership stops notifications, even with another role in the club');
delete from public.club_members where user_id = tests.id('guardian_a') and club_id = tests.id('club_a') and role = 'coach';
update public.club_members set status = 'active' where user_id = tests.id('guardian_a') and club_id = tests.id('club_a') and role = 'guardian';

insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, created_at)
select tests.id('player_a'), 'https://fcm.googleapis.com/fcm/send/' || g, 'k', 'a', now() - make_interval(mins => 100 - g)
  from generate_series(1, 12) g;
select is((select count(*)::int from public.push_subscriptions where user_id = tests.id('player_a')), 10, 'at most 10 devices per person');
select ok(not exists (select 1 from public.push_subscriptions where endpoint like '%/send/1' or endpoint like '%/send/2'),
          'the oldest ones go first');

-- ------------------------------------------------------------------ 2. calendar
select tests.login_as('guardian_a');
insert into f select 'feed', public.rotate_calendar_feed(tests.id('club_a'));
select tests.logout();
select ok((select v from f where k = 'feed') ~ '^[0-9a-f]{64}$', 'the feed token is random and long');
select is((select count(*)::int from public.calendar_feeds where token_hash = (select v from f where k = 'feed')), 0, 'only its hash is stored');

select ok(exists (select 1 from public.calendar_feed_events((select v from f where k = 'feed')) where uid = 'session-' || tests.id('session_a1')),
          'the feed has the training of the child''s group');
select ok(not exists (select 1 from public.calendar_feed_events((select v from f where k = 'feed')) where uid = 'session-' || tests.id('session_a2')),
          'and not other groups');
select ok((select title from public.calendar_feed_events((select v from f where k = 'feed')) where uid = 'session-' || tests.id('session_a1')) like '%(Lucía)',
          'players appear by first name only');
select is((select count(*)::int from public.calendar_feed_events('0000000000000000000000000000000000000000000000000000000000000000')), 0,
          'a wrong token returns nothing');

select tests.login_as('guardian_a');
select lives_ok($$ select public.rotate_calendar_feed(tests.id('club_a')) $$, 'a new link');
select tests.logout();
select is((select count(*)::int from public.calendar_feed_events((select v from f where k = 'feed'))), 0, 'replaces the old one');

select tests.login_as('guardian_b');
select throws_ok($$ select public.rotate_calendar_feed(tests.id('club_a')) $$, '42501', null, 'only members of the club get a feed');
select is((select count(*)::int from public.calendar_feeds), 0, 'and nobody reads another person''s feed');
select tests.logout();

select tests.login_as('coach_a');
select throws_ok($$ select * from public.calendar_feed_events('x') $$, '42501', null, 'feed events are server only');
select tests.logout();

-- ------------------------------------------------------------------ 3. online registration
select throws_ok($$ select public.submit_registration('tenis-norte', 'abcdef0123456789', 'Nora', 'Díaz', date '2016-05-01', 'female', 'Arrecife',
                    null, 'guardian', 'Marta Díaz', 'marta@test.local', null, 'mother', true, false, '2026-11-v1', null, 'es') $$,
                 'P0002', null, 'a club that has not opened registration takes none');
update public.clubs set registrations_open = true where id = tests.id('club_a');
select is((public.registration_form('tenis-norte') ->> 'name'), 'Club Tenis Norte', 'once open, the form knows the club');
insert into f select 'req', public.submit_registration('tenis-norte', 'abcdef0123456789', 'Nora', 'Díaz', date '2016-05-01', 'female', 'Arrecife',
                    tests.id('group_a1'), 'guardian', 'Marta Díaz', 'Marta@Test.local', '600 111 222', 'mother', true, false, '2026-11-v1', null, 'en')::text;
select is((select contact_email from public.registration_requests where id = (select v::uuid from f where k = 'req')), 'marta@test.local', 'the request is stored');
select throws_ok($$ select public.submit_registration('tenis-norte', 'abcdef0123456789', 'Leo', 'Díaz', date '2016-05-01', null, null,
                    null, 'self', 'Leo Díaz', 'leo@test.local', null, null, false, false, '2026-11-v1', null, 'es') $$,
                 '23514', null, 'a minor cannot register themselves');
select throws_ok($$ select public.submit_registration('tenis-norte', 'abcdef0123456789', 'Nora', 'Díaz', date '2016-05-01', null, null,
                    tests.id('group_b1'), 'guardian', 'Marta Díaz', 'marta@test.local', null, 'mother', false, false, '2026-11-v1', null, 'es') $$,
                 '22023', null, 'nor ask for another club''s group');

select public.submit_registration('tenis-norte', 'bbbbbbbb01234567', 'Uno', 'Dos', date '2016-05-01', null, null, null, 'guardian',
                                   'Ana', 'flood@test.local', null, 'mother', false, false, '2026-11-v1', null, 'es')
  from generate_series(1, 3);
select throws_ok($$ select public.submit_registration('tenis-norte', 'cccccccc01234567', 'Uno', 'Dos', date '2016-05-01', null, null, null, 'guardian',
                    'Ana', 'flood@test.local', null, 'mother', false, false, '2026-11-v1', null, 'es') $$,
                 'PT429', null, 'at most 3 a day for one e-mail address, whatever the sender');

select tests.login_anon();
select throws_ok($$ select public.submit_registration('tenis-norte', 'abcdef0123456789', 'X', 'Y', date '2016-05-01', null, null,
                    null, 'guardian', 'Z Z', 'z@test.local', null, 'mother', false, false, '2026-11-v1', null, 'es') $$,
                 '42501', null, 'the public cannot call it directly (only the server, which rate-limits)');
select tests.logout();

select tests.login_as('coach_a');
select is((select count(*)::int from public.registration_requests), 0, 'a coach does not see registration requests');
select throws_ok($$ select public.approve_registration((select v::uuid from f where k = 'req')) $$, '42501', null, 'nor approve them');
select tests.logout();

select tests.login_as('admin_b');
select is((select count(*)::int from public.registration_requests), 0, 'another club sees none');
select tests.logout();

select tests.login_as('admin_b');
select throws_ok($$ select public.approve_registration((select v::uuid from f where k = 'req')) $$, '42501', null, 'another club''s board cannot approve it');
select throws_ok($$ select public.reject_registration((select v::uuid from f where k = 'req')) $$, '42501', null, 'nor discard it');
select tests.logout();

select tests.login_as('admin_a');
select throws_ok($$ update public.registration_requests set status = 'rejected' $$, '42501', null, 'requests only move through approve or discard');
select throws_ok($$ select * from public.registration_form('tenis-norte') $$, '42501', null, 'the form data is read only by the server');
select throws_ok($$ select public.verify_player_card(tests.id('kid_a1'), 1) $$, '42501', null, 'card checks run only on the server');
select tests.logout();

select throws_ok($$ select public.submit_registration('tenis-norte', 'dddddddd01234567', 'http://x', 'Y', date '2016-05-01', null, null, null, 'guardian',
                    'Ana', 'x@test.local', null, 'mother', false, false, '2026-11-v1', null, 'es') $$,
                 '23514', null, 'names cannot carry links');

select tests.login_as('admin_a');
insert into f select 'approved', public.approve_registration((select v::uuid from f where k = 'req'))::text;
select tests.logout();
insert into f select 'new_player', (select v::jsonb ->> 'player_id' from f where k = 'approved');
select is((select first_name || ' ' || last_name from public.players where id = (select v::uuid from f where k = 'new_player')), 'Nora Díaz',
          'approving creates the player');
select ok(exists (select 1 from public.group_players where player_id = (select v::uuid from f where k = 'new_player') and group_id = tests.id('group_a1')),
          'in the requested group');
select is((select array_agg(kind::text order by kind::text) from public.consents where player_id = (select v::uuid from f where k = 'new_player')),
          array['data_processing', 'image_rights'], 'with exactly the consents given in the form, marked as online');
select is((select email from public.invitations where (select v::uuid from f where k = 'new_player') = any (player_ids) and role = 'guardian'),
          'marta@test.local', 'and invites the family');
select is((select v::jsonb ->> 'lang' from f where k = 'approved'), 'en', 'in the language they used');

select tests.login_as('admin_a');
select throws_ok($$ select public.approve_registration((select v::uuid from f where k = 'req')) $$, '22023', null, 'a request is approved only once');
select tests.logout();

insert into f select 'req2', public.submit_registration('tenis-norte', 'eeeeeeee01234567', 'Pía', 'Gil', date '2015-01-01', null, null, null,
                    'guardian', 'Luis Gil', 'luis@test.local', null, 'father', false, false, '2026-11-v1', 'Hola', 'es')::text;
select tests.login_as('admin_a');
select lives_ok($$ select public.reject_registration((select v::uuid from f where k = 'req2')) $$, 'the board discards a request');
select tests.logout();
select is((select status from public.registration_requests where id = (select v::uuid from f where k = 'req2')), 'rejected', 'and nothing is created');
select is((select message from public.registration_requests where id = (select v::uuid from f where k = 'req')), null, 'an approved request keeps no free text');
update public.registration_requests set handled_at = now() - interval '31 days' where id = (select v::uuid from f where k = 'req2');
select ok(public.purge_registration_requests() >= 1, 'handled requests are removed after 30 days');
select is((select count(*)::int from public.registration_requests where id = (select v::uuid from f where k = 'req2')), 0, 'gone');

-- ------------------------------------------------------------------ 4. player card
select tests.login_as('guardian_a');
select is(public.renew_player_card(tests.id('kid_a1')), 1, 'the family issues the card');
select is(public.renew_player_card(tests.id('kid_a1')), 2, 'and renewing it gives a new version');
select throws_ok($$ select public.renew_player_card(tests.id('kid_a2')) $$, '42501', null, 'not for someone else''s child');
select tests.logout();
update public.player_guardians set can_manage = false where user_id = tests.id('guardian_a');
select tests.login_as('guardian_a');
select throws_ok($$ select public.renew_player_card(tests.id('kid_a1')) $$, '42501', null, 'nor by a guardian who does not manage the child');
select tests.logout();
update public.player_guardians set can_manage = true where user_id = tests.id('guardian_a');
select tests.login_as('player_a');
select is(public.renew_player_card(tests.id('adult_a')), 1, 'an adult player issues their own card');
select tests.logout();

select is((public.verify_player_card(tests.id('kid_a1'), 1) ->> 'valid')::boolean, false, 'an old QR is no longer valid');
select is(public.verify_player_card(tests.id('kid_a1'), 2) - 'slug', jsonb_build_object('valid', true, 'renewed', false, 'first_name', 'Lucía',
          'last_name', 'Pérez', 'club', 'Club Tenis Norte', 'category', 'Sub-13', 'season', null),
          'the current one shows only name, first surname, club, category and season');

select * from finish();
rollback;
