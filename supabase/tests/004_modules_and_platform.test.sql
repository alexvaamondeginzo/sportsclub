-- Modules gate data in the database; the platform console works through RPCs.
begin;
set search_path = public, tap;
select plan(20);
select tests.seed();

-- ------------------------------------------------------------- modules
select tests.login_as('admin_a');
select throws_ok($$ select public.set_club_module(tests.id('club_a'), 'treasury', false) $$,
  '42501', null, 'a club admin cannot switch modules');
select throws_ok($$ insert into public.club_modules (club_id, module_key) values (tests.id('club_a'), 'inventory') $$,
  '42501', null, 'a club admin cannot add modules directly');
select tests.logout();

select tests.login_as('platform');
select lives_ok($$ select public.set_club_module(tests.id('club_a'), 'treasury', false) $$,
  'the platform admin disables treasury for club A');
select tests.logout();

select tests.login_as('admin_a');
select is_empty($$ select id from public.charges $$, 'with treasury off, club A admin sees no charges');
select throws_ok($$ insert into public.fee_plans (club_id, name, amount_cents) values (tests.id('club_a'), 'Nueva', 1000) $$,
  '42501', null, 'with treasury off, no fee plans can be created');
select throws_ok($$ select public.generate_monthly_charges(tests.id('club_a'), date '2026-11-01') $$,
  '42501', null, 'with treasury off, charges cannot be generated');
select is((select count(*) from public.players), 3::bigint, 'other modules keep working');
select tests.logout();

select tests.login_as('admin_b');
select is((select count(*) from public.charges), 1::bigint, 'club B is unaffected');
select tests.logout();

select tests.login_as('platform');
select public.set_club_module(tests.id('club_a'), 'treasury', true);
select public.set_club_module(tests.id('club_a'), 'inventory', true);
select tests.logout();

select tests.login_as('admin_a');
select is((select count(*) from public.charges), 2::bigint, 'treasury back on: data is visible again');
select ok(not private.has_module(tests.id('club_a'), 'inventory'),
  'a module that is not available yet stays off even if enabled');
select tests.logout();

-- ------------------------------------------------------------ platform
select tests.login_as('platform');
select is_empty($$ select id from public.players $$,
  'the platform admin does not see club data through the API');
select tests.logout();

select tests.login_as('admin_a');
select throws_ok($$ select * from public.create_club('Otro', 'otro-club', 'x@test.local') $$,
  '42501', null, 'only the platform admin creates clubs');
select tests.logout();

select tests.login_as('platform');
select lives_ok(
  $$ select set_config('test.token', (select invitation_token from public.create_club('Club Nuevo', 'club-nuevo', 'Boss@Test.local')), true) $$,
  'the platform admin creates a club'
);
select throws_ok($$ select * from public.create_club('Mal', 'Mal Slug!', 'x@test.local') $$,
  '23514', null, 'invalid slugs are rejected');
select throws_ok($$ select * from public.create_club('Mal', 'mal-tz', 'x@test.local', 'base', 'Mars/Base') $$,
  '22023', null, 'invalid timezones are rejected');
select tests.logout();

select is((select count(*) from public.club_modules cm join public.clubs c on c.id = cm.club_id where c.slug = 'club-nuevo'),
  10::bigint, 'the new club gets the modules of its plan (everything that is built)');

select is((select monthly_price_cents from public.plans where key = 'base'), null::integer, 'one plan, price not decided yet (MAGMA)');
select ok((select max_players is null and is_public from public.plans where key = 'base'), 'with no player limit, and public');

select tests.create_user('boss');
select tests.login_as('boss');
select lives_ok($$ select public.accept_invitation(current_setting('test.token')) $$,
  'the invited first admin accepts (email matched case-insensitively)');
select is((select role from public.club_members where user_id = tests.id('boss')), 'admin',
  'and becomes admin of the new club');
select tests.logout();

select * from finish();
rollback;
