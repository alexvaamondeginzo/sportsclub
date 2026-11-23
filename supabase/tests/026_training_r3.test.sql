-- R3: add a player on trial from attendance, and the «¿Viene?» e-mail with links (migration 20261123000600).
begin;
set search_path = public, tap;
select plan(18);
select tests.seed();

-- ---------------------------------------------------------------- add on trial
select tests.login_as('coach_a');
select lives_ok($$ select public.add_trial_player(tests.id('session_a1'), 'Iker', 'Paz', '600111222') $$,
                'the group''s coach adds a player on trial from the list');
select is((select status::text from public.players where first_name = 'Iker' and last_name = 'Paz'), 'trial', 'on trial');
select ok(exists (select 1 from public.group_players gp join public.players p on p.id = gp.player_id
                   where p.first_name = 'Iker' and gp.group_id = tests.id('group_a1')), 'in the session''s group');
select is((select a.status::text from public.attendance a join public.players p on p.id = a.player_id
            where p.first_name = 'Iker' and a.session_id = tests.id('session_a1')), 'present', 'and marked present');
select throws_ok($$ select public.add_trial_player(tests.id('session_a1'), 'iker', 'PAZ') $$, '23505', null,
                 'never a second record of the same person');
select throws_ok($$ select public.add_trial_player(tests.id('session_a2'), 'Otro', 'Niño') $$, '42501', null,
                 'not in a group they do not coach');
select throws_ok($$ select public.add_trial_player(tests.id('session_a1'), 'Sin', '') $$, '22023', null,
                 'name and surname are required');
select is((select trial from public.session_roster(tests.id('session_a1')) where first_name = 'Iker'), true,
          'the roster marks them as on trial');
select tests.logout();

select tests.login_as('guardian_a');
select throws_ok($$ select public.add_trial_player(tests.id('session_a1'), 'Hijo', 'Nuevo') $$, '42501', null,
                 'families cannot add players');
select tests.logout();

-- ---------------------------------------------------------------- «¿Viene?» e-mail
-- A session in two days at 18:00 club time; the cron "runs" that day at 03:00.
update public.training_sessions s
   set starts_at = (((now() at time zone c.timezone)::date + 2) + time '18:00') at time zone c.timezone,
       ends_at   = (((now() at time zone c.timezone)::date + 2) + time '19:30') at time zone c.timezone
  from public.clubs c where c.id = s.club_id and s.id = tests.id('session_a1');
create temp table run_at as
  select (((now() at time zone c.timezone)::date + 2) + time '03:00') at time zone c.timezone as t
    from public.clubs c where c.id = tests.id('club_a');
update auth.users set email_confirmed_at = now() where email_confirmed_at is null;

select is((select count(*) from public.cron_training_reminders((select t from run_at))), 0::bigint, 'off by default: no e-mails');
update public.clubs set training_reminders = true where id = tests.id('club_a');
select ok(exists (select 1 from public.cron_training_reminders((select t from run_at))
                   where session_id = tests.id('session_a1') and player_id = tests.id('kid_a1') and user_id = tests.id('guardian_a')),
          'turned on: the family of each player gets one the morning of the session');
select is((select count(*) from public.cron_training_reminders((select t from run_at))), 0::bigint, 'only once');

select tests.login_as('admin_a');
select throws_ok($$ select public.cron_training_reminders() $$, '42501', null, 'only the server runs it');
select tests.logout();

-- The answer from the link.
select is((select allowed from public.rsvp_link_info(tests.id('session_a1'), tests.id('kid_a1'), tests.id('guardian_a'))), true,
          'the link knows who may answer');
select lives_ok($$ select public.rsvp_by_link(tests.id('session_a1'), tests.id('kid_a1'), tests.id('guardian_a'), 'no') $$,
                'the family answers «No va» from the e-mail');
select is((select response::text from public.session_rsvps where session_id = tests.id('session_a1') and player_id = tests.id('kid_a1')), 'no',
          'recorded as their answer');
select throws_ok($$ select public.rsvp_by_link(tests.id('session_a1'), tests.id('kid_a1'), tests.id('guardian_b'), 'yes') $$, '42501', null,
                 'someone who is not the player''s family cannot answer, even with a link');
select throws_ok($$ select public.rsvp_by_link(tests.id('session_a1_past'), tests.id('kid_a1'), tests.id('guardian_a'), 'yes') $$, '22023', null,
                 'nor after the session');

select * from finish();
rollback;
