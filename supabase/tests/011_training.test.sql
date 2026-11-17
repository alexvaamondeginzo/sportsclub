-- Phase 7: training and attendance (migration 1400).
begin;
set search_path = public, tap;
select plan(25);
select tests.seed();

-- the next generated session of sched_a1 (Tuesdays 18:00 Madrid) that is
-- more than a day away (on a Tuesday afternoon, today's would already
-- count as started)
create temp table t_next as
  select id, starts_at from public.training_sessions
   where schedule_id = tests.id('sched_a1') and starts_at > now() + interval '1 day' order by starts_at limit 1;
grant select on t_next to authenticated;

-- ---------------------------------------------------------------- closures
select tests.login_as('coach_a');
select throws_ok($$ insert into public.club_closures (club_id, starts_on, ends_on, reason)
                    values (tests.id('club_a'), current_date, current_date + 10, 'Fiesta') $$,
                 '42501', null, 'a coach cannot close the club');
select tests.logout();

select tests.login_as('admin_a');
insert into public.club_closures (club_id, starts_on, ends_on, reason)
select tests.id('club_a'), (starts_at at time zone 'Europe/Madrid')::date, (starts_at at time zone 'Europe/Madrid')::date, 'Festivo local'
  from t_next;
select is((select status::text || ':' || cancelled_reason from public.training_sessions where id = (select id from t_next)),
          'cancelled:Festivo local', 'a closed day cancels its sessions, with the reason');
select is(public.generate_sessions(tests.id('club_a'), current_date, current_date + 56), 0,
          'and generation does not bring them back');
delete from public.club_closures where reason = 'Festivo local';
select is((select status::text from public.training_sessions where id = (select id from t_next)), 'scheduled',
          'removing the closed day restores them');
select tests.logout();

-- ---------------------------------------------------------------- schedules and sessions
select tests.login_as('coach_a');
select lives_ok($$ select public.save_session(tests.id('club_a'), (select id from t_next), tests.id('group_a1'),
                     ((select starts_at from t_next) at time zone 'Europe/Madrid')::date, time '18:30', time '20:00') $$,
                'the group''s coach moves one session');
select is((select (starts_at at time zone 'Europe/Madrid')::time from public.training_sessions where id = (select id from t_next)),
          time '18:30', 'times are saved in the club''s timezone');
update public.training_schedules set start_time = time '17:00' where id = tests.id('sched_a1');
select ok(exists (select 1 from public.training_sessions where id = (select id from t_next)),
          'changing the schedule keeps the session edited by hand');
select is((select count(*) from public.training_sessions
            where schedule_id = tests.id('sched_a1') and not customized
              and (starts_at at time zone 'Europe/Madrid')::time <> time '17:00'), 0::bigint,
          'and moves the other future sessions to the new time');
select lives_ok($$ select public.save_session(tests.id('club_a'), null, tests.id('group_a1'), current_date + 3, time '10:00', time '11:00') $$,
                'a coach adds an extra session to their group');
select throws_ok($$ select public.save_session(tests.id('club_a'), null, tests.id('group_a2'), current_date + 3, time '10:00', time '11:00') $$,
                 '42501', null, 'but not to another group');
select throws_ok($$ select public.save_session(tests.id('club_a'), null, tests.id('group_a1'), current_date + 3, time '11:00', time '10:00') $$,
                 '22023', null, 'a session must end after it starts');
select tests.logout();

-- ---------------------------------------------------------------- RSVP deadline
select tests.login_as('guardian_a');
select lives_ok($$ insert into public.session_rsvps (club_id, session_id, player_id, response, responded_by)
                   values (tests.id('club_a'), tests.id('session_a1'), tests.id('kid_a1'), 'no', tests.id('guardian_a')) $$,
                'a family says their child will not come');
select lives_ok($$ delete from public.session_rsvps where session_id = tests.id('session_a1') and player_id = tests.id('kid_a1') $$,
                'and can change their mind');
select tests.logout();
update public.clubs set rsvp_close_hours = 72 where id = tests.id('club_a');
select tests.login_as('guardian_a');
select throws_ok($$ insert into public.session_rsvps (club_id, session_id, player_id, response, responded_by)
                    values (tests.id('club_a'), tests.id('session_a1'), tests.id('kid_a1'), 'no', tests.id('guardian_a')) $$,
                 '42501', null, 'after the club''s deadline answers are closed');
select tests.logout();
update public.clubs set rsvp_close_hours = 0 where id = tests.id('club_a');

-- ---------------------------------------------------------------- attendance and coach hours
select tests.login_as('coach_a');
select lives_ok($$ insert into public.attendance (club_id, session_id, player_id, status, recorded_by)
                   values (tests.id('club_a'), tests.id('session_a1_past'), tests.id('kid_a1'), 'present', tests.id('coach_a')) $$,
                'the coach takes attendance after the session');
insert into public.attendance (club_id, session_id, player_id, status, recorded_by)
values (tests.id('club_a'), tests.id('session_a1_past'), tests.id('adult_a'), 'absent', tests.id('coach_a'));
select is((select status::text from public.training_sessions where id = tests.id('session_a1_past')), 'completed',
          'the session is marked completed');
select tests.logout();
select is((select count(*) from public.coach_hours where session_id = tests.id('session_a1_past')), 2::bigint,
          'each coach of the group gets the hours once, however many players are recorded');
select is((select min(minutes) from public.coach_hours where session_id = tests.id('session_a1_past')), 90,
          'as long as the session lasted');

select tests.login_as('coach_a');
insert into public.attendance (club_id, session_id, player_id, status, recorded_by)
values (tests.id('club_a'), (select id from t_next), tests.id('kid_a1'), 'present', tests.id('coach_a'));
select is((select status::text from public.training_sessions where id = (select id from t_next)), 'scheduled',
          'attendance taken days early does not close a future session');
select ok((select count(*) from public.session_roster(tests.id('session_a1_past'))) = 2, 'the coach sees the session roster');
select tests.logout();
update public.training_sessions set status = 'cancelled', cancelled_reason = 'Lluvia' where id = (select id from t_next);
select is((select count(*) from public.coach_hours where session_id = (select id from t_next)), 0::bigint,
          'cancelling a session removes its automatic hours');
update public.training_sessions set status = 'scheduled', cancelled_reason = null where id = (select id from t_next);
select tests.login_as('coach_a');
select tests.logout();

select tests.login_as('coach_a2');
select throws_ok($$ select * from public.session_roster(tests.id('session_a1_past')) $$, '42501', null,
                 'a coach of another group does not');
select tests.logout();

select tests.login_as('guardian_a');
select throws_ok($$ select * from public.session_roster(tests.id('session_a1_past')) $$, '42501', null, 'nor do families');
select ok((select bool_and(group_id = tests.id('group_a1') and not can_record)
             from public.club_sessions(tests.id('club_a'), now() - interval '7 days', now() + interval '60 days')),
          'families see only their child''s group sessions, read-only');
select tests.logout();

-- ---------------------------------------------------------------- daily job
select tests.login_as('admin_a');
select throws_ok($$ select public.cron_generate_sessions() $$, '42501', null, 'the daily job is not callable by users');
select tests.logout();

select * from finish();
rollback;
