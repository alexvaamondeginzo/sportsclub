-- Phase 10a: announcements (migration 1700).
begin;
set search_path = public, tap;
select plan(18);
select tests.seed();

create temp table t_ann (k text primary key, id uuid);
grant all on t_ann to authenticated;

-- ---------------------------------------------------------------- posting
select tests.login_as('admin_a');
insert into t_ann select 'club', public.post_announcement(tests.id('club_a'), 'Cierre por fiestas', 'El club cierra el día 8.', '[{"kind":"club"}]');
select tests.logout();

select tests.login_as('coach_a');
insert into t_ann select 'group', public.post_announcement(tests.id('club_a'), 'Partido amistoso', 'El sábado jugamos.',
  jsonb_build_array(jsonb_build_object('kind', 'group', 'group_id', tests.id('group_a1'))));
select throws_ok($$ select public.post_announcement(tests.id('club_a'), 'x', 'y',
                     jsonb_build_array(jsonb_build_object('kind', 'group', 'group_id', tests.id('group_a2')))) $$,
                 '42501', null, 'a coach cannot post to a group they do not coach');
select tests.logout();

select tests.login_as('coach_a2');
insert into t_ann select 'other', public.post_announcement(tests.id('club_a'), 'Solo competición', 'Entreno extra.',
  jsonb_build_array(jsonb_build_object('kind', 'group', 'group_id', tests.id('group_a2'))));
select tests.logout();

-- ---------------------------------------------------------------- feed and unread
select tests.login_as('guardian_a');
-- (the seed already has one club-wide notice and one for group_a2)
select is((select count(*) from public.my_announcements(tests.id('club_a'))), 3::bigint,
          'a family sees the club-wide notices and their child''s group, not other groups');
select ok(not exists (select 1 from public.my_announcements(tests.id('club_a')) where id = (select id from t_ann where k = 'other')),
          'never another group''s notice');
select is(public.my_unread_announcements(tests.id('club_a')), 3, 'all unread');
select lives_ok($$ select public.mark_announcement_read((select id from t_ann where k = 'club')) $$, 'reading marks it');
select lives_ok($$ select public.mark_announcement_read((select id from t_ann where k = 'club')) $$, 'twice is fine');
select is(public.my_unread_announcements(tests.id('club_a')), 2, 'one fewer unread');
select public.mark_announcement_read((select id from t_ann where k = 'other'));
select tests.logout();
select is((select count(*) from public.announcement_reads where announcement_id = (select id from t_ann where k = 'other')), 0::bigint,
          'marking what you cannot read does nothing');
select tests.login_as('guardian_a');
select throws_ok($$ insert into public.announcement_reads (club_id, announcement_id, user_id)
                    values (tests.id('club_a'), (select id from t_ann where k = 'club'), tests.id('player_a')) $$,
                 '42501', null, 'nor can anyone mark it for someone else');
select is((select count(*) from public.announcement_reads where user_id <> tests.id('guardian_a')), 0::bigint,
          'families never see who else read');
update public.announcements set pinned = true where id = (select id from t_ann where k = 'club');
select tests.logout();
select is((select pinned from public.announcements where id = (select id from t_ann where k = 'club')), false, 'nor pin');

select tests.login_as('guardian_b');
select is((select count(*) from public.my_announcements(tests.id('club_a'))), 0::bigint, 'another club sees nothing');
select tests.logout();

-- ---------------------------------------------------------------- who read it
select tests.login_as('coach_a');
select is((select count(*) from public.announcement_readers((select id from t_ann where k = 'group'))), 4::bigint,
          'a group notice is meant for its coaches, the families and the players'' own accounts');
select is(public.my_unread_announcements(tests.id('club_a')), 2, 'your own notices never count as unread');
select tests.logout();

select tests.login_as('coach_a2');
select throws_ok($$ select * from public.announcement_readers((select id from t_ann where k = 'group')) $$, '42501', null,
                 'another coach cannot see who read it');
select tests.logout();

select tests.login_as('admin_a');
select is((select count(*) from public.announcement_readers((select id from t_ann where k = 'club'))), 6::bigint,
          'a club-wide notice is meant for every active member');
select is((select count(*) from public.announcement_readers((select id from t_ann where k = 'club')) where read_at is not null), 1::bigint,
          'and the admin sees who has read it');
update public.announcements set pinned = true where id = (select id from t_ann where k = 'club');
select is((select pinned from public.my_announcements(tests.id('club_a')) limit 1), true, 'pinned notices come first');
select tests.logout();

select * from finish();
rollback;
