-- Phase 9: white-label (migration 1600).
begin;
set search_path = public, tap;
select plan(17);
select tests.seed();

create temp table t_paths as
select tests.id('club_a')::text || '/logo-1730000000000.png' as a, tests.id('club_b')::text || '/logo-1730000000000.png' as b;
grant select on t_paths to authenticated;

-- ---------------------------------------------------------------- bucket
select is((select public from storage.buckets where id = 'club-assets'), true, 'logos are served publicly');
select ok(not exists (select 1 from storage.buckets where id = 'club-assets' and 'image/svg+xml' = any (allowed_mime_types)),
          'SVG is not accepted (it can carry scripts)');

-- ---------------------------------------------------------------- uploads
select tests.login_as('admin_a');
select lives_ok($$ insert into storage.objects (bucket_id, name) select 'club-assets', a from t_paths $$,
                'an admin uploads to their club''s folder');
select throws_ok($$ insert into storage.objects (bucket_id, name) select 'club-assets', b from t_paths $$,
                 '42501', null, 'but not to another club''s folder');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('club-assets', 'logo.png') $$,
                 '42501', null, 'nor outside any club folder');
select throws_ok($$ insert into storage.objects (bucket_id, name)
                    select 'club-assets', tests.id('club_a')::text || '/x/logo.png' $$,
                 '42501', null, 'nor in nested folders');
select tests.logout();

select tests.login_as('coach_a');
select throws_ok($$ insert into storage.objects (bucket_id, name) select 'club-assets', tests.id('club_a')::text || '/c.png' $$,
                 '42501', null, 'coaches cannot upload');
select is((select count(*) from storage.objects where bucket_id = 'club-assets'), 0::bigint, 'nor list the files');
delete from storage.objects where bucket_id = 'club-assets';
select tests.logout();
select is((select count(*) from storage.objects where bucket_id = 'club-assets'), 1::bigint, 'nor delete them');

select tests.login_as('admin_b');
delete from storage.objects where bucket_id = 'club-assets';
select tests.logout();
select is((select count(*) from storage.objects where bucket_id = 'club-assets'), 1::bigint, 'another club''s admin cannot delete them either');

-- ---------------------------------------------------------------- logo path and white-label
select tests.login_as('admin_a');
select throws_ok($$ update public.club_branding set logo_path = (select b from t_paths) where club_id = tests.id('club_a') $$,
                 '23514', null, 'a club cannot point its logo at another club''s file');
select lives_ok($$ update public.club_branding set logo_path = (select a from t_paths) where club_id = tests.id('club_a') $$,
                'only at its own');
select throws_ok($$ update public.club_branding set logo_path = club_id::text || '/%2e%2e/%2e%2e/other-bucket/x.png' where club_id = tests.id('club_a') $$,
                 '23514', null, 'encoded ../ in the logo path is refused');
select throws_ok($$ update public.club_branding set logo_path = club_id::text || '/logo-1730000000000.svg' where club_id = tests.id('club_a') $$,
                 '23514', null, 'and so is any other shape than logo-<time>.<png|webp|jpg>');
select throws_ok($$ update public.club_branding set white_label = true where club_id = tests.id('club_a') $$,
                 '42501', null, 'a club cannot remove the platform brand by itself');
select throws_ok($$ select public.set_club_white_label(tests.id('club_a'), true) $$, '42501', null, 'nor through the function');
select tests.logout();

select tests.login_as('platform');
select public.set_club_white_label(tests.id('club_a'), true);
select tests.logout();
select tests.login_as('admin_a');
select is((public.my_club_context((select slug from public.clubs where id = tests.id('club_a'))) -> 'branding' ->> 'white_label'),
          'true', 'the platform switches it on, and the club sees it');
select tests.logout();

select * from finish();
rollback;
