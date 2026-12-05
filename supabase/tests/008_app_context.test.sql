-- Read models used by the app shell (migration 1100).
begin;
set search_path = public, tap;
select plan(16);
select tests.seed();

-- coach_a2 is also a guardian in club A, and a member of club B.
insert into public.club_members (club_id, user_id, role)
values (tests.id('club_a'), tests.id('coach_a2'), 'guardian'),
       (tests.id('club_b'), tests.id('coach_a2'), 'guardian');

select tests.login_as('coach_a2');
select results_eq(
  $$ select slug from public.my_clubs() order by slug $$,
  array['padel-sur', 'tenis-norte'],
  'my_clubs lists every club I belong to'
);
select is(
  (select roles from public.my_clubs() where slug = 'tenis-norte'),
  array['coach', 'guardian'],
  'my_clubs aggregates my roles in a club, in role order'
);
select is(public.my_club_context('tenis-norte') -> 'roles', '["coach", "guardian"]'::jsonb,
  'context returns my roles');
select ok(public.my_club_context('tenis-norte') -> 'permissions' ? 'training.manage.assigned',
  'context returns the permissions of my roles');
select ok(not (public.my_club_context('tenis-norte') -> 'permissions' ? 'treasury.read.all'),
  'and not permissions I do not have');
select is(public.my_club_context('tenis-norte') -> 'modules',
  '["players", "coaches", "training", "treasury", "comms", "bookings", "competitions", "fantasy", "stickers", "photos", "tournaments", "volcano"]'::jsonb,
  'context returns the enabled, available modules in order');
select is(public.my_club_context('tenis-norte') #>> '{branding,display_name}', 'Club Tenis Norte',
  'context returns the branding');
select tests.logout();

select tests.login_as('admin_b');
select is(public.my_club_context('tenis-norte'), null, 'non-members get NULL for a club that exists');
select is(public.my_club_context('no-existe'), null, 'and the same NULL for one that does not');
select is_empty($$ select * from public.my_clubs() where slug = 'tenis-norte' $$, 'my_clubs never shows other clubs');
select throws_ok($$ select * from public.club_member_list(tests.id('club_a')) $$, '42501', null,
  'member list of another club is refused');
select tests.logout();

select tests.login_as('admin_a');
select is((select count(*) from public.club_member_list(tests.id('club_a'))), 7::bigint,
  'a club admin lists every membership row (6 people, one of them with two roles)');
select throws_ok($$ select * from public.platform_clubs() $$, '42501', null, 'club admins cannot use the platform list');
select tests.logout();

-- Suspension: the club stays listed (flagged) but its context is closed.
update public.clubs set status = 'suspended' where id = tests.id('club_a');
select tests.login_as('coach_a');
select results_eq($$ select club_status::text from public.my_clubs() $$, array['suspended'],
  'a suspended club is still listed, flagged');
select is(public.my_club_context('tenis-norte'), null, 'but its context is closed');
select tests.logout();
update public.clubs set status = 'active' where id = tests.id('club_a');

-- Platform
select tests.login_as('platform');
select lives_ok(
  $$ select set_config('test.t1', public.platform_invite_admin(tests.id('club_b'), 'Nuevo@Test.local'), true),
            set_config('test.t2', public.platform_invite_admin(tests.id('club_b'), 'nuevo@test.local'), true) $$,
  'the platform reissues an admin invitation'
);
select tests.logout();

select * from finish();
rollback;
