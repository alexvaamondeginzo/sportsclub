-- Natación and each sport's categories (migration 20261123000800).
begin;
set search_path = public, tap;
select plan(9);
select tests.seed();

select tests.login_as('platform');
select lives_ok($$ select * from public.create_club('Club Natación Río', 'natacion-rio', 'boss@test.local', 'base', 'Europe/Madrid', 'natacion') $$,
                'natación is a sport');
select tests.logout();
select is((select count(*)::int from public.categories k join public.clubs c on c.id = k.club_id where c.slug = 'natacion-rio'), 7,
          'a new club gets its sport''s categories');
select is((select k.name from public.categories k join public.clubs c on c.id = k.club_id where c.slug = 'natacion-rio' order by k.sort limit 1),
          'Prebenjamín', 'in order, youngest first');

-- Club A already has its own («Sub-13»): choosing the sport changes nothing.
select tests.login_as('admin_a');
update public.clubs set sport = 'futbol' where id = tests.id('club_a');
select is((select count(*)::int from public.categories where club_id = tests.id('club_a')), 1, 'a club with categories keeps only its own');
select is(public.load_sport_categories(tests.id('club_a')), 7, '«Cargar categorías» adds the sport''s ones');
select is(public.load_sport_categories(tests.id('club_a')), 0, 'and never twice');
select ok(exists (select 1 from public.categories where club_id = tests.id('club_a') and name = 'Sub-13'), 'the club''s own stay');
select tests.logout();

select tests.login_as('coach_a');
select throws_ok($$ select public.load_sport_categories(tests.id('club_a')) $$, '42501', null, 'only who manages the club');
select tests.logout();

select tests.login_as('admin_b');
select throws_ok($$ select public.load_sport_categories(tests.id('club_a')) $$, '42501', null, 'never another club');
select tests.logout();

select * from finish();
rollback;
