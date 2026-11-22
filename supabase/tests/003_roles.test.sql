-- Role permissions inside one club (club A).
begin;
set search_path = public, tap;
select plan(37);
select tests.seed();

-- ---------------------------------------------------------------- coach
select tests.login_as('coach_a');
select results_eq(
  $$ select first_name from public.players order by 1 $$,
  array['Ana', 'Lucía'],
  'coach sees only the players of the groups they coach'
);
select is_empty($$ select id from public.charges $$, 'coach sees no treasury data');
select is_empty($$ select id from public.fee_plans $$, 'coach sees no fee plans');
select lives_ok(
  $$ insert into public.training_sessions (club_id, group_id, starts_at, ends_at)
     values (tests.id('club_a'), tests.id('group_a1'), now() + interval '5 days', now() + interval '5 days 1 hour') $$,
  'coach creates a session for their own group'
);
select throws_ok(
  $$ insert into public.training_sessions (club_id, group_id, starts_at, ends_at)
     values (tests.id('club_a'), tests.id('group_a2'), now() + interval '5 days', now() + interval '5 days 1 hour') $$,
  '42501', null,
  'coach cannot create sessions for a group they do not coach'
);
select lives_ok(
  $$ insert into public.attendance (club_id, session_id, player_id, status, recorded_by)
     values (tests.id('club_a'), tests.id('session_a1'), tests.id('kid_a1'), 'present', tests.id('coach_a')) $$,
  'coach takes attendance in their session'
);
select throws_ok(
  $$ insert into public.attendance (club_id, session_id, player_id, status, recorded_by)
     values (tests.id('club_a'), tests.id('session_a2'), tests.id('kid_a2'), 'present', tests.id('coach_a')) $$,
  '42501', null,
  'coach cannot take attendance in another group''s session'
);
select throws_ok(
  $$ insert into public.players (club_id, first_name, last_name) values (tests.id('club_a'), 'Nuevo', 'Jugador') $$,
  '42501', null,
  'coach cannot create players'
);
select lives_ok(
  $$ select public.post_announcement(tests.id('club_a'), 'Sin entreno', 'El jueves no hay clase',
       jsonb_build_array(jsonb_build_object('kind', 'group', 'group_id', tests.id('group_a1')))) $$,
  'coach sends an announcement to their own group'
);
select lives_ok(
  $$ insert into public.announcements (club_id, author_id, title, body)
     values (tests.id('club_a'), tests.id('coach_a'), 'Borrador', 'Texto') returning id $$,
  'coach can insert an announcement and read it back (insert … returning)'
);
select throws_ok(
  $$ select public.post_announcement(tests.id('club_a'), 'A todos', 'Aviso general', '[{"kind":"club"}]'::jsonb) $$,
  '42501', null,
  'coach cannot send club-wide announcements'
);
select throws_ok(
  $$ select public.post_announcement(tests.id('club_a'), 'Otro grupo', 'Aviso',
       jsonb_build_array(jsonb_build_object('kind', 'group', 'group_id', tests.id('group_a2')))) $$,
  '42501', null,
  'coach cannot send announcements to a group they do not coach'
);
select isnt_empty(
  $$ select id from public.profiles where id = tests.id('guardian_a') $$,
  'coach can see the contact profile of a guardian of their player'
);
select tests.logout();

-- ------------------------------------------- a second coach of the group (R2: no more «assistant»)
select tests.login_as('assistant_a');
select is((select count(*) from public.players), 2::bigint, 'a second coach sees the players of their group');
select lives_ok(
  $$ insert into public.attendance (club_id, session_id, player_id, status, recorded_by)
     values (tests.id('club_a'), tests.id('session_a1'), tests.id('adult_a'), 'late', tests.id('assistant_a')) $$,
  'a second coach takes attendance'
);
select throws_ok(
  $$ insert into public.training_sessions (club_id, group_id, starts_at, ends_at)
     values (tests.id('club_a'), tests.id('group_a2'), now() + interval '6 days', now() + interval '6 days 1 hour') $$,
  '42501', null,
  'a coach cannot create sessions for a group they do not coach'
);
select tests.logout();

