-- W2: the club's public website (migration 2400).
begin;
set search_path = public, tap;
select plan(24);
select tests.seed();

-- ---------------------------------------------------------------- settings
select ok(exists (select 1 from public.club_sites where club_id = tests.id('club_a')), 'every club has its site settings');
select is((select published from public.club_sites where club_id = tests.id('club_a')), false, 'unpublished until the club decides');

select tests.login_as('admin_a');
select lives_ok($$ update public.club_sites set published = true, hero_title = 'Bienvenidos', founded_year = 1994,
                   sections = array['hero', 'school', 'contact'] where club_id = tests.id('club_a') $$,
                'the admin publishes the site and chooses sections');
select throws_ok($$ update public.club_sites set sections = array['hero', 'casino'] where club_id = tests.id('club_a') $$,
                 '23514', null, 'only known sections');
select is((select count(*) from public.club_sites where club_id = tests.id('club_b')), 0::bigint, 'never another club''s site');
select lives_ok($$ insert into public.site_posts (club_id, slug, title, body, published_at, author_id)
                   values (tests.id('club_a'), 'victoria', 'Gran victoria', 'Texto', now(), tests.id('coach_a')) $$,
                'the admin writes a news item');
select is((select author_id from public.site_posts where slug = 'victoria'), tests.id('admin_a'), 'signed by whoever wrote it');
select throws_ok($$ insert into public.site_posts (club_id, slug, title, body) values (tests.id('club_a'), 'Mal Slug', 'Titulo', 'x') $$,
                 '23514', null, 'slugs are lower-case words joined by dashes');
select throws_ok($$ update public.site_posts set cover_path = 'otro/news-1730000000000.png' where slug = 'victoria' $$,
                 '23514', null, 'covers only from the club''s folder');
select lives_ok($$ insert into public.sponsors (club_id, name, url, tier) values (tests.id('club_a'), 'Talleres Norte', 'https://example.com', 'main') $$,
                'and adds a sponsor');
update public.groups set capacity = 1 where id = tests.id('group_a1');
select tests.logout();

select tests.login_as('coach_a');
select is((select count(*) from public.club_sites where club_id = tests.id('club_a')), 0::bigint, 'coaches do not manage the site by default');
select throws_ok($$ insert into public.sponsors (club_id, name) values (tests.id('club_a'), 'Nope') $$, '42501', null, 'nor add sponsors');
select tests.logout();
select tests.login_as('guardian_a');
select is((select count(*) from public.trial_requests), 0::bigint, 'families never see trial requests');
select tests.logout();

-- ---------------------------------------------------------------- trial requests (server only)
select tests.login_as('admin_a');
select throws_ok($$ select * from public.submit_trial_request('x', 'abcdef0123456789', null, 'Ana', 2017::smallint, null, 'a@b.es', null, null, 'es') $$,
                 '42501', null, 'only the server can submit requests');
select tests.logout();

select throws_ok($$ select * from public.submit_trial_request((select slug from public.clubs where id = tests.id('club_b')), 'abcdef0123456789',
                    null, 'Ana', 2017::smallint, null, 'a@b.es', null, null, 'es') $$,
                 'P0002', null, 'not while the club''s site is unpublished');
select is((select waitlisted from public.submit_trial_request((select slug from public.clubs where id = tests.id('club_a')), 'abcdef0123456789',
            tests.id('group_a2'), 'Ana Pérez', 2017::smallint, 'Marta', 'Familia@Correo.es', '600 000 000', 'Hola', 'es')),
          false, 'a published site takes requests');
select is((select email || ':' || status from public.trial_requests where player_name = 'Ana Pérez'), 'familia@correo.es:new',
          'stored with the e-mail in lower case, as new');
select is((select waitlisted from public.submit_trial_request((select slug from public.clubs where id = tests.id('club_a')), 'abcdef0123456789',
            tests.id('group_a1'), 'Leo', 2016::smallint, null, 'leo@correo.es', null, null, 'en')),
          true, 'a full group puts the request on the waiting list');
select is((select status::text from public.trial_requests where player_name = 'Leo'), 'waitlist', 'with that status');
select throws_ok($$ select * from public.submit_trial_request((select slug from public.clubs where id = tests.id('club_a')), 'abcdef0123456789',
                    tests.id('group_b1'), 'X', null, null, 'x@y.es', null, null, 'es') $$,
                 '22023', null, 'never into another club''s group');
select throws_ok($$ select * from public.submit_trial_request((select slug from public.clubs where id = tests.id('club_a')), 'not-a-hash',
                    null, 'X', null, null, 'x@y.es', null, null, 'es') $$,
                 '22023', null, 'the address hash must look like one');
select throws_ok($$ select r.* from generate_series(1, 4) g,
                    lateral public.submit_trial_request((select slug from public.clubs where id = tests.id('club_a')), 'abcdef0123456789',
                    null, 'R' || g, null, null, 'r@y.es', null, null, 'es') r $$,
                 'PT429', null, 'five per hour from one address');

-- ---------------------------------------------------------------- retention
alter table public.trial_requests disable trigger trial_requests_set_updated_at;
update public.trial_requests set status = 'declined', updated_at = now() - interval '13 months' where player_name = 'Leo';
alter table public.trial_requests enable trigger trial_requests_set_updated_at;
select ok(public.cron_cleanup() >= 1, 'the daily job runs');
select is((select count(*) from public.trial_requests where player_name = 'Leo'), 0::bigint, 'closed requests go after a year');

select * from finish();
rollback;
