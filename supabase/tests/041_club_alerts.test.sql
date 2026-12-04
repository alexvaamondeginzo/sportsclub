-- Panel de la directiva: alertas y crecimiento (migración 20261206000100).
begin;
set search_path = public, tap;
select plan(11);
select tests.seed();

-- Three more recent sessions of group_a1 (four with the seed's) with the
-- register taken: Lucía (kid_a1) missed all of them, Ana (adult_a) came to every one.
insert into public.training_sessions (club_id, group_id, starts_at, ends_at)
select tests.id('club_a'), tests.id('group_a1'), now() - make_interval(days => d), now() - make_interval(days => d) + interval '1 hour'
  from (values (3), (10), (17)) x(d);
insert into public.attendance (club_id, session_id, player_id, status)
select s.club_id, s.id, p.player, case when p.player = tests.id('kid_a1') then 'absent' else 'present' end::public.attendance_status
  from public.training_sessions s
 cross join (values (tests.id('kid_a1')), (tests.id('adult_a'))) p(player)
 where s.group_id = tests.id('group_a1') and s.starts_at > now() - interval '20 days' and s.starts_at < now();
-- A session with no register taken does not count against anybody.
insert into public.training_sessions (club_id, group_id, starts_at, ends_at)
values (tests.id('club_a'), tests.id('group_a2'), now() - interval '2 days', now() - interval '2 days' + interval '1 hour');

insert into public.club_documents (club_id, owner, player_id, kind, title, file_path, expires_on)
values (tests.id('club_a'), 'player', tests.id('kid_a2'), 'insurance', 'Seguro',
        tests.id('club_a') || '/77777777-7777-4777-8777-777777777777.pdf', current_date + 10),
       (tests.id('club_a'), 'player', tests.id('adult_a'), 'license', 'Licencia',
        tests.id('club_a') || '/88888888-8888-4888-8888-888888888888.pdf', current_date + 200);

select tests.login_as('admin_a');
select is((select string_agg(name, ',') from public.club_alerts(tests.id('club_a')) where kind = 'absence'), 'Lucía Pérez',
          'a player who stopped coming shows up');
select is((select detail from public.club_alerts(tests.id('club_a')) where kind = 'absence'), '0 de 4 entrenamientos en las últimas 4 semanas',
          'with how many sessions they missed');
select is((select count(*)::integer from public.club_alerts(tests.id('club_a')) where kind = 'absence' and name like 'Mateo%'), 0,
          'sessions without a register taken do not count');
select is((select amount from public.club_alerts(tests.id('club_a')) where kind = 'debt' and player_id = tests.id('kid_a1')), 3000,
          'charges overdue for more than 30 days are listed with what is owed');
select is((select detail from public.club_alerts(tests.id('club_a')) where kind = 'document'), 'Seguro deportivo caduca pronto',
          'an insurance about to expire is listed');
select is((select count(*)::integer from public.club_alerts(tests.id('club_a')) where kind = 'document'), 1,
          'documents valid for months are not');
select is((select active_now from public.club_growth(tests.id('club_a'))), 3, 'the panel counts the active players');
select ok((select joined_season from public.club_growth(tests.id('club_a'))) >= 0, 'and the season''s new players');
select tests.logout();

select tests.login_as('coach_a');
select throws_ok($$ select * from public.club_alerts(tests.id('club_a')) $$, '42501', null, 'coaches do not see the board''s panel');
select tests.logout();
select tests.login_as('guardian_a');
select throws_ok($$ select * from public.club_growth(tests.id('club_a')) $$, '42501', null, 'nor do families');
select tests.logout();
select tests.login_as('admin_b');
select throws_ok($$ select * from public.club_alerts(tests.id('club_a')) $$, '42501', null, 'nor another club');
select tests.logout();

select * from finish();
rollback;