select tests.login_as('coach_a2');
select results_eq($$ select first_name from public.players $$, array['Mateo'], 'second coach sees only their own group');
select tests.logout();

-- ------------------------------------------------------------- guardian
select tests.login_as('guardian_a');
select results_eq($$ select first_name from public.players $$, array['Lucía'], 'guardian sees only their child');
select results_eq($$ select id from public.charges $$, array[tests.id('charge_a1')], 'guardian sees only their child''s charges');
select is_empty(
  $$ select id from public.training_sessions where group_id <> tests.id('group_a1') $$,
  'guardian sees only the sessions of their child''s group'
);
select lives_ok(
  $$ insert into public.session_rsvps (club_id, session_id, player_id, response, responded_by)
     values (tests.id('club_a'), tests.id('session_a1'), tests.id('kid_a1'), 'yes', tests.id('guardian_a')) $$,
  'guardian confirms attendance for an upcoming session'
);
select throws_ok(
  $$ insert into public.session_rsvps (club_id, session_id, player_id, response, responded_by)
     values (tests.id('club_a'), tests.id('session_a1_past'), tests.id('kid_a1'), 'yes', tests.id('guardian_a')) $$,
  '42501', null,
  'guardian cannot answer for a session that already started'
);
select throws_ok(
  $$ insert into public.session_rsvps (club_id, session_id, player_id, response, responded_by)
     values (tests.id('club_a'), tests.id('session_a2'), tests.id('kid_a2'), 'yes', tests.id('guardian_a')) $$,
  '42501', null,
  'guardian cannot answer for someone else''s child'
);
select throws_ok(
  $$ insert into public.players (club_id, first_name, last_name) values (tests.id('club_a'), 'Otro', 'Hijo') $$,
  '42501', null,
  'guardian cannot create players'
);
select results_eq($$ select title from public.announcements order by title $$, array['Bienvenida', 'Sin entreno'],
  'guardian reads club-wide and own-group announcements, not other groups'' or drafts');
select lives_ok(
  $$ insert into public.consents (club_id, player_id, kind, document_version, granted_by)
     values (tests.id('club_a'), tests.id('kid_a1'), 'image_rights', 'v1', tests.id('guardian_a')) $$,
  'guardian grants a consent for their child'
);
select throws_ok(
  $$ insert into public.consents (club_id, player_id, kind, document_version, granted_by)
     values (tests.id('club_a'), tests.id('kid_a2'), 'image_rights', 'v1', tests.id('guardian_a')) $$,
  '42501', null,
  'guardian cannot sign consents for another child'
);
select throws_ok(
  $$ update public.consents set document_version = 'v0' where player_id = tests.id('kid_a1') $$,
  '42501', null,
  'a consent can only be revoked, never rewritten'
);
select is((select count(*) from public.club_members), 5::bigint,
  'guardian sees the staff plus their own membership, not other families');
select tests.logout();

-- --------------------------------------------------------- adult player
select tests.login_as('player_a');
select results_eq($$ select first_name from public.players $$, array['Ana'], 'adult player sees only their own record');
select is_empty($$ select id from public.charges where player_id = tests.id('kid_a1') $$, 'adult player cannot see other players'' charges');
select tests.logout();

-- ---------------------------------------------------------------- admin
select tests.login_as('admin_a');
select is((select count(*) from public.players), 3::bigint, 'admin sees every player of the club');
select lives_ok($$ update public.club_members set role = 'coach' where user_id = tests.id('admin_a') $$,
  'admin trying to change their own role runs…');
select tests.logout();
select is((select role from public.club_members where id = tests.id('m_admin_a')), 'admin',
  '…but nobody can change their own role');

select tests.login_as('admin_a');
select throws_ok($$ delete from public.club_members where id = tests.id('m_admin_a') $$,
  'P0001', null, 'the last admin cannot leave the club');
select throws_ok($$ update public.club_branding set custom_domain = 'evil.example.com' where club_id = tests.id('club_a') $$,
  '42501', null, 'club admins cannot set a custom domain (platform only)');
select throws_ok($$ update public.clubs set status = 'active' where id = tests.id('club_a') $$,
  '42501', null, 'club admins cannot change their club''s status');
select tests.logout();

select * from finish();
rollback;
