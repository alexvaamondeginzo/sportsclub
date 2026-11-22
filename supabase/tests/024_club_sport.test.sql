-- R2: one sport per club (migration 20261123000300).
begin;
set search_path = public, tap;
select plan(8);
select tests.seed();

select throws_ok($$ update public.clubs set sport = 'ajedrez' where id = tests.id('club_a') $$, '23514', null,
                 'only the sports GNZ supports');

select tests.login_as('admin_a');
select lives_ok($$ update public.clubs set sport = 'tenis' where id = tests.id('club_a') $$, 'the club''s admin sets the sport');
select is(public.my_club_context('tenis-norte') ->> 'sport', 'tenis', 'and the app context carries it');
select tests.logout();

select tests.login_as('coach_a');
update public.clubs set sport = 'rugby' where id = tests.id('club_a');
select tests.logout();
select is((select sport from public.clubs where id = tests.id('club_a')), 'tenis', 'a coach cannot change it');

select tests.login_as('admin_b');
update public.clubs set sport = 'rugby' where id = tests.id('club_a');
select tests.logout();
select is((select sport from public.clubs where id = tests.id('club_a')), 'tenis', 'nor another club''s admin');

select tests.login_as('platform');
select lives_ok($$ select * from public.create_club('Club Fútbol Nuevo', 'futbol-nuevo', 'boss@test.local', 'base', 'Atlantic/Canary', 'futbol') $$,
                'the platform creates a club with its sport');
select is((select sport from public.clubs where slug = 'futbol-nuevo'), 'futbol', 'which is stored');
select throws_ok($$ select * from public.create_club('Club Raro', 'club-raro', 'boss@test.local', 'base', 'Europe/Madrid', 'curling') $$,
                 '23514', null, 'an unknown sport is refused');
select tests.logout();

select * from finish();
rollback;
