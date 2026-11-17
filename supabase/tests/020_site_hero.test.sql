-- W2 design: the club website's cover photo (migration 20261119000100).
begin;
set search_path = public, tap;
select plan(7);
select tests.seed();

select tests.login_as('admin_a');
select lives_ok(format($$ update public.club_sites set hero_path = '%s/hero-1730000000000.webp' where club_id = '%s' $$,
                       tests.id('club_a'), tests.id('club_a')),
                'the admin sets a cover photo from the club''s folder');
select throws_ok(format($$ update public.club_sites set hero_path = '%s/hero-1730000000000.webp' where club_id = '%s' $$,
                        tests.id('club_b'), tests.id('club_a')),
                 '23514', null, 'never a photo from another club''s folder');
select throws_ok(format($$ update public.club_sites set hero_path = '%s/../hero-1.webp' where club_id = '%s' $$,
                        tests.id('club_a'), tests.id('club_a')),
                 '23514', null, 'only the exact file name shape');
select ok(private.manages_club_asset(tests.id('club_a') || '/hero-1730000000000.webp'), 'the admin may upload it');
select ok(not private.manages_club_asset(tests.id('club_b') || '/hero-1730000000000.webp'), 'but not to another club');
select tests.logout();

select tests.login_as('coach_a');
select ok(not private.manages_club_asset(tests.id('club_a') || '/hero-1730000000000.webp'), 'coaches cannot upload cover photos');
select tests.logout();

-- With site.manage only (no club.manage), a cover photo is allowed but not a logo.
insert into public.club_role_permissions (club_id, role_key, permission_key) values (tests.id('club_a'), 'coach', 'site.manage');
select tests.login_as('coach_a');
select ok(private.manages_club_asset(tests.id('club_a') || '/hero-1730000000000.webp')
          and not private.manages_club_asset(tests.id('club_a') || '/logo-1730000000000.png'),
          'a site manager uploads cover photos, not the club logo');
select tests.logout();

select * from finish();
rollback;
