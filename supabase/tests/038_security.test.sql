-- Seguridad (migración 20261202000100).
begin;
set search_path = public, tap;
select plan(18);
select tests.seed();

insert into public.platform_admins (user_id) values (tests.id('admin_b')) on conflict do nothing;

-- ---------------------------------------------------------------- plataforma sin código de 6 cifras (20261212000100)
select tests.login_as('admin_b');
select is(public.platform_admin_status(), 'ok', 'a platform admin opens the console');
select ok(public.am_platform_admin(), 'and platform permissions apply');
-- The same person with only a password (aal1): no second step any more.
select set_config('request.jwt.claims', json_build_object('sub', tests.id('admin_b'), 'role', 'authenticated', 'aal', 'aal1')::text, true);
select is(public.platform_admin_status(), 'ok', 'with only the password, nobody asks for a code');
select ok(public.am_platform_admin(), 'and the database still gives platform permissions');
select tests.logout();
select tests.login_as('admin_a');
select is(public.platform_admin_status(), 'none', 'everyone else is not a platform admin');
select tests.logout();

-- ---------------------------------------------------------------- inactividad
select tests.login_as('guardian_a');
select is(public.touch_session(), 'ok', 'a session in use stays open');
select tests.logout();
update private.session_activity set last_seen = now() - interval '13 hours' where user_id = tests.id('guardian_a');
select tests.login_as('guardian_a');
select is(public.touch_session(), 'ok', 'a family keeps it after half a day');
select tests.logout();
update private.session_activity set last_seen = now() - interval '31 days' where user_id = tests.id('guardian_a');
select tests.login_as('guardian_a');
select is(public.touch_session(), 'expired', 'but not after a month without using it');
select tests.logout();

select tests.login_as('admin_a');
select is(public.touch_session(), 'ok', 'the board too, while in use');
select tests.logout();
update private.session_activity set last_seen = now() - interval '13 hours' where user_id = tests.id('admin_a');
select tests.login_as('admin_a');
select is(public.touch_session(), 'expired', 'the board signs in again after 12 hours idle');
select tests.logout();

-- ---------------------------------------------------------------- dispositivos
select tests.login_as('coach_a');
select is(public.register_device(repeat('a', 32), 'Chrome en Windows'), 'first', 'the first device is not an alert');
select is(public.register_device(repeat('a', 32), 'Chrome en Windows'), 'known', 'nor the same one again');
select is(public.register_device(repeat('b', 32), 'Safari en iPhone'), 'new', 'a new one is');
select tests.logout();
select tests.login_anon();
select throws_ok($$ select public.register_device(repeat('c', 32), 'x') $$, '42501', null, 'not without signing in');
select tests.logout();

-- ---------------------------------------------------------------- intentos sin cuenta
select ok(
  (select bool_and(public.anon_rate_limit('login:' || repeat('e', 32), 1, 60, false)) from generate_series(1, 5)),
  'only looking does not count');
select ok(public.anon_rate_limit('login:' || repeat('e', 32), 1, 60), 'so the real attempt still fits');
select ok(
  (select bool_and(public.anon_rate_limit('login:' || repeat('d', 32), 3, 60)) from generate_series(1, 3)),
  'three attempts fit in a limit of three');
select ok(not public.anon_rate_limit('login:' || repeat('d', 32), 3, 60), 'the fourth does not');

select * from finish();
rollback;
