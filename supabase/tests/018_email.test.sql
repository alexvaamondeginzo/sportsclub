-- Phase 12: who receives an announcement by e-mail (migration 2200).
begin;
set search_path = public, tap;
select plan(8);
select tests.seed();

select results_eq(
  $$ select user_id from public.announcement_email_recipients(tests.id('ann_a_club')) order by 1 $$,
  $$ select distinct user_id from public.club_members
      where club_id = tests.id('club_a') and status = 'active' and user_id <> tests.id('admin_a') order by 1 $$,
  'a club-wide announcement goes to every active member except its author'
);
select ok((select bool_and(email is not null) from public.announcement_email_recipients(tests.id('ann_a_club'))), 'with their address');
select is((select count(*) from public.announcement_email_recipients(tests.id('ann_b'))
            where user_id in (select user_id from public.club_members where club_id = tests.id('club_a') and user_id not in
                              (select user_id from public.club_members where club_id = tests.id('club_b')))),
          0::bigint, 'never to members of another club');
select ok(tests.id('admin_a') in (select user_id from public.announcement_email_recipients(tests.id('ann_a_g2'))),
          'a group announcement reaches the admins, who can read it');
select ok(tests.id('coach_a2') not in (select user_id from public.announcement_email_recipients(tests.id('ann_a_g2'))),
          'but never its author');

update public.player_guardians set receives_comms = false where user_id = tests.id('guardian_a');
select ok(tests.id('guardian_a') not in (select user_id from public.announcement_email_recipients(tests.id('ann_a_club'))),
          'families who turned club communications off are left out');

select is(current_setting('request.jwt.claim.sub', true), '', 'the caller''s identity is restored afterwards');

select tests.login_as('admin_a');
select throws_ok($$ select * from public.announcement_email_recipients(tests.id('ann_a_club')) $$, '42501', null,
                 'only the server can list addresses');

select * from finish();
rollback;
