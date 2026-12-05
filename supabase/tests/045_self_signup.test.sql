-- Alta de clubes por su cuenta y quién paga cada club (migración 20261210000100).
begin;
set search_path = public, tap;
select plan(20);
select tests.seed();
update auth.users set email_confirmed_at = null where id = tests.id('outsider');

-- ---------------------------------------------------------------- alta
select tests.login_as('outsider');
select throws_ok($$ select public.signup_club('Club Nuevo', 'club-nuevo', 'padel') $$, '42501', null,
                 'without a confirmed e-mail there is no sign-up');
select tests.logout();
update auth.users set email_confirmed_at = now() where id = tests.id('outsider');

select tests.login_as('outsider');
select is(public.club_slug_available('club-nuevo'), true, 'a free address can be checked as you type');
select is(public.club_slug_available('tenis-norte'), false, 'a taken one cannot');
select throws_ok($$ select public.signup_club('Otro', 'tenis-norte', 'padel') $$, '23505', null, 'the address must be free');
select throws_ok($$ select public.signup_club('Otro', 'otro-club', 'padel', 'America/New_York') $$, '22023', null, 'only Spanish time zones');
select lives_ok($$ select public.signup_club('Club Nuevo', 'club-nuevo', 'padel') $$, 'a confirmed person signs their club up');
select tests.logout();
select tests.put('new_club', (select id from public.clubs where slug = 'club-nuevo'));

select is((select s.billing || ' · ' || s.status || ' · ' || (s.trial_ends_at::date - now()::date)
             from public.club_subscriptions s where s.club_id = tests.id('new_club')),
          'self · trialing · 30', 'the club pays by itself after a 30-day trial');
select is((select role from public.club_members where club_id = tests.id('new_club') and user_id = tests.id('outsider')), 'admin',
          'whoever signs up is its administrator');
select ok((select count(*) from public.club_modules where club_id = tests.id('new_club')) > 5, 'with every function of the plan');

select tests.login_as('outsider');
select is((public.my_club_context('club-nuevo') -> 'billing' ->> 'read_only')::boolean, false, 'during the trial it works fully');
select is((select mode || ' · ' || coalesce(price_cents::text, 'sin precio') from public.club_subscription(tests.id('new_club'))), 'self · sin precio',
          'the admin sees how it is paid (the price is still to be decided)');
select lives_ok($$ select public.signup_club('Dos', 'club-dos', 'futbol') $$, 'a second club');
select lives_ok($$ select public.signup_club('Tres', 'club-tres', 'futbol') $$, 'a third');
select throws_ok($$ select public.signup_club('Cuatro', 'club-cuatro', 'futbol') $$, '22023', null, 'but not a fourth: those go through us');
select tests.logout();

-- ---------------------------------------------------------------- fin de la prueba
update public.club_subscriptions set trial_ends_at = now() - interval '8 days' where club_id = tests.id('new_club');
select tests.login_as('outsider');
select is((public.my_club_context('club-nuevo') -> 'billing' ->> 'read_only')::boolean, true,
          'a week after the trial without paying, the club is read-only');
select tests.logout();

-- ---------------------------------------------------------------- consola
select tests.login_as('admin_a');
select throws_ok($$ select public.platform_set_pricing(3900, 15, true) $$, '42501', null, 'only the platform sets the price');
select tests.logout();
select tests.login_as('platform');
select lives_ok($$ select public.platform_set_pricing(3900, 15, true) $$, 'the platform sets the price and the trial');
select lives_ok($$ select public.platform_set_billing(tests.id('new_club'), 'institution') $$, 'the platform moves the club to an institution');
select tests.logout();
select tests.login_as('outsider');
select is((public.my_club_context('club-nuevo') -> 'billing' ->> 'read_only')::boolean, false,
          'and it is no longer read-only: the institution pays');
select is((select price_cents from public.club_subscription(tests.id('new_club'))), 3900, 'the new price shows');
select tests.logout();

select * from finish();
rollback;
